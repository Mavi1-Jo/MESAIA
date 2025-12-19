// /components/ProductList.tsx
"use client";

import type { Producto } from "@/app/mesero/page";

type ProductListProps = {
  products: Producto[];
  onAdd: (product: Producto) => void;
};

export default function ProductList({ products, onAdd }: ProductListProps) {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
      {products.map((p) => (
        <div key={p.id} className="bg-white p-4 rounded shadow flex items-start justify-between">
          <div>
            <div className="text-xl">{p.emoji} {p.nombre}</div>
            <div className="text-sm text-gray-500">{p.descripcion}</div>
            <div className="text-sm text-gray-700 mt-2">Stock: {p.stock}</div>
            <div className="text-sm font-semibold mt-1">${Number(p.precio).toLocaleString()}</div>
          </div>
          <div>
            <button
              onClick={() => onAdd(p)}
              className="bg-blue-600 text-white px-3 py-2 rounded"
            >
              Agregar
            </button>
          </div>
        </div>
      ))}
    </div>
  );
}