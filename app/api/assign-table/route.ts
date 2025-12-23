// /app/api/assign-table/route.ts
import { NextResponse } from "next/server";
import { supabaseServer } from "@/lib/supabaseServer"; // server client (service role)
import type { NextRequest } from "next/server";
import { validateRestaurantAccess, unauthorizedResponse, forbiddenResponse } from "@/lib/validateRestaurantAccess";

export const runtime = "nodejs";

/**
 * Request body:
 * {
 *   restaurant_id: string,
 *   table_number: string,
 *   group_size: number,
 *   preferred_zone?: string,
 *   preferences?: object,
 *   requested_by?: userId
 * }
 */

async function fetchMeseroStates(restaurant_id: string) {
  const { data, error } = await supabaseServer
    .from("mesero_state")
    .select("*")
    .eq("restaurant_id", restaurant_id);
  if (error) throw error;
  return data || [];
}

async function fetchConfig(restaurant_id: string) {
  const { data, error } = await supabaseServer
    .from("assignments_config")
    .select("*")
    .eq("restaurant_id", restaurant_id)
    .single();
  if (error) {
    // if not found, fallback default
    return {
      max_tables_per_waiter: 8,
      max_customers_per_waiter: 40,
      critical_load_threshold: 0.85,
      warning_load_threshold: 0.7,
    };
  }
  return data;
}

function computeScore(waiter: any, config: any, group_size: number, preferred_zone?: string) {
  const base = 100;
  const maxTables = config.max_tables_per_waiter || 8;
  const maxCustomers = config.max_customers_per_waiter || 40;
  const expectedServiceTime = waiter.avg_service_time_minutes || 10;

  // Hard constraints
  if ((waiter.current_customers + group_size) > maxCustomers) {
    return { score: -999, reason: "supera_max_customers" };
  }

  // penalties
  const penaltyTables = 30 * (waiter.current_tables / maxTables);
  const penaltyCustomers = 25 * (waiter.current_customers / maxCustomers);
  const penaltyTime = 20 * Math.min(1, expectedServiceTime / 20); // cap at 20min
  const penaltyAlerts = waiter.is_overloaded ? 40 : 0;

  const zoneBonus = preferred_zone && waiter.zone === preferred_zone ? 10 : 0;

  let score = base - (penaltyTables + penaltyCustomers + penaltyTime + penaltyAlerts) + zoneBonus;

  // Normalize (0-100)
  if (score < 0) score = 0;
  if (score > 100) score = 100;

  // risk estimation: simple
  const projectedLoadAfter = (waiter.current_customers + group_size) / maxCustomers;
  const risk = projectedLoadAfter >= config.critical_load_threshold ? "high"
             : projectedLoadAfter >= config.warning_load_threshold ? "medium" : "low";

  return { score, reason: null, risk, projectedLoadAfter };
}

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const { restaurant_id, table_number, group_size = 1, preferred_zone, requested_by } = body;

    if (!restaurant_id || !table_number) {
      return NextResponse.json({ ok: false, message: "restaurant_id y table_number son requeridos" }, { status: 400 });
    }

    // Validar autenticación y pertenencia al restaurante
    const access = await validateRestaurantAccess(restaurant_id);
    if (!access) {
      return unauthorizedResponse("Se requiere autenticación y acceso al restaurante para asignar mesas");
    }

    // Validar que el rol permita asignar mesas (solo owner y manager)
    const role = (access.role ?? "").toLowerCase();
    if (!["owner", "manager"].includes(role)) {
      // DEBUG TEMPORAL: Solo en development
      if (process.env.NODE_ENV === "development") {
        console.log("[P0-001] role:", access.role, "restaurant:", restaurant_id, "user:", access.user?.id);
      }
      return forbiddenResponse("Solo owners y managers pueden asignar mesas");
    }

    // 1) obtener estado meseros + config
    const config = await fetchConfig(restaurant_id);
    const meseros = await fetchMeseroStates(restaurant_id);

    if (!meseros || meseros.length === 0) {
      return NextResponse.json({ ok: false, message: "No hay meseros disponibles" }, { status: 404 });
    }

    // 2) calcular score para cada mesero
    const scored = meseros.map((w: any) => {
      const res = computeScore(w, config, group_size, preferred_zone);
      return { waiter: w, ...res };
    });

    // 3) ordenar por score desc, escoger top
    const sorted = scored.sort((a: any, b: any) => b.score - a.score);
    const top = sorted[0];

    // 4) guardamos en table_assignments_log
    const context = { meseros_snapshot: meseros, scored };
    const insertPayload = {
      restaurant_id,
      table_number,
      group_size,
      suggested_waiter: top.waiter.waiter_id,
      suggested_zone: top.waiter.zone || preferred_zone || null,
      score: top.score,
      context,
    };

    const { data: inserted, error } = await supabaseServer
      .from("table_assignments_log")
      .insert([insertPayload])
      .select()
      .single();

    if (error) {
      console.error("Error guardando log", error);
    }

    // 5) respuesta
    return NextResponse.json({
      ok: true,
      suggestion: {
        waiter_id: top.waiter.waiter_id,
        waiter_name: top.waiter.waiter_name || null,
        score: top.score,
        risk: top.risk,
        zone: top.waiter.zone || null,
        explanation: `Se sugiere ${top.waiter.waiter_name || 'mesero'} con score ${top.score.toFixed(1)} (proyección carga: ${(top.projectedLoadAfter || 0).toFixed(2)})`
      },
      log_id: inserted?.id || null
    });

  } catch (err: any) {
    console.error(err);
    return NextResponse.json({ ok: false, message: err.message || "error interno" }, { status: 500 });
  }
}