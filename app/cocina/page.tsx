"use client";

import { useEffect, useState } from "react";
import { createClient, RealtimeChannel } from "@supabase/supabase-js";
import type { RealtimePostgresChangesPayload } from "@supabase/realtime-js";
import { OrderCard } from "@/components/OrderCard";

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
);

type OrderStatus = "pending" | "preparing" | "ready" | "stock_insufficient" | "served" | "cancelled";

type Order = {
  id: string;
  created_at: string;
  status: OrderStatus;
  table_number: string;
  items_json: string;
};

type OrderPayload = RealtimePostgresChangesPayload<Order>;

function isOrder(value: unknown): value is Order {
  if (typeof value !== "object" || value === null) return false;
  
  const obj = value as Record<string, unknown>;
  const validStatuses: OrderStatus[] = ["pending", "preparing", "ready", "stock_insufficient", "served", "cancelled"];
  
  return (
    typeof obj.id === "string" &&
    typeof obj.created_at === "string" &&
    typeof obj.status === "string" &&
    validStatuses.includes(obj.status as OrderStatus) &&
    typeof obj.table_number === "string" &&
    typeof obj.items_json === "string"
  );
}

export default function CocinaPage() {
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);

  // 1. Cargar pedidos
  async function loadOrders() {
    const { data, error } = await supabase
      .from("orders")
      .select("id, created_at, status, table_number, items_json");

    if (error) console.error("Error:", error);
    else setOrders(data || []);

    setLoading(false);
  }

  // 2. Suscripción realtime
  function subscribeRealtime(): RealtimeChannel {
    return supabase
      .channel("orders-changes")
      .on("postgres_changes", { event: "*", schema: "public", table: "orders" }, (payload: OrderPayload) => {
        console.log("Realtime update:", payload);

        // Type guard: verificar que payload.new existe y es un Order válido
        const newOrder = payload.new;
        if (!newOrder || !isOrder(newOrder)) {
          console.warn("Invalid payload.new in realtime update:", payload);
          return;
        }

        setOrders((prev) => {
          const idx = prev.findIndex((o) => o.id === newOrder.id);

          if (idx >= 0) {
            const newArray = [...prev];
            newArray[idx] = newOrder; // reemplaza
            return newArray;
          } else {
            return [...prev, newOrder];
          }
        });
      })
      .subscribe();
  }

  // 3. Cargar + suscribir
  useEffect(() => {
    loadOrders();
    const channel = subscribeRealtime();

    // Cleanup: remover la suscripción cuando el componente se desmonte
    return () => {
      supabase.removeChannel(channel);
    };
  }, []);

  if (loading)
    return <div className="p-6 text-xl font-semibold">Cargando pedidos...</div>;

  return (
    <div className="min-h-screen bg-gray-100 p-6">
      <h1 className="text-3xl font-bold text-gray-800 mb-6">Dashboard de Cocina</h1>

      {orders.length === 0 && (
        <p className="text-gray-600 text-lg">No hay pedidos pendientes.</p>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {orders.map((order) => (
          <OrderCard key={order.id} order={order} />
        ))}
      </div>
    </div>
  );
}