// /app/api/assign-table/confirm/route.ts
import { NextResponse } from "next/server";
import { supabaseServer } from "@/lib/supabaseServer";
import { validateRestaurantAccess, unauthorizedResponse, forbiddenResponse } from "@/lib/validateRestaurantAccess";

export const runtime = "nodejs";

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const { log_id, accept, decided_by } = body;
    if (!log_id) return NextResponse.json({ ok: false, message: "log_id required" }, { status: 400 });

    // 1. Obtener el restaurant_id desde el log antes de validar
    const { data: logEntry, error: logError } = await supabaseServer
      .from("table_assignments_log")
      .select("restaurant_id")
      .eq("id", log_id)
      .maybeSingle();

    if (logError || !logEntry) {
      return NextResponse.json({ ok: false, message: "Log de asignación no encontrado" }, { status: 404 });
    }

    // 2. Validar autenticación y pertenencia al restaurante
    const access = await validateRestaurantAccess(logEntry.restaurant_id);
    if (!access) {
      return unauthorizedResponse("Se requiere autenticación y acceso al restaurante para confirmar asignaciones");
    }

    // Validar que el rol permita confirmar asignaciones (solo owner y manager)
    const role = (access.role ?? "").toLowerCase();
    if (!["owner", "manager"].includes(role)) {
      // DEBUG TEMPORAL: Solo en development
      if (process.env.NODE_ENV === "development") {
        console.log("[P0-001] role:", access.role, "restaurant:", logEntry.restaurant_id, "user:", access.user?.id);
      }
      return forbiddenResponse("Solo owners y managers pueden confirmar asignaciones");
    }

    // 4. Actualizar el log (ahora con seguridad validada)
    const { data, error } = await supabaseServer
      .from("table_assignments_log")
      .update({ 
        accepted: accept === true, 
        decided_by: decided_by || access.user.id, 
        decision_at: new Date().toISOString() 
      })
      .eq("id", log_id)
      .eq("restaurant_id", logEntry.restaurant_id); // Extra seguridad: validar restaurant_id en el update

    if (error) return NextResponse.json({ ok: false, message: error.message }, { status: 500 });

    return NextResponse.json({ ok: true, data: data?.[0] || null });
  } catch (err: any) {
    console.error(err);
    return NextResponse.json({ ok: false, message: err.message || "error" }, { status: 500 });
  }
}