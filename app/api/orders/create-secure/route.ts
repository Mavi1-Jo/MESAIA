import { NextResponse } from "next/server";

export async function POST(req: Request) {
  try {
    const { table_id, items, payment_method, notes } = await req.json();

    const supabaseServiceHeaders = {
      apikey: process.env.SUPABASE_SERVICE_ROLE_KEY!,
      Authorization: `Bearer ${process.env.SUPABASE_SERVICE_ROLE_KEY!}`,
      "Content-Type": "application/json",
    };

    // Llamar RPC (función SQL)
    const rpcResp = await fetch(
      `${process.env.NEXT_PUBLIC_SUPABASE_URL}/rest/v1/rpc/process_order`,
      {
        method: "POST",
        headers: supabaseServiceHeaders,
        body: JSON.stringify({
          p_table_id: table_id,
          p_items: items,
          p_payment_method: payment_method,
          p_notes: notes,
        }),
      }
    );

    const data = await rpcResp.json();

    if (!rpcResp.ok) {
      console.error("Error RPC:", data);
      return NextResponse.json(
        { error: true, details: data },
        { status: 400 }
      );
    }

    return NextResponse.json({ success: true, order: data });
  } catch (err) {
    console.error("Error general:", err);
    return NextResponse.json({ error: true, details: err }, { status: 500 });
  }
}