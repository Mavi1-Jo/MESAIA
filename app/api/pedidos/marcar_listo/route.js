import { supabaseServer } from "@/lib/supabaseServer";
import { NextResponse } from "next/server";
import { sendRealtimeEvent, EVENT_TYPES } from "@/lib/realtime";

/**
 * Endpoint para marcar un pedido como listo en cocina
 * POST /api/pedidos/marcar_listo
 * 
 * Body: { pedido_id: string }
 */
export async function POST(req) {
  try {
    const body = await req.json();
    const { pedido_id } = body;

    if (!pedido_id) {
      return NextResponse.json(
        { error: "Se requiere pedido_id" },
        { status: 400 }
      );
    }

    const supabase = supabaseServer;

    // 1. Obtener información del pedido
    const { data: pedido, error: pedidoError } = await supabase
      .from("pedidos")
      .select("id, mesa_id, restaurant_id, status, total_clp")
      .eq("id", pedido_id)
      .single();

    if (pedidoError || !pedido) {
      return NextResponse.json(
        { error: "Pedido no encontrado" },
        { status: 404 }
      );
    }

    // 2. Actualizar estado del pedido a "listo"
    const { error: updateError } = await supabase
      .from("pedidos")
      .update({
        status: "listo",
        updated_at: new Date().toISOString()
      })
      .eq("id", pedido_id);

    if (updateError) {
      console.error("Error actualizando pedido:", updateError);
      return NextResponse.json(
        { error: "Error al actualizar el pedido" },
        { status: 500 }
      );
    }

    // 3. Obtener información de la mesa
    let mesaInfo = null;
    if (pedido.mesa_id) {
      const { data } = await supabase
        .from("mesas")
        .select("id, name, restaurant_id")
        .eq("id", pedido.mesa_id)
        .single();
      mesaInfo = data;
    }

    // 4. Enviar evento de notificación en tiempo real
    try {
      await sendRealtimeEvent(supabase, EVENT_TYPES.PEDIDO_LISTO, {
        pedido_id: pedido.id,
        restaurant_id: pedido.restaurant_id,
        mesa_id: pedido.mesa_id || null,
        mesa_nombre: mesaInfo?.name || null,
        total_clp: pedido.total_clp,
        ready_at: new Date().toISOString()
      });
    } catch (realtimeError) {
      console.error("Error enviando evento Realtime (no crítico):", realtimeError);
    }

    return NextResponse.json(
      {
        ok: true,
        message: "Pedido marcado como listo",
        pedido_id: pedido.id
      },
      { status: 200 }
    );
  } catch (error) {
    console.error("Error en POST /api/pedidos/marcar_listo:", error);
    return NextResponse.json(
      { error: error.message || "Error interno del servidor" },
      { status: 500 }
    );
  }
}

