import { NextRequest, NextResponse } from "next/server";
import { supabaseServer } from "@/lib/supabaseServer";
import { protectRouteAny } from "@/auth/protectRoute";
import { validateRestaurantAccess } from "@/lib/validateRestaurantAccess";

type OrderStatus = "pending" | "accepted" | "preparing" | "ready" | "served" | "cancelled";

// Mapa de transiciones válidas de estado
const VALID_TRANSITIONS: Record<OrderStatus, OrderStatus[]> = {
  pending: ["accepted"],
  accepted: ["preparing"],
  preparing: ["ready"],
  ready: ["served"],
  served: [], // No se puede cambiar desde served
  cancelled: [], // No se puede cambiar desde cancelled
};

/**
 * Valida si una transición de estado es válida
 */
function isValidTransition(currentStatus: string, newStatus: OrderStatus): boolean {
  const validNextStatuses = VALID_TRANSITIONS[currentStatus as OrderStatus];
  return validNextStatuses?.includes(newStatus) || false;
}

/**
 * POST /api/pedidos/update-status
 * Actualiza el estado de un pedido
 * 
 * Requiere permisos: kitchen o admin
 */
export async function POST(req: NextRequest) {
  return protectRouteAny(req, ["view_kitchen_dashboard", "view_admin_panel", "manage_orders"], async (user) => {
    try {
      const body = await req.json();
      const { pedido_id, nuevo_status } = body;

      // Validaciones básicas
      if (!pedido_id || !nuevo_status) {
        return NextResponse.json(
          {
            error: "Datos inválidos",
            message: "Se requiere pedido_id y nuevo_status",
          },
          { status: 400 }
        );
      }

      // Validar que el nuevo_status es válido
      const validStatuses: OrderStatus[] = ["pending", "accepted", "preparing", "ready", "served", "cancelled"];
      if (!validStatuses.includes(nuevo_status)) {
        return NextResponse.json(
          {
            error: "Estado inválido",
            message: `El estado debe ser uno de: ${validStatuses.join(", ")}`,
          },
          { status: 400 }
        );
      }

      const supabase = supabaseServer;

      // 1. Obtener el pedido actual para verificar el estado actual y restaurante
      const { data: pedidoActual, error: fetchError } = await supabase
        .from("pedidos")
        .select("id, status, restaurant_id")
        .eq("id", pedido_id)
        .single();

      if (fetchError || !pedidoActual) {
        return NextResponse.json(
          {
            error: "Pedido no encontrado",
            message: "El pedido especificado no existe",
          },
          { status: 404 }
        );
      }

      // P1-001: Validar que el pedido pertenece al restaurante del usuario
      const access = await validateRestaurantAccess(pedidoActual.restaurant_id);
      if (!access) {
        return NextResponse.json(
          {
            error: "No autorizado",
            message: "No tienes acceso a este restaurante",
          },
          { status: 401 }
        );
      }

      // 2. Validar que el cambio de estado es válido
      if (!isValidTransition(pedidoActual.status, nuevo_status)) {
        return NextResponse.json(
          {
            error: "Transición de estado inválida",
            message: `No se puede cambiar de "${pedidoActual.status}" a "${nuevo_status}". Transiciones válidas: ${VALID_TRANSITIONS[pedidoActual.status as OrderStatus]?.join(", ") || "ninguna"}`,
          },
          { status: 400 }
        );
      }

      // 3. Actualizar el estado del pedido
      const { data: pedidoActualizado, error: updateError } = await supabase
        .from("pedidos")
        .update({
          status: nuevo_status,
          updated_at: new Date().toISOString(),
        })
        .eq("id", pedido_id)
        .select()
        .single();

      if (updateError) {
        console.error("Error actualizando pedido:", updateError);
        return NextResponse.json(
          {
            error: "Error al actualizar el pedido",
            message: updateError.message,
          },
          { status: 500 }
        );
      }

      // 4. Supabase Realtime se encarga automáticamente de notificar los cambios
      // cuando se actualiza la tabla pedidos, por lo que no necesitamos enviar
      // eventos adicionales. Los clientes suscritos recibirán la actualización automáticamente.

      return NextResponse.json(
        {
          success: true,
          message: "Estado del pedido actualizado correctamente",
          data: {
            pedido_id,
            status_anterior: pedidoActual.status,
            nuevo_status,
            pedido: pedidoActualizado,
          },
        },
        { status: 200 }
      );
    } catch (error: any) {
      console.error("Error en update-status:", error);
      return NextResponse.json(
        {
          error: "Error interno del servidor",
          message: error.message || "Error al procesar la solicitud",
        },
        { status: 500 }
      );
    }
  });
}

