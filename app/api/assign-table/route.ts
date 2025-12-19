/**
 * Endpoint para solicitar asignación inteligente de mesa
 * 
 * Calcula el score para cada mesero disponible y sugiere el mejor candidato
 * basado en carga actual, tiempo de servicio, zona y otros factores.
 * 
 * POST /api/assign-table
 * Body: {
 *   restaurant_id: string,
 *   table_number: string,
 *   group_size: number,
 *   preferred_zone?: string,
 *   requested_by?: string (user_id)
 * }
 */
import { NextResponse } from "next/server";
import { supabaseServer } from "@/lib/supabaseServer";
import { computeScore, type AssignmentConfig, type WaiterState } from "@/lib/assignLogic";

async function fetchMeseroStates(restaurant_id: string): Promise<WaiterState[]> {
  const { data, error } = await supabaseServer
    .from("mesero_state")
    .select("*")
    .eq("restaurant_id", restaurant_id);
  if (error) throw error;
  return (data || []) as WaiterState[];
}

async function fetchConfig(restaurant_id: string): Promise<AssignmentConfig> {
  const { data, error } = await supabaseServer
    .from("assignments_config")
    .select("*")
    .eq("restaurant_id", restaurant_id)
    .single();
  if (error) {
    // Si no existe configuración, usar valores por defecto
    return {
      max_tables_per_waiter: 8,
      max_customers_per_waiter: 40,
      critical_load_threshold: 0.85,
      warning_load_threshold: 0.7,
    };
  }
  return data as AssignmentConfig;
}

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const { restaurant_id, table_number, group_size = 1, preferred_zone, requested_by } = body;

    if (!restaurant_id || !table_number) {
      return NextResponse.json(
        { ok: false, message: "restaurant_id y table_number son requeridos" },
        { status: 400 }
      );
    }

    // 1) Obtener estado de meseros y configuración
    const config = await fetchConfig(restaurant_id);
    const meseros = await fetchMeseroStates(restaurant_id);

    if (!meseros || meseros.length === 0) {
      return NextResponse.json(
        { ok: false, message: "No hay meseros disponibles" },
        { status: 404 }
      );
    }

    // 2) Calcular score para cada mesero
    const scored = meseros.map((w) => {
      const res = computeScore(w, config, group_size, preferred_zone);
      return { waiter: w, ...res };
    });

    // 3) Ordenar por score descendente y seleccionar el mejor
    const sorted = scored.sort((a, b) => b.score - a.score);
    const top = sorted[0];

    // Si el mejor score es negativo, no hay meseros disponibles
    if (top.score < 0) {
      return NextResponse.json(
        { ok: false, message: "No hay meseros disponibles que puedan atender este grupo" },
        { status: 404 }
      );
    }

    // 4) Guardar en table_assignments_log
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
      // Continuamos aunque falle el log
    }

    // 5) Respuesta con sugerencia
    return NextResponse.json({
      ok: true,
      suggestion: {
        waiter_id: top.waiter.waiter_id,
        waiter_name: top.waiter.waiter_name || null,
        score: top.score,
        risk: top.risk,
        zone: top.waiter.zone || null,
        explanation: `Se sugiere ${top.waiter.waiter_name || 'mesero'} con score ${top.score.toFixed(1)} (proyección carga: ${(top.projectedLoadAfter * 100).toFixed(1)}%)`
      },
      log_id: inserted?.id || null
    });

  } catch (err: any) {
    console.error("Error en /api/assign-table:", err);
    return NextResponse.json(
      { ok: false, message: err.message || "Error interno del servidor" },
      { status: 500 }
    );
  }
}