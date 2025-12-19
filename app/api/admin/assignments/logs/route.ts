/**
 * Endpoint para obtener el historial de logs de asignaciones
 * 
 * Retorna los logs de asignaciones con filtros opcionales por restaurante,
 * fecha y estado de aceptación. Protegido por middleware de admin.
 * 
 * GET /api/admin/assignments/logs
 * Query params:
 *   - restaurant_id?: string
 *   - limit?: number (default: 50)
 *   - offset?: number (default: 0)
 *   - accepted?: boolean
 */
import { NextResponse } from "next/server";
import { supabaseServer } from "@/lib/supabaseServer";
import type { NextRequest } from "next/server";

export async function GET(req: NextRequest) {
  try {
    const searchParams = req.nextUrl.searchParams;
    const restaurant_id = searchParams.get("restaurant_id");
    const limit = parseInt(searchParams.get("limit") || "50", 10);
    const offset = parseInt(searchParams.get("offset") || "0", 10);
    const acceptedParam = searchParams.get("accepted");

    let query = supabaseServer
      .from("table_assignments_log")
      .select("*")
      .order("created_at", { ascending: false })
      .range(offset, offset + limit - 1);

    // Filtros opcionales
    if (restaurant_id) {
      query = query.eq("restaurant_id", restaurant_id);
    }

    if (acceptedParam !== null) {
      const accepted = acceptedParam === "true";
      query = query.eq("accepted", accepted);
    }

    const { data, error, count } = await query;

    if (error) {
      console.error("Error obteniendo logs:", error);
      return NextResponse.json(
        { ok: false, message: error.message },
        { status: 500 }
      );
    }

    return NextResponse.json({
      ok: true,
      data: data || [],
      count: count || 0,
      limit,
      offset
    });

  } catch (err: any) {
    console.error("Error en /api/admin/assignments/logs:", err);
    return NextResponse.json(
      { ok: false, message: err.message || "Error interno del servidor" },
      { status: 500 }
    );
  }
}

