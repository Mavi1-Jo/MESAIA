import { NextResponse } from "next/server";
import { refrescarToken } from "@/lib/mesas";
import { supabaseServer } from "@/lib/supabaseServer";

/**
 * Endpoint para refrescar el QR de una mesa
 * POST /api/mesas/refrescar_qr
 * 
 * Requiere autenticación: admin o mesero
 * Body: { mesaId: number|string }
 * 
 * Retorna: { ok: boolean, token: string, qr_url: string, mesa: {...} }
 */
export async function POST(req) {
  try {
    // TODO: Implementar autenticación real cuando esté disponible
    // Por ahora, validamos que haya un header de autorización básico
    const authHeader = req.headers.get("authorization");
    
    // En producción, aquí deberías validar el token JWT o sesión
    // Por ahora, permitimos si hay algún header (se puede mejorar)
    if (!authHeader) {
      return NextResponse.json(
        { error: "No autorizado. Se requiere autenticación de admin o mesero." },
        { status: 401 }
      );
    }

    const body = await req.json();
    const { mesaId } = body;

    if (!mesaId) {
      return NextResponse.json(
        { error: "mesaId requerido" },
        { status: 400 }
      );
    }

    // Validar que la mesa existe y obtener información del restaurante
    const supabase = supabaseServer;
    const { data: mesa, error: mesaError } = await supabase
      .from("mesas")
      .select("id, name, restaurant_id, restaurants(slug)")
      .eq("id", mesaId)
      .single();

    if (mesaError || !mesa) {
      return NextResponse.json(
        { error: "Mesa no encontrada" },
        { status: 404 }
      );
    }

    // TODO: Validar que el usuario autenticado tiene permisos sobre este restaurante
    // Por ahora, asumimos que si está autenticado, tiene permisos

    // Refrescar token
    const resultado = await refrescarToken(mesaId);

    if (!resultado.ok) {
      return NextResponse.json(
        { error: "Error al refrescar el token" },
        { status: 500 }
      );
    }

    // Generar URL del QR
    const baseUrl = process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";
    const qrUrl = `${baseUrl}/mesa/${mesa.restaurants?.slug || mesa.restaurant_id}?t=${resultado.token}`;

    return NextResponse.json(
      {
        ok: true,
        token: resultado.token,
        qr_url: qrUrl,
        qr_data: `https://api.qrserver.com/v1/create-qr-code/?size=300x300&data=${encodeURIComponent(qrUrl)}`,
        mesa: resultado.mesa,
        mensaje: "QR refrescado correctamente. El token anterior ha sido desactivado.",
      },
      { status: 200 }
    );
  } catch (error) {
    console.error("Error en POST /api/mesas/refrescar_qr:", error);
    return NextResponse.json(
      { error: error.message || "Error interno del servidor" },
      { status: 500 }
    );
  }
}



