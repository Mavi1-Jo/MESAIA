// /app/mesero/page.tsx
"use client";

import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabaseClient";
import ProductList from "@/components/ProductList";
import Cart from "@/components/Cart";

export type Producto = {
  id: number;
  nombre: string;
  precio: number;
  emoji: string | null;
  descripcion: string | null;
  stock: number;
};

export type CartItem = Producto & { qty: number };

export default function MeseroPage() {
  const [productos, setProductos] = useState<Producto[]>([]);
  const [loading, setLoading] = useState(true);
  const [table, setTable] = useState("");
  const [cart, setCart] = useState<CartItem[]>([]);

  useEffect(() => {
    void loadProductos();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function loadProductos() {
    setLoading(true);

    const q = supabase
      .from("productos")
      .select("id, nombre, precio, emoji, descripcion, stock")
      .order("nombre", { ascending: true });

    const { data, error } = await q;

    if (error) console.error(error);
    else setProductos((data ?? []) as Producto[]);

    setLoading(false);
  }

  function addToCart(product: Producto) {
    setCart((prev) => {
      const idx = prev.findIndex((p) => p.id === product.id);
      if (idx >= 0) {
        const copy = [...prev];
        copy[idx] = { ...copy[idx], qty: copy[idx].qty + 1 };
        return copy;
      }
      return [...prev, { ...product, qty: 1 }];
    });
  }

  function removeFromCart(productId: Producto["id"]) {
    setCart((prev) => prev.filter((p) => p.id !== productId));
  }

  function updateQty(productId: Producto["id"], qty: number) {
    setCart((prev) => prev.map((p) => (p.id === productId ? { ...p, qty } : p)));
  }

  async function sendOrder() {
    if (!table.trim()) return alert("Selecciona número de mesa");
    if (cart.length === 0) return alert("Carrito vacío");

    const body = {
      table_number: table.trim(),
      items: cart.map((p) => ({
        id: p.id,
        name: p.nombre,
        qty: p.qty,
        emoji: p.emoji,
        price: p.precio,
      })),
    };

    const res = await fetch("/api/orders/create", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });

    const json: any = await res.json();

    if (res.ok) {
      alert("Pedido enviado a cocina ✅");
      setCart([]);
    } else {
      alert("Error enviando pedido: " + (json?.message || res.statusText));
      void loadProductos();
    }
  }

  return (
    <div className="min-h-screen p-6 bg-gray-50">
      <h1 className="text-2xl font-bold mb-4">Panel Mesero</h1>

      <div className="mb-4">
        <label className="block text-sm font-medium text-gray-700">Mesa</label>
        <input
          value={table}
          onChange={(e) => setTable(e.target.value)}
          placeholder="Ej: 12"
          className="mt-1 p-2 border rounded w-44"
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2">
          <h2 className="text-lg font-semibold mb-2">Productos</h2>
          {loading ? <p>Cargando...</p> : <ProductList products={productos} onAdd={addToCart} />}
        </div>

        <div>
          <h2 className="text-lg font-semibold mb-2">Carrito</h2>
          <Cart items={cart} onRemove={removeFromCart} onUpdateQty={updateQty} onSend={sendOrder} />
        </div>
      </div>
    </div>
  );
}
