// /components/Cart.tsx
"use client";

import type { CartItem } from "@/app/mesero/page";

type CartProps = {
  items: CartItem[];
  onRemove: (productId: number) => void;
  onUpdateQty: (productId: number, qty: number) => void;
  onSend: () => void;
};

export default function Cart({ items, onRemove, onUpdateQty, onSend }: CartProps) {
  const total = items.reduce((s, it) => s + it.precio * it.qty, 0);

  return (
    <div className="bg-white p-4 rounded shadow">
      {items.length === 0 && <p>Carrito vacío</p>}
      {items.map((it) => (
        <div key={it.id} className="flex items-center justify-between py-2 border-b">
          <div>
            <div className="font-semibold">{it.emoji} {it.nombre}</div>
            <div className="text-sm text-gray-500">${it.precio.toLocaleString()}</div>
          </div>
          <div className="flex items-center gap-2">
            <input type="number" min={1} value={it.qty} onChange={(e) => onUpdateQty(it.id, Number(e.target.value))} className="w-16 p-1 border rounded"/>
            <button onClick={() => onRemove(it.id)} className="text-red-600">Eliminar</button>
          </div>
        </div>
      ))}

      <div className="mt-4 font-semibold">Total: ${Number(total).toLocaleString()}</div>

      <button onClick={onSend} className="mt-4 w-full bg-green-600 text-white py-2 rounded">
        Enviar a cocina
      </button>
    </div>
  );
}