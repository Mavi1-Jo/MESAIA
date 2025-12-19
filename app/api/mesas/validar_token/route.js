import { NextResponse } from "next/server";
import { validarToken } from "@/lib/mesas";
import { detectarMultiScan, registrarEvento, TIPOS_EVENTO, NIVELES_RIESGO } from "@/lib/antifraude";
import { supabaseServer } from "@/lib/supabaseServer";

/**
 * Endpoint para validar un token de mesa
 * POST /api/mesas/validar_token
 * 
 * Body: { token: string }
 * 
 * Retorna: { ok: boolean, valido: boolean, mesa: {...}, acceso_permitido: boolean }
 */
export async function POST(req) {
  try {
    const body = await req.json();
    const { token } = body;

    if (!token) {
      return NextResponse.json(
        { error: "Token requerido" },
        { status: 400 }
      );
    }

    // Obtener IP del cliente
    const ipAddress = 
      req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
      req.headers.get("x-real-ip") ||
      "unknown";

    // Obtener User-Agent
    const userAgent = req.headers.get("user-agent") || "unknown";

    // Validar token
    const validacion = await validarToken(token, ipAddress, userAgent);

    if (!validacion.ok || !validacion.valido) {
      // Registrar intento fallido
      try {
        await registrarEvento(
          null, // mesa_id desconocido
          TIPOS_EVENTO.MULTIPLES_INTENTOS_FALLIDOS,
          NIVELES_RIESGO.MEDIO,
          {
            token_intentado: token,
            ip: ipAddress,
            user_agent: userAgent,
            error: validacion.error,
          }
        );
      } catch (e) {
        console.error("Error registrando intento fallido:", e);
      }

      return NextResponse.json(
        {
          ok: false,
          valido: false,
          acceso_permitido: false,
          error: validacion.error || "Token inválido",
        },
        { status: 401 }
      );
    }

    const mesaId = validacion.mesa.id;

    // Detectar multi-scan (mismo token desde diferentes IPs)
    const multiScan = await detectarMultiScan(token, ipAddress);

    // Verificar si la mesa está bloqueada
    const supabase = supabaseServer;
    const { data: mesa } = await supabase
      .from("mesas")
      .select("id, bloqueada, is_active")
      .eq("id", mesaId)
      .single();

    if (mesa && (mesa.bloqueada || !mesa.is_active)) {
      return NextResponse.json(
        {
          ok: false,
          valido: true,
          acceso_permitido: false,
          error: "La mesa está bloqueada o inactiva",
          mesa: validacion.mesa,
        },
        { status: 403 }
      );
    }

    // Gatear eventos simultáneos: si hay múltiples IPs, marcar riesgo
    let accesoPermitido = true;
    if (multiScan.esMultiScan) {
      // Si hay más de 2 IPs simultáneas, denegar acceso
      if (multiScan.cantidadIPs >= 3) {
        accesoPermitido = false;
      } else {
        // Riesgo medio: permitir pero alertar
        accesoPermitido = true;
      }
    }

    // Contar conexiones activas a esta mesa (simplificado: eventos recientes)
    const fechaLimite = new Date();
    fechaLimite.setMinutes(fechaLimite.getMinutes() - 5);

    const { data: conexionesRecientes } = await supabase
      .from("eventos_riesgo")
      .select("id")
      .eq("mesa_id", mesaId)
      .eq("tipo", TIPOS_EVENTO.TOKEN_VALIDADO)
      .gte("created_at", fechaLimite.toISOString());

    const cantidadConexiones = conexionesRecientes?.length || 0;

    // Si hay muchas conexiones simultáneas, puede ser abuso
    if (cantidadConexiones > 10) {
      await registrarEvento(
        mesaId,
        TIPOS_EVENTO.MULTI_SCAN,
        NIVELES_RIESGO.ALTO,
        {
          cantidad_conexiones: cantidadConexiones,
          descripcion: "Demasiadas conexiones simultáneas detectadas",
        }
      );
    }

    return NextResponse.json(
      {
        ok: true,
        valido: true,
        acceso_permitido: accesoPermitido,
        mesa: validacion.mesa,
        token_id: validacion.token_id,
        alertas: {
          multi_scan: multiScan.esMultiScan,
          cantidad_ips: multiScan.cantidadIPs || 1,
          conexiones_activas: cantidadConexiones,
        },
      },
      { status: 200 }
    );
  } catch (error) {
    console.error("Error en POST /api/mesas/validar_token:", error);
    return NextResponse.json(
      { error: error.message || "Error interno del servidor" },
      { status: 500 }
    );
  }
}



