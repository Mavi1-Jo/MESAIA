import { supabaseServer } from "@/lib/supabaseServer";
import { NextResponse } from "next/server";
import { sendRealtimeEvent, EVENT_TYPES } from "@/lib/realtime";

/**
 * Endpoint para liberar automáticamente una mesa
 * POST /api/mesas/liberar_auto
 * 
 * Body: { mesa_id: string }
 * 
 * Este endpoint se llama automáticamente cuando:
 * - Un pedido está completamente pagado y el cliente se ha ido
 * - Se detecta que la mesa está libre después de un tiempo
 */
export async function POST(req) {
  try {
    const body = await req.json();
    const { mesa_id } = body;

    if (!mesa_id) {
      return NextResponse.json(
        { error: "Se requiere mesa_id" },
        { status: 400 }
      );
    }

    const supabase = supabaseServer;

    // 1. Obtener información de la mesa
    const { data: mesa, error: mesaError } = await supabase
      .from("mesas")
      .select("id, name, restaurant_id, estado_reserva, reserva_confirmada")
      .eq("id", mesa_id)
      .single();

    if (mesaError || !mesa) {
      return NextResponse.json(
        { error: "Mesa no encontrada" },
        { status: 404 }
      );
    }

    // 2. Liberar la mesa (limpiar datos de reserva si existen)
    const updateData = {
      estado_reserva: null,
      reserva_confirmada: false,
      reserva_nombre: null,
      reserva_hora: null,
      reserva_pago_flow_id: null,
      reserva_monto: null,
      reserva_expira: null,
      updated_at: new Date().toISOString()
    };

    const { error: updateError } = await supabase
      .from("mesas")
      .update(updateData)
      .eq("id", mesa_id);

    if (updateError) {
      console.error("Error liberando mesa:", updateError);
      return NextResponse.json(
        { error: "Error al liberar la mesa" },
        { status: 500 }
      );
    }

    // 3. Enviar evento de notificación en tiempo real
    try {
      await sendRealtimeEvent(supabase, EVENT_TYPES.MESA_LIBRE_AUTO, {
        mesa_id: mesa.id,
        restaurant_id: mesa.restaurant_id,
        mesa_nombre: mesa.name,
        liberada_at: new Date().toISOString()
      });
    } catch (realtimeError) {
      console.error("Error enviando evento Realtime (no crítico):", realtimeError);
    }

    return NextResponse.json(
      {
        ok: true,
        message: "Mesa liberada automáticamente",
        mesa_id: mesa.id
      },
      { status: 200 }
    );
  } catch (error) {
    console.error("Error en POST /api/mesas/liberar_auto:", error);
    return NextResponse.json(
      { error: error.message || "Error interno del servidor" },
      { status: 500 }
    );
  }
}

