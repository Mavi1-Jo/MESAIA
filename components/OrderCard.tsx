"use client";

import { supabaseClient } from "@/lib/supabaseClient";

type OrderStatus = "pending" | "preparing" | "ready" | "stock_insufficient" | "served" | "cancelled";

type OrderItem = {
  id: string;
  qty: number;
  name?: string;
  emoji?: string;
  price?: number;
  precio?: number;
};

type Order = {
  id: string;
  table_number: string;
  created_at: string;
  status: OrderStatus;
  items_json: string | OrderItem[] | object;
};

type OrderCardProps = {
  order: Order;
};

function parseItemsJson(itemsJson: string | OrderItem[] | object): OrderItem[] {
  if (Array.isArray(itemsJson)) {
    return itemsJson;
  }
  if (typeof itemsJson === "object" && itemsJson !== null) {
    return [itemsJson as OrderItem];
  }
  if (typeof itemsJson === "string") {
    try {
      const parsed = JSON.parse(itemsJson);
      return Array.isArray(parsed) ? parsed : [parsed];
    } catch {
      return [];
    }
  }
  return [];
}

export function OrderCard({ order }: OrderCardProps) {
  const { id, table_number, created_at, status, items_json } = order;
  const items = parseItemsJson(items_json);

  const statusStyles: Record<OrderStatus, string> = {
    pending: "border-yellow-500",
    preparing: "border-blue-500",
    ready: "border-green-600",
    stock_insufficient: "border-red-600",
    served: "border-gray-500",
    cancelled: "border-gray-400",
  };

  const statusBadge: Record<OrderStatus, string> = {
    pending: "bg-yellow-400 text-gray-900",
    preparing: "bg-blue-400 text-white",
    ready: "bg-green-500 text-white",
    stock_insufficient: "bg-red-500 text-white",
    served: "bg-gray-500 text-white",
    cancelled: "bg-gray-400 text-white",
  };

  async function updateStatus(newStatus: OrderStatus) {
    await supabaseClient
      .from("orders")
      .update({ status: newStatus })
      .eq("id", id);
  }

  return (
    <div className={`bg-white shadow-md rounded-lg p-5 border-l-4 ${statusStyles[status]}`}>
      <header className="flex justify-between items-center mb-4">
        <h2 className="text-xl font-semibold">Mesa {table_number}</h2>
        <span className="text-sm font-medium text-gray-500">
          {new Date(created_at).toLocaleTimeString("es-CL", {
            hour: "2-digit",
            minute: "2-digit",
          })}
        </span>
      </header>

      <div className="mb-4">
        <p className="font-semibold mb-2">Items:</p>
        <ul className="list-disc ml-5 text-gray-700">
          {items.map((item, idx) => (
            <li key={idx}>
              {item.emoji} {item.name} (x{item.qty})
            </li>
          ))}
        </ul>
      </div>

      <div className="mb-4">
        <span className="text-sm font-semibold text-gray-600">Estado: </span>
        <span className={`px-2 py-1 text-sm rounded ${statusBadge[status]}`}>
          {status}
        </span>
      </div>

      {/* BOTONES SEGÚN ESTADO */}
      <div className="flex gap-3">

        {status === "pending" && (
          <button
            onClick={() => updateStatus("preparing")}
            className="flex-1 bg-green-500 text-white py-2 rounded font-semibold hover:bg-green-600"
          >
            Aceptar pedido
          </button>
        )}

        {status === "preparing" && (
          <button
            onClick={() => updateStatus("ready")}
            className="flex-1 bg-yellow-500 text-white py-2 rounded font-semibold hover:bg-yellow-600"
          >
            Listo para servir
          </button>
        )}

        {status === "ready" && (
          <button
            onClick={() => updateStatus("served")}
            className="flex-1 bg-green-700 text-white py-2 rounded font-semibold hover:bg-green-800"
          >
            Marcar como servido
          </button>
        )}

        {status === "stock_insufficient" && (
          <button
            onClick={() => updateStatus("cancelled")}
            className="flex-1 bg-gray-300 text-gray-700 py-2 rounded font-semibold hover:bg-gray-400"
          >
            Cancelar
          </button>
        )}

      </div>
    </div>
  );
}