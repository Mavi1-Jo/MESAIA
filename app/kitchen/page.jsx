"use client";

import { useEffect, useState } from "react";
import { supabaseClient } from "@/lib/supabaseClient";
import { isOutOfStock, isLowStock } from "@/lib/stock";

export default function KitchenPage() {
  const [pedidos, setPedidos] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  // Función para cargar pedidos desde Supabase
  const cargarPedidos = async () => {
    try {
      setError(null);

      // Cargar pedidos que están listos para cocina
      // Según la documentación: 'sent_to_kitchen' o 'in_preparation'
      const { data, error: fetchError } = await supabase
        .from("pedidos")
        .select(
          `
          id,
          mesa_id,
          status,
          total_clp,
          created_at,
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
        .in("status", ["sent_to_kitchen", "in_preparation", "paid", "draft"])
        .order("created_at", { ascending: true });

      if (fetchError) {
        throw fetchError;
      }

      setPedidos(data || []);
    } catch (err) {
      console.error("Error cargando pedidos:", err);
      setError(err.message || "Error al cargar los pedidos");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    // Cargar pedidos iniciales
    cargarPedidos();

    // Suscribirse a cambios en tiempo real en la tabla pedidos
    const channelPedidos = supabase
      .channel("pedidos-changes")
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
    const channelStockProductos = supabase
      .channel("stock-productos-changes")
      .on(
        "postgres_changes",
        {
          event: "UPDATE", // Solo UPDATE porque el stock cambia, no se inserta/elimina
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

  const formatearFecha = (fecha) => {
    if (!fecha) return "-";
    const d = new Date(fecha);
    return d.toLocaleTimeString("es-CL", {
      hour: "2-digit",
      minute: "2-digit",
    });
  };

  const formatearPrecio = (precio) => {
    return `$${precio?.toLocaleString("es-CL") || "0"}`;
  };

  if (loading) {
    return (
      <div style={{ padding: 20, textAlign: "center" }}>
        <p>Cargando pedidos...</p>
      </div>
    );
  }

  if (error) {
    return (
      <div style={{ padding: 20, textAlign: "center" }}>
        <h2>Error</h2>
        <p>{error}</p>
        <button onClick={cargarPedidos} style={{ marginTop: 10, padding: "10px 20px" }}>
          Reintentar
        </button>
      </div>
    );
  }

  return (
    <div style={{ padding: 20, maxWidth: 1200, margin: "0 auto" }}>
      <h1>Kitchen Display System (KDS)</h1>
      <p style={{ color: "#666", marginBottom: 30 }}>
        Pedidos en tiempo real - Actualización automática
      </p>

      {pedidos.length === 0 ? (
        <div
          style={{
            padding: 40,
            textAlign: "center",
            background: "#f5f5f5",
            borderRadius: 8,
          }}
        >
          <p style={{ fontSize: "1.2em", color: "#666" }}>No hay pedidos en cocina</p>
        </div>
      ) : (
        <div style={{ display: "grid", gap: 20 }}>
          {pedidos.map((pedido) => {
            const mesaNombre = pedido.mesa?.name || `Mesa ${pedido.mesa_id}`;
            const estadoColor =
              pedido.status === "in_preparation"
                ? "#ffa500"
                : pedido.status === "sent_to_kitchen"
                ? "#4CAF50"
                : "#2196F3";

            return (
              <div
                key={pedido.id}
                style={{
                  border: `2px solid ${estadoColor}`,
                  borderRadius: 12,
                  padding: 20,
                  background: "#fff",
                  boxShadow: "0 2px 8px rgba(0,0,0,0.1)",
                }}
              >
                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    marginBottom: 15,
                    paddingBottom: 15,
                    borderBottom: "2px solid #eee",
                  }}
                >
                  <div>
                    <h2 style={{ margin: 0, fontSize: "1.5em" }}>{mesaNombre}</h2>
                    <p style={{ margin: "5px 0 0 0", color: "#666", fontSize: "0.9em" }}>
                      Pedido #{pedido.id} • {formatearFecha(pedido.created_at)}
                    </p>
                  </div>
                  <div style={{ textAlign: "right" }}>
                    <div
                      style={{
                        display: "inline-block",
                        padding: "5px 15px",
                        background: estadoColor,
                        color: "white",
                        borderRadius: 20,
                        fontSize: "0.9em",
                        fontWeight: "bold",
                        textTransform: "uppercase",
                      }}
                    >
                      {pedido.status === "in_preparation"
                        ? "En Preparación"
                        : pedido.status === "sent_to_kitchen"
                        ? "Enviado a Cocina"
                        : "Pagado"}
                    </div>
                    <p style={{ margin: "10px 0 0 0", fontSize: "1.2em", fontWeight: "bold" }}>
                      Total: {formatearPrecio(pedido.total_clp)}
                    </p>
                  </div>
                </div>

                <div style={{ marginTop: 15 }}>
                  <h3 style={{ marginBottom: 10, fontSize: "1.1em" }}>Items:</h3>
                  {pedido.pedido_items && pedido.pedido_items.length > 0 ? (
                    <div style={{ display: "grid", gap: 10 }}>
                      {pedido.pedido_items.map((item) => {
                        const producto = item.producto;
                        const agotado = producto ? isOutOfStock(producto) : false;
                        const bajoStock = producto ? isLowStock(producto) : false;

                        return (
                          <div
                            key={item.id}
                            style={{
                              display: "flex",
                              justifyContent: "space-between",
                              alignItems: "center",
                              padding: 10,
                              background: agotado ? "#ffebee" : "#f9f9f9",
                              borderRadius: 6,
                              border: agotado ? "1px solid #f44336" : bajoStock ? "1px solid #ff9800" : "1px solid transparent",
                            }}
                          >
                            <div style={{ flex: 1 }}>
                              <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                                <strong style={{ color: agotado ? "#999" : "#000" }}>
                                  {producto?.name || "Producto eliminado"}
                                </strong>
                                <span style={{ color: "#666" }}>x{item.quantity}</span>
                                {agotado && (
                                  <span
                                    style={{
                                      padding: "2px 8px",
                                      background: "#f44336",
                                      color: "white",
                                      borderRadius: 4,
                                      fontSize: "0.75em",
                                      fontWeight: "bold",
                                    }}
                                  >
                                    AGOTADO
                                  </span>
                                )}
                                {bajoStock && !agotado && (
                                  <span
                                    style={{
                                      padding: "2px 8px",
                                      background: "#ff9800",
                                      color: "white",
                                      borderRadius: 4,
                                      fontSize: "0.75em",
                                      fontWeight: "bold",
                                    }}
                                  >
                                    BAJO STOCK
                                  </span>
                                )}
                              </div>
                              {item.notes && (
                                <p style={{ margin: "5px 0 0 0", fontSize: "0.9em", color: "#666" }}>
                                  Nota: {item.notes}
                                </p>
                              )}
                              {producto && producto.stock !== null && producto.stock !== undefined && (
                                <p
                                  style={{
                                    margin: "5px 0 0 0",
                                    fontSize: "0.85em",
                                    color: agotado ? "#f44336" : bajoStock ? "#ff9800" : "#4CAF50",
                                    fontWeight: "500",
                                  }}
                                >
                                  {agotado ? "✗ Stock: Agotado" : bajoStock ? `⚠ Stock: ${producto.stock} (Bajo stock)` : `✓ Stock: ${producto.stock} disponibles`}
                                </p>
                              )}
                            </div>
                            <div style={{ fontWeight: "bold", color: agotado ? "#999" : "#000" }}>
                              {formatearPrecio(item.total_price_clp)}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  ) : (
                    <p style={{ color: "#666" }}>No hay items en este pedido</p>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}