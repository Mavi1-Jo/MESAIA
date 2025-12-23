// /app/mesero/page.tsx
"use client";

import { useEffect, useState } from "react";
import { supabaseClient } from "@/lib/supabaseClient";
import ProductList from "@/components/ProductList";
import Cart from "@/components/Cart";

export default function MeseroPage() {
  const [productos, setProductos] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [table, setTable] = useState<string>("");
  const [cart, setCart] = useState<any[]>([]);

  useEffect(() => {
    loadProductos();
  }, []);

  async function loadProductos() {
    const { data, error } = await supabaseClient
      .from("productos")
      .select("id, nombre, precio, emoji, descripcion, stock")
      .eq("activo", true)
      .order("nombre", { ascending: true });

    if (error) console.error(error);
    else setProductos(data || []);
    setLoading(false);
  }

  function addToCart(product: any) {
    setCart(prev => {
      const idx = prev.findIndex((p: any) => p.id === product.id);
      if (idx >= 0) {
        const copy = [...prev];
        copy[idx].qty += 1;
        return copy;
      } else return [...prev, { ...product, qty: 1 }];
    });
  }

  function removeFromCart(productId: string) {
    setCart(prev => prev.filter(p => p.id !== productId));
  }

  function updateQty(productId: string, qty: number) {
    setCart(prev => prev.map(p => p.id === productId ? { ...p, qty } : p));
  }

  async function sendOrder() {
    if (!table) return alert("Selecciona número de mesa");
    if (cart.length === 0) return alert("Carrito vacío");

    const body = {
      table_number: table,
      items: cart.map(p => ({ id: p.id, name: p.nombre, qty: p.qty, emoji: p.emoji, price: p.precio })),
    };

    const res = await fetch("/api/orders/create", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body)
    });

    const json = await res.json();
    if (res.ok) {
      alert("Pedido enviado a cocina ✅");
      setCart([]);
    } else {
      alert("Error enviando pedido: " + (json?.message || res.statusText));
      // si hubo problemas de stock, podríamos refrescar productos
      loadProductos();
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
          {loading ? <p>Cargando...</p> : (
            <ProductList products={productos} onAdd={addToCart} />
          )}
        </div>

        <div>
          <h2 className="text-lg font-semibold mb-2">Carrito</h2>
          <Cart
            items={cart}
            onRemove={removeFromCart}
            onUpdateQty={updateQty}
            onSend={sendOrder}
          />
        </div>
      </div>
    </div>
  );
}