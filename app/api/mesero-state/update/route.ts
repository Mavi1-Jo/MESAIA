/**
 * Endpoint para actualizar el estado de un mesero
 * 
 * Realiza un upsert del estado actual del mesero (mesas atendidas, clientes, etc.)
 * Se usa para mantener el estado en tiempo real de la carga de trabajo.
 * 
 * POST /api/mesero-state/update
 * Body: {
 *   restaurant_id: string,
 *   waiter_id: string,
 *   current_tables: number,
 *   current_customers: number,
 *   avg_service_time_minutes?: number,
 *   zone?: string,
 *   waiter_name?: string,
 *   is_overloaded?: boolean
 * }
 */
import { NextResponse } from "next/server";
import { supabaseServer } from "@/lib/supabaseServer";

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const {
      restaurant_id,
      waiter_id,
      current_tables,
      current_customers,
      avg_service_time_minutes,
      zone,
      waiter_name,
      is_overloaded
    } = body;

    if (!restaurant_id || !waiter_id) {
      return NextResponse.json(
        { ok: false, message: "restaurant_id y waiter_id son requeridos" },
        { status: 400 }
      );
    }

    // Upsert del estado del mesero
    const updatePayload: any = {
      restaurant_id,
      waiter_id,
      current_tables: current_tables ?? 0,
      current_customers: current_customers ?? 0,
      last_update: new Date().toISOString()
    };

    if (avg_service_time_minutes !== undefined) {
      updatePayload.avg_service_time_minutes = avg_service_time_minutes;
    }
    if (zone !== undefined) {
      updatePayload.zone = zone;
    }
    if (waiter_name !== undefined) {
      updatePayload.waiter_name = waiter_name;
    }
    if (is_overloaded !== undefined) {
      updatePayload.is_overloaded = is_overloaded;
    }

    const { data, error } = await supabaseServer
      .from("mesero_state")
      .upsert([updatePayload], {
        onConflict: 'restaurant_id,waiter_id'
      })
      .select()
      .single();

    if (error) {
      console.error("Error actualizando estado del mesero:", error);
      return NextResponse.json(
        { ok: false, message: error.message },
        { status: 500 }
      );
    }

    return NextResponse.json({
      ok: true,
      data
    });

  } catch (err: any) {
    console.error("Error en /api/mesero-state/update:", err);
    return NextResponse.json(
      { ok: false, message: err.message || "Error interno del servidor" },
      { status: 500 }
    );
  }
}