/**
 * Endpoint para reasignar manualmente una mesa a un mesero diferente
 * 
 * Permite a los administradores reasignar manualmente una mesa cuando
 * la sugerencia automática no es adecuada. Actualiza el log y crea
 * un registro en el historial.
 * 
 * POST /api/admin/assignments/reassign
 * Body: {
 *   log_id: string,
 *   new_waiter_id: string,
 *   assigned_by?: string (user_id)
 * }
 */
import { NextResponse } from "next/server";
import { supabaseServer } from "@/lib/supabaseServer";

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const { log_id, new_waiter_id, assigned_by } = body;

    if (!log_id || !new_waiter_id) {
      return NextResponse.json(
        { ok: false, message: "log_id y new_waiter_id son requeridos" },
        { status: 400 }
      );
    }

    // Obtener el log original
    const { data: originalLog, error: fetchError } = await supabaseServer
      .from("table_assignments_log")
      .select("*")
      .eq("id", log_id)
      .single();

    if (fetchError || !originalLog) {
      return NextResponse.json(
        { ok: false, message: "Log no encontrado" },
        { status: 404 }
      );
    }

    // Obtener información del nuevo mesero
    const { data: newWaiter, error: waiterError } = await supabaseServer
      .from("mesero_state")
      .select("waiter_id, waiter_name")
      .eq("restaurant_id", originalLog.restaurant_id)
      .eq("waiter_id", new_waiter_id)
      .single();

    if (waiterError || !newWaiter) {
      return NextResponse.json(
        { ok: false, message: "Mesero no encontrado" },
        { status: 404 }
      );
    }

    // Actualizar el log marcando como rechazada la sugerencia original
    // y registrando la reasignación manual
    const { error: updateError } = await supabaseServer
      .from("table_assignments_log")
      .update({
        accepted: false,
        decided_by: assigned_by || null,
        decision_at: new Date().toISOString()
      })
      .eq("id", log_id);

    if (updateError) {
      console.error("Error actualizando log:", updateError);
      return NextResponse.json(
        { ok: false, message: updateError.message },
        { status: 500 }
      );
    }

    // Crear registro en historial con la nueva asignación
    const historyPayload = {
      restaurant_id: originalLog.restaurant_id,
      table_number: originalLog.table_number,
      waiter_id: new_waiter_id,
      waiter_name: newWaiter.waiter_name || null,
      group_size: originalLog.group_size,
      zone: originalLog.suggested_zone,
      assigned_by: assigned_by || null,
      log_id: log_id,
      notes: `Reasignación manual desde sugerencia original (mesero: ${originalLog.suggested_waiter})`
    };

    const { data: historyData, error: historyError } = await supabaseServer
      .from("assignments_history")
      .insert([historyPayload])
      .select()
      .single();

    if (historyError) {
      console.error("Error creando historial:", historyError);
      return NextResponse.json(
        { ok: false, message: historyError.message },
        { status: 500 }
      );
    }

    return NextResponse.json({
      ok: true,
      data: {
        log_updated: true,
        history_entry: historyData
      }
    });

  } catch (err: any) {
    console.error("Error en /api/admin/assignments/reassign:", err);
    return NextResponse.json(
      { ok: false, message: err.message || "Error interno del servidor" },
      { status: 500 }
    );
  }
}

