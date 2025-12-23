"use client";

import { useEffect, useState } from "react";
import { supabaseClient } from "@/lib/supabaseClient";
import { isOutOfStock, isLowStock } from "@/lib/stock";

type PedidoItem = {
  id: number;
  quantity: number;
  unit_price_clp: number;
  total_price_clp: number;
  notes: string | null;
  producto: {
    id: number;
    name: string;
    stock: number | null;
    stock_minimo: number | null;
    alerta_stock: boolean | null;
  } | null;
};

type Pedido = {
  id: number;
  mesa_id: number;
  status: string;
  total_clp: number;
  notes: string | null;
  created_at: string;
  updated_at: string;
  mesa: {
    id: number;
    name: string;
  } | null;
  pedido_items: PedidoItem[];
};

type OrderStatus = "pending" | "accepted" | "preparing" | "ready" | "served" | "cancelled";

// Función para obtener emoji según el nombre del producto
const getProductEmoji = (productName: string): string => {
  const name = productName.toLowerCase();
  if (name.includes("pizza")) return "🍕";
  if (name.includes("hamburguesa") || name.includes("burger")) return "🍔";
  if (name.includes("bebida") || name.includes("cola") || name.includes("refresco")) return "🥤";
  if (name.includes("papas") || name.includes("fritas")) return "🍟";
  if (name.includes("pasta") || name.includes("fettuccine") || name.includes("alfredo")) return "🍝";
  if (name.includes("ensalada") || name.includes("salad")) return "🥗";
  if (name.includes("pollo") || name.includes("chicken")) return "🍗";
  if (name.includes("pescado") || name.includes("fish")) return "🐟";
  if (name.includes("carne") || name.includes("beef") || name.includes("steak")) return "🥩";
  if (name.includes("sopa") || name.includes("soup")) return "🍲";
  if (name.includes("postre") || name.includes("dessert")) return "🍰";
  if (name.includes("café") || name.includes("coffee")) return "☕";
  return "📝";
};

export default function KitchenDashboard() {
  const [pedidos, setPedidos] = useState<Pedido[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [updating, setUpdating] = useState<number | null>(null);

  // Función para cargar pedidos activos
  const cargarPedidos = async () => {
    try {
      setError(null);

      // Cargar pedidos activos (status ≠ cancelled / served) ordenados por created_at asc
      const { data, error: fetchError } = await supabaseClient
        .from("pedidos")
        .select(
          `
          id,
          mesa_id,
          status,
          total_clp,
          notes,
          created_at,
          updated_at,
          mesa:mesas (
            id,
            name
          ),
          pedido_items:pedido_items (
            id,
            quantity,
            unit_price_clp,
            total_price_clp,
            notes,
            producto:productos (
              id,
              name,
              stock,
              stock_minimo,
              alerta_stock
            )
          )
        `
        )
        .not("status", "in", "('cancelled', 'served')")
        .order("created_at", { ascending: true });

      if (fetchError) {
        throw fetchError;
      }

      setPedidos((data || []) as unknown as Pedido[]);
    } catch (err: any) {
      console.error("Error cargando pedidos:", err);
      setError(err.message || "Error al cargar los pedidos");
    } finally {
      setLoading(false);
    }
  };

  // Función para actualizar estado del pedido
  const actualizarEstado = async (pedidoId: number, nuevoStatus: OrderStatus) => {
    try {
      setUpdating(pedidoId);

      const response = await fetch("/api/pedidos/update-status", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          pedido_id: pedidoId,
          nuevo_status: nuevoStatus,
        }),
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.error || "Error al actualizar el estado");
      }

      // Recargar pedidos después de actualizar
      await cargarPedidos();

      // Notificación cuando el pedido pasa a "ready"
      if (nuevoStatus === "ready") {
        // Sonido opcional
        if (typeof window !== "undefined" && "Audio" in window) {
          try {
            const audio = new Audio("data:audio/wav;base64,UklGRnoGAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YQoGAACBhYqFbF1fdJivrJBhNjVgodDbq2EcBj+a2/LDciUFLIHO8tiJNwgZaLvt559NEAxQp+PwtmMcBjiR1/LMeSwFJHfH8N2QQAoUXrTp66hVFApGn+DyvmwhBSuBzvLZijcIGWi77+efTRAMUKfj8LZjHAY4kdfyzHksBSR3x/Dej0AKFF606euoVRQKRp/g8r5sIQUrgc7y2Yo3CBlou+/nn00QDFCn4/C2YxwGOJHX8sx5LAUkd8fw3o9AChRetOnrqFUU");
            audio.play().catch(() => {
              // Ignorar errores de audio
            });
          } catch (e) {
            // Ignorar errores de audio
          }
        }
        // Alerta del navegador
        if (typeof window !== "undefined" && "Notification" in window) {
          if (Notification.permission === "granted") {
            new Notification("Pedido listo", {
              body: `El pedido #${pedidoId} está listo para servir`,
              icon: "/favicon.ico",
            });
          }
        }
      }
    } catch (err: any) {
      console.error("Error actualizando estado:", err);
      alert(err.message || "Error al actualizar el estado del pedido");
    } finally {
      setUpdating(null);
    }
  };

  // Obtener el siguiente estado posible
  const getNextStatus = (currentStatus: string): OrderStatus | null => {
    const statusMap: Record<string, OrderStatus> = {
      pending: "accepted",
      accepted: "preparing",
      preparing: "ready",
      ready: "served",
    };
    return statusMap[currentStatus] || null;
  };

  // Obtener el texto del botón según el estado
  const getButtonText = (status: string): string => {
    const buttonTexts: Record<string, string> = {
      pending: "Aceptar pedido",
      accepted: "Comenzar preparación",
      preparing: "Listo para servir",
      ready: "Marcar como servido",
    };
    return buttonTexts[status] || "";
  };

  // Obtener el color del borde según el estado
  const getBorderColor = (status: string, tieneProblemas: boolean): string => {
    if (tieneProblemas) return "border-red-600";
    if (status === "pending" || status === "accepted") return "border-yellow-500";
    if (status === "preparing") return "border-blue-500";
    if (status === "ready") return "border-green-600";
    return "border-gray-500";
  };

  // Obtener el color del badge de estado
  const getStatusBadgeColor = (status: string, tieneProblemas: boolean): string => {
    if (tieneProblemas) return "bg-red-500 text-white";
    if (status === "pending" || status === "accepted") return "bg-yellow-400 text-gray-900";
    if (status === "preparing") return "bg-blue-400 text-white";
    if (status === "ready") return "bg-green-500 text-white";
    return "bg-gray-400 text-white";
  };

  // Obtener el texto del estado para mostrar
  const getStatusText = (status: string): string => {
    if (status === "pending" || status === "accepted") return "pending";
    if (status === "preparing") return "preparing";
    if (status === "ready") return "ready";
    return status;
  };

  // Obtener el color del botón según el estado
  const getButtonColor = (status: string): string => {
    if (status === "ready") return "bg-green-700 hover:bg-green-800";
    if (status === "preparing") return "bg-yellow-500 hover:bg-yellow-600";
    return "bg-green-500 hover:bg-green-600";
  };

  // Obtener ingrediente faltante si hay problemas de stock
  const getIngredienteFaltante = (pedido: Pedido): string | null => {
    const itemConProblema = pedido.pedido_items.find((item) => {
      if (!item.producto) return false;
      return isOutOfStock(item.producto);
    });
    return itemConProblema?.producto?.name || null;
  };

  // Verificar si hay problemas de stock en el pedido
  const tieneProblemasStock = (pedido: Pedido): boolean => {
    return pedido.pedido_items.some((item) => {
      if (!item.producto) return false;
      return isOutOfStock(item.producto) || isLowStock(item.producto);
    });
  };

  useEffect(() => {
    // Cargar pedidos iniciales
    cargarPedidos();

    // Solicitar permiso para notificaciones
    if (typeof window !== "undefined" && "Notification" in window && Notification.permission === "default") {
      Notification.requestPermission();
    }

    // Suscribirse a cambios en tiempo real en la tabla pedidos
    const channelPedidos = supabaseClient
      .channel("kitchen-dashboard-pedidos")
      .on(
        "postgres_changes",
        {
          event: "*", // INSERT, UPDATE, DELETE
          schema: "public",
          table: "pedidos",
        },
        (payload) => {
          console.log("Cambio detectado en pedidos:", payload);
          // Recargar pedidos cuando hay cambios
          cargarPedidos();
        }
      )
      .subscribe();

    // Suscribirse a cambios en tiempo real en la tabla productos (para stock)
    const channelStockProductos = supabaseClient
      .channel("kitchen-dashboard-stock")
      .on(
        "postgres_changes",
        {
          event: "UPDATE",
          schema: "public",
          table: "productos",
        },
        (payload) => {
          console.log("Cambio detectado en stock (productos):", payload);
          // Recargar pedidos para actualizar stock mostrado
          cargarPedidos();
        }
      )
      .subscribe();

    // Limpiar suscripciones al desmontar
    return () => {
      supabaseClient.removeChannel(channelPedidos);
      supabaseClient.removeChannel(channelStockProductos);
    };
  }, []);

  const formatearFecha = (fecha: string) => {
    if (!fecha) return "-";
    const d = new Date(fecha);
    return d.toLocaleTimeString("es-CL", {
      hour: "2-digit",
      minute: "2-digit",
    });
  };

  const formatearPrecio = (precio: number) => {
    return `$${precio?.toLocaleString("es-CL") || "0"}`;
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center">
        <div className="text-center">
          <p className="text-lg text-slate-600">Cargando pedidos...</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4">
        <div className="text-center max-w-md">
          <h2 className="text-xl font-semibold text-red-600 mb-2">Error</h2>
          <p className="text-slate-600 mb-4">{error}</p>
          <button
            onClick={cargarPedidos}
            className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700"
          >
            Reintentar
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-100 p-6">
      <h1 className="text-3xl font-bold text-gray-800 mb-6">Dashboard de Cocina</h1>

      {/* Contenedor de tarjetas */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {pedidos.length === 0 ? (
          <div className="col-span-full bg-white shadow-md rounded-lg p-8 text-center">
            <p className="text-lg text-gray-500">No hay pedidos activos en cocina</p>
          </div>
        ) : (
          pedidos.map((pedido) => {
            const mesaNombre = pedido.mesa?.name || `Mesa ${pedido.mesa_id}`;
            const nextStatus = getNextStatus(pedido.status);
            const buttonText = getButtonText(pedido.status);
            const tieneProblemas = tieneProblemasStock(pedido);
            const ingredienteFaltante = getIngredienteFaltante(pedido);
            const borderColor = getBorderColor(pedido.status, tieneProblemas);
            const statusBadgeColor = getStatusBadgeColor(pedido.status, tieneProblemas);
            const statusText = tieneProblemas ? "stock_insufficient" : getStatusText(pedido.status);
            const buttonColor = getButtonColor(pedido.status);

            return (
              <div
                key={pedido.id}
                className={`bg-white shadow-md rounded-lg p-5 border-l-4 ${borderColor}`}
              >
                <header className="flex justify-between items-center mb-4">
                  <h2 className="text-xl font-semibold">{mesaNombre}</h2>
                  <span className={`text-sm font-medium ${tieneProblemas ? "text-red-600" : "text-gray-500"}`}>
                    {tieneProblemas ? "ALERTA" : formatearFecha(pedido.created_at)}
                  </span>
                </header>

                <div className="mb-4">
                  <p className="font-semibold mb-2">Items:</p>
                  {pedido.pedido_items && pedido.pedido_items.length > 0 ? (
                    <ul className="list-disc ml-5 text-gray-700">
                      {pedido.pedido_items.map((item) => {
                        const producto = item.producto;
                        const emoji = producto ? getProductEmoji(producto.name) : "📝";
                        const agotado = producto ? isOutOfStock(producto) : false;

                        return (
                          <li key={item.id}>
                            {emoji} {producto?.name || "Producto eliminado"} (x{item.quantity})
                            {item.notes && ` - ${item.notes}`}
                          </li>
                        );
                      })}
                    </ul>
                  ) : (
                    <p className="text-gray-500 text-sm">No hay items en este pedido</p>
                  )}
                </div>

                <div className="mb-4">
                  <span className="text-sm font-semibold text-gray-600">Estado: </span>
                  <span className={`px-2 py-1 text-sm rounded ${statusBadgeColor}`}>
                    {statusText}
                  </span>
                </div>

                {tieneProblemas && ingredienteFaltante && (
                  <div className="text-red-600 font-semibold text-sm mb-3">
                    Ingrediente faltante: {ingredienteFaltante}
                  </div>
                )}

                <div className="flex gap-3">
                  {nextStatus ? (
                    <button
                      onClick={() => actualizarEstado(pedido.id, nextStatus)}
                      disabled={updating === pedido.id}
                      className={`flex-1 ${buttonColor} text-white py-2 rounded font-semibold ${
                        updating === pedido.id ? "opacity-50 cursor-not-allowed" : ""
                      }`}
                    >
                      {updating === pedido.id ? "Actualizando..." : buttonText}
                    </button>
                  ) : tieneProblemas ? (
                    <button className="flex-1 bg-gray-300 text-gray-700 py-2 rounded font-semibold hover:bg-gray-400">
                      Cancelar
                    </button>
                  ) : null}
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}

