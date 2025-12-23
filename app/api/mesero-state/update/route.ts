import { NextResponse } from "next/server";
import { supabaseServer } from "@/lib/supabaseServer";
import { validateRestaurantAccess, unauthorizedResponse, forbiddenResponse } from "@/lib/validateRestaurantAccess";

export const runtime = "nodejs";

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const { restaurant_id, waiter_id, current_tables, current_customers, avg_service_time_minutes, zone } = body;

    if (!restaurant_id || !waiter_id) {
      return NextResponse.json({ ok: false, message: "restaurant_id y waiter_id son requeridos" }, { status: 400 });
    }

    // Validar autenticación y pertenencia al restaurante
    const access = await validateRestaurantAccess(restaurant_id);
    if (!access) {
      return unauthorizedResponse("Se requiere autenticación y acceso al restaurante para actualizar estado de meseros");
    }

    // Validar que el rol permita actualizar estado (solo owner y manager)
    const role = (access.role ?? "").toLowerCase();
    if (!["owner", "manager"].includes(role)) {
      // DEBUG TEMPORAL: Solo en development
      if (process.env.NODE_ENV === "development") {
        console.log("[P0-002] role:", access.role, "restaurant:", restaurant_id, "user:", access.user?.id);
      }
      return forbiddenResponse("Solo owners y managers pueden actualizar estado de meseros");
    }

    // Upsert
    const { data, error } = await supabaseServer
      .from("mesero_state")
      .upsert([{
        restaurant_id, waiter_id, current_tables, current_customers, avg_service_time_minutes, zone, last_update: new Date().toISOString()
      }], { onConflict: 'waiter_id,restaurant_id' });

    if (error) throw error;
    return NextResponse.json({ ok: true, data });
  } catch (err: any) {
    console.error(err);
    return NextResponse.json({ ok: false, message: err.message }, { status: 500 });
  }
}