// /app/api/orders/create/route.ts
import { NextResponse } from "next/server";
import { supabaseServer } from "@/lib/supabaseServer";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { table_number, items } = body;

    if (!table_number || !items || !Array.isArray(items) || items.length === 0) {
      return NextResponse.json({ ok: false, message: "datos invalidos" }, { status: 400 });
    }

    // 1) Check stock for each item (optimistic safe update)
    for (const it of items) {
      const { data: prod } = await supabaseServer
        .from("productos")
        .select("id, stock")
        .eq("id", it.id)
        .single();

      if (!prod) {
        return NextResponse.json({ ok: false, message: `Producto ${it.name} no encontrado` }, { status: 404 });
      }
      if (prod.stock < it.qty) {
        return NextResponse.json({ ok: false, message: `Stock insuficiente: ${it.name}` }, { status: 409 });
      }
    }

    // 2) Decrement stock safely (using conditional update)
    for (const it of items) {
      // Obtener stock actual primero
      const { data: prodData } = await supabaseServer
        .from("productos")
        .select("stock")
        .eq("id", it.id)
        .single();
      
      if (!prodData || prodData.stock < it.qty) {
        return NextResponse.json({ ok: false, message: `Stock insuficiente para producto ${it.id}` }, { status: 409 });
      }
      
      const newStock = prodData.stock - it.qty;
      const { data, error, status } = await supabaseServer
        .from("productos")
        .update({ stock: newStock })
        .eq("id", it.id)
        .gt("stock", 0);

      // Note: If your Supabase client doesn't support raw SQL in update,
      // instead you can calculate new stock: newStock = prod.stock - it.qty and set it.
      if (error) {
        console.error("Error decrement stock", error);
        return NextResponse.json({ ok: false, message: "Error actualizando stock" }, { status: 500 });
      }
    }

    // 3) Insert the order record
    const total = items.reduce((s: number, it: any) => s + (it.price || it.precio || 0) * it.qty, 0);
    const { data: order, error } = await supabaseServer
      .from("orders")
      .insert([{
        table_number,
        items_json: items,
        total
      }])
      .select()
      .single();

    if (error) {
      console.error("Error insert order", error);
      return NextResponse.json({ ok: false, message: "Error creando pedido" }, { status: 500 });
    }

    // Return success
    return NextResponse.json({ ok: true, order_id: order.id });

  } catch (e: any) {
    console.error(e);
    return NextResponse.json({ ok: false, message: e.message || "error" }, { status: 500 });
  }
}