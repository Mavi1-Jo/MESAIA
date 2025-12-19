/**
 * Endpoint para confirmar o rechazar una sugerencia de asignación
 * 
 * Actualiza el log de asignación con la decisión del usuario y,
 * si es aceptada, crea un registro en assignments_history.
 * 
 * POST /api/assign-table/confirm
 * Body: {
 *   log_id: string,
 *   accept: boolean,
 *   decided_by?: string (user_id)
 * }
 */
import { NextResponse } from "next/server";
import { supabaseServer } from "@/lib/supabaseServer";

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const { log_id, accept, decided_by } = body;

    if (!log_id) {
      return NextResponse.json(
        { ok: false, message: "log_id es requerido" },
        { status: 400 }
      );
    }

    // Actualizar el log con la decisión
    const { data: updatedLog, error: updateError } = await supabaseServer
      .from("table_assignments_log")
      .update({
        accepted: accept === true,
        decided_by: decided_by || null,
        decision_at: new Date().toISOString()
      })
      .eq("id", log_id)
      .select()
      .single();

    if (updateError) {
      console.error("Error actualizando log:", updateError);
      return NextResponse.json(
        { ok: false, message: updateError.message },
        { status: 500 }
      );
    }

    // Si la asignación fue aceptada, crear registro en historial
    if (accept === true && updatedLog) {
      const historyPayload = {
        restaurant_id: updatedLog.restaurant_id,
        table_number: updatedLog.table_number,
        waiter_id: updatedLog.suggested_waiter,
        waiter_name: null, // Se puede obtener del contexto si está disponible
        group_size: updatedLog.group_size,
        zone: updatedLog.suggested_zone,
        assigned_by: decided_by || null,
        log_id: log_id
      };

      // Intentar obtener el nombre del mesero del contexto si está disponible
      if (updatedLog.context && typeof updatedLog.context === 'object') {
        const context = updatedLog.context as any;
        if (context.meseros_snapshot) {
          const waiter = context.meseros_snapshot.find(
            (w: any) => w.waiter_id === updatedLog.suggested_waiter
          );
          if (waiter && waiter.waiter_name) {
            historyPayload.waiter_name = waiter.waiter_name;
          }
        }
      }

      const { error: historyError } = await supabaseServer
        .from("assignments_history")
        .insert([historyPayload]);

      if (historyError) {
        console.error("Error creando historial:", historyError);
        // No fallamos la operación si solo falla el historial
      }
    }

    return NextResponse.json({
      ok: true,
      data: updatedLog
    });

  } catch (err: any) {
    console.error("Error en /api/assign-table/confirm:", err);
    return NextResponse.json(
      { ok: false, message: err.message || "Error interno del servidor" },
      { status: 500 }
    );
  }
}