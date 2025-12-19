/**
 * Motor antifraude profesional
 * Detecta y previene abusos del sistema de mesas
 */

import { supabaseServer } from "@/lib/supabaseServer";

/**
 * Tipos de eventos de riesgo
 */
export const TIPOS_EVENTO = {
  MULTI_SCAN: "multi_scan",
  PEDIDO_SIN_AUTORIZACION: "pedido_sin_autorizacion",
  TIEMPO_EXCESIVO_SIN_PAGAR: "tiempo_excesivo_sin_pagar",
  PATRON_SOSPECHOSO: "patron_sospechoso",
  MULTIPLES_INTENTOS_FALLIDOS: "multiples_intentos_fallidos",
  MESA_BLOQUEADA: "mesa_bloqueada",
  TOKEN_VALIDADO: "token_validado",
};

/**
 * Niveles de riesgo
 */
export const NIVELES_RIESGO = {
  BAJO: "bajo",
  MEDIO: "medio",
  ALTO: "alto",
  CRITICO: "critico",
};

/**
 * Registra un evento de riesgo en la base de datos
 * @param {number|string} mesaId - ID de la mesa
 * @param {string} tipo - Tipo de evento (usar TIPOS_EVENTO)
 * @param {string} nivelRiesgo - Nivel de riesgo (usar NIVELES_RIESGO)
 * @param {Object} detalle - Objeto con detalles del evento (se serializa a JSON)
 * @returns {Promise<Object>} Evento registrado
 */
export async function registrarEvento(mesaId, tipo, nivelRiesgo, detalle = {}) {
  try {
    const supabase = supabaseServer;

    const { data: evento, error } = await supabase
      .from("eventos_riesgo")
      .insert({
        mesa_id: mesaId,
        tipo,
        nivel_riesgo: nivelRiesgo,
        detalle: JSON.stringify(detalle),
        created_at: new Date().toISOString(),
      })
      .select()
      .single();

    if (error) {
      console.error("Error registrando evento de riesgo:", error);
      throw error;
    }

    return evento;
  } catch (error) {
    console.error("Error en registrarEvento:", error);
    throw error;
  }
}

/**
 * Evalúa el nivel de riesgo de una mesa basado en eventos recientes
 * @param {number|string} mesaId - ID de la mesa
 * @param {number} horasAtras - Horas hacia atrás para evaluar (default: 24)
 * @returns {Promise<Object>} Evaluación de riesgo
 */
export async function evaluarRiesgo(mesaId, horasAtras = 24) {
  try {
    const supabase = supabaseServer;

    const fechaLimite = new Date();
    fechaLimite.setHours(fechaLimite.getHours() - horasAtras);

    // Obtener eventos recientes
    const { data: eventos, error } = await supabase
      .from("eventos_riesgo")
      .select("*")
      .eq("mesa_id", mesaId)
      .gte("created_at", fechaLimite.toISOString())
      .order("created_at", { ascending: false });

    if (error) {
      console.error("Error obteniendo eventos:", error);
      throw error;
    }

    // Calcular puntuación de riesgo
    let puntuacion = 0;
    const eventosPorTipo = {};

    eventos.forEach((evento) => {
      // Contar eventos por tipo
      if (!eventosPorTipo[evento.tipo]) {
        eventosPorTipo[evento.tipo] = 0;
      }
      eventosPorTipo[evento.tipo]++;

      // Asignar puntuación según tipo y nivel
      switch (evento.tipo) {
        case TIPOS_EVENTO.MULTI_SCAN:
          puntuacion += evento.nivel_riesgo === NIVELES_RIESGO.ALTO ? 10 : 5;
          break;
        case TIPOS_EVENTO.PEDIDO_SIN_AUTORIZACION:
          puntuacion += 15;
          break;
        case TIPOS_EVENTO.TIEMPO_EXCESIVO_SIN_PAGAR:
          puntuacion += 8;
          break;
        case TIPOS_EVENTO.PATRON_SOSPECHOSO:
          puntuacion += 12;
          break;
        case TIPOS_EVENTO.MULTIPLES_INTENTOS_FALLIDOS:
          puntuacion += 10;
          break;
        default:
          puntuacion += 2;
      }
    });

    // Determinar nivel de riesgo
    let nivelRiesgo = NIVELES_RIESGO.BAJO;
    if (puntuacion >= 50) {
      nivelRiesgo = NIVELES_RIESGO.CRITICO;
    } else if (puntuacion >= 30) {
      nivelRiesgo = NIVELES_RIESGO.ALTO;
    } else if (puntuacion >= 15) {
      nivelRiesgo = NIVELES_RIESGO.MEDIO;
    }

    // Detectar patrones específicos
    const patrones = {
      multiScan: eventosPorTipo[TIPOS_EVENTO.MULTI_SCAN] >= 3,
      pedidosSinPago: eventosPorTipo[TIPOS_EVENTO.PEDIDO_SIN_AUTORIZACION] >= 2,
      intentosFallidos: eventosPorTipo[TIPOS_EVENTO.MULTIPLES_INTENTOS_FALLIDOS] >= 5,
    };

    return {
      mesa_id: mesaId,
      puntuacion,
      nivel_riesgo: nivelRiesgo,
      eventos_totales: eventos.length,
      eventos_por_tipo: eventosPorTipo,
      patrones_detectados: patrones,
      recomendacion: obtenerRecomendacion(nivelRiesgo, patrones),
    };
  } catch (error) {
    console.error("Error en evaluarRiesgo:", error);
    throw error;
  }
}

/**
 * Obtiene recomendación basada en el nivel de riesgo
 */
function obtenerRecomendacion(nivelRiesgo, patrones) {
  if (nivelRiesgo === NIVELES_RIESGO.CRITICO || patrones.multiScan || patrones.pedidosSinPago) {
    return "BLOQUEAR_MESA";
  }
  if (nivelRiesgo === NIVELES_RIESGO.ALTO) {
    return "MONITOREAR_DE_CERCA";
  }
  if (nivelRiesgo === NIVELES_RIESGO.MEDIO) {
    return "ALERTAR_ADMIN";
  }
  return "NORMAL";
}

/**
 * Bloquea una mesa (marca como bloqueada en la base de datos)
 * @param {number|string} mesaId - ID de la mesa
 * @param {string} motivo - Motivo del bloqueo
 * @returns {Promise<Object>} Resultado del bloqueo
 */
export async function bloquearMesa(mesaId, motivo = "Riesgo alto detectado") {
  try {
    const supabase = supabaseServer;

    // Actualizar estado de la mesa
    // Nota: Requiere columna 'bloqueada' en tabla 'mesas'
    const { data: mesa, error: mesaError } = await supabase
      .from("mesas")
      .update({ is_active: false, bloqueada: true })
      .eq("id", mesaId)
      .select()
      .single();

    if (mesaError) {
      console.error("Error bloqueando mesa:", mesaError);
      throw mesaError;
    }

    // Registrar evento
    await registrarEvento(
      mesaId,
      TIPOS_EVENTO.MESA_BLOQUEADA,
      NIVELES_RIESGO.CRITICO,
      {
        motivo,
        bloqueada_at: new Date().toISOString(),
      }
    );

    return {
      ok: true,
      mesa,
      mensaje: "Mesa bloqueada correctamente",
    };
  } catch (error) {
    console.error("Error en bloquearMesa:", error);
    throw error;
  }
}

/**
 * Desbloquea una mesa
 * @param {number|string} mesaId - ID de la mesa
 * @param {string} motivo - Motivo del desbloqueo
 * @returns {Promise<Object>} Resultado del desbloqueo
 */
export async function desbloquearMesa(mesaId, motivo = "Desbloqueo manual") {
  try {
    const supabase = supabaseServer;

    // Actualizar estado de la mesa
    // Nota: Requiere columna 'bloqueada' en tabla 'mesas'
    const { data: mesa, error: mesaError } = await supabase
      .from("mesas")
      .update({ is_active: true, bloqueada: false })
      .eq("id", mesaId)
      .select()
      .single();

    if (mesaError) {
      console.error("Error desbloqueando mesa:", mesaError);
      throw mesaError;
    }

    // Registrar evento
    await registrarEvento(
      mesaId,
      "mesa_desbloqueada",
      NIVELES_RIESGO.BAJO,
      {
        motivo,
        desbloqueada_at: new Date().toISOString(),
      }
    );

    return {
      ok: true,
      mesa,
      mensaje: "Mesa desbloqueada correctamente",
    };
  } catch (error) {
    console.error("Error en desbloquearMesa:", error);
    throw error;
  }
}

/**
 * Detecta si hay múltiples scans del mismo token desde diferentes IPs
 * @param {string} token - Token a verificar
 * @param {string} ipAddress - IP actual
 * @param {number} minutosAtras - Minutos hacia atrás para verificar (default: 5)
 * @returns {Promise<Object>} Resultado de la detección
 */
export async function detectarMultiScan(token, ipAddress, minutosAtras = 5) {
  try {
    const supabase = supabaseServer;

    // Obtener token
    const { data: tokenData } = await supabase
      .from("mesa_tokens")
      .select("id, mesa_id")
      .eq("token", token)
      .eq("activo", true)
      .single();

    if (!tokenData) {
      return { esMultiScan: false };
    }

    const fechaLimite = new Date();
    fechaLimite.setMinutes(fechaLimite.getMinutes() - minutosAtras);

    // Buscar eventos de validación recientes del mismo token desde diferentes IPs
    const { data: eventos } = await supabase
      .from("eventos_riesgo")
      .select("*")
      .eq("tipo", TIPOS_EVENTO.TOKEN_VALIDADO)
      .gte("created_at", fechaLimite.toISOString())
      .order("created_at", { ascending: false });

    if (!eventos || eventos.length === 0) {
      return { esMultiScan: false };
    }

    // Extraer IPs únicas de los eventos
    const ipsUnicas = new Set();
    eventos.forEach((evento) => {
      try {
        const detalle = JSON.parse(evento.detalle || "{}");
        if (detalle.ip) {
          ipsUnicas.add(detalle.ip);
        }
      } catch (e) {
        // Ignorar errores de parsing
      }
    });

    // Si hay más de una IP, es multi-scan
    const esMultiScan = ipsUnicas.size > 1;

    if (esMultiScan) {
      // Registrar evento de riesgo
      await registrarEvento(
        tokenData.mesa_id,
        TIPOS_EVENTO.MULTI_SCAN,
        ipsUnicas.size >= 3 ? NIVELES_RIESGO.ALTO : NIVELES_RIESGO.MEDIO,
        {
          token,
          ips_detectadas: Array.from(ipsUnicas),
          ip_actual: ipAddress,
          cantidad_ips: ipsUnicas.size,
        }
      );
    }

    return {
      esMultiScan,
      cantidadIPs: ipsUnicas.size,
      ips: Array.from(ipsUnicas),
    };
  } catch (error) {
    console.error("Error en detectarMultiScan:", error);
    return { esMultiScan: false, error: error.message };
  }
}

/**
 * Detecta pedidos sin autorización (creados pero nunca pagados)
 * @param {number|string} mesaId - ID de la mesa
 * @param {number} horasMaximas - Horas máximas sin pagar (default: 2)
 * @returns {Promise<Object>} Resultado de la detección
 */
export async function detectarPedidosSinPago(mesaId, horasMaximas = 2) {
  try {
    const supabase = supabaseServer;

    const fechaLimite = new Date();
    fechaLimite.setHours(fechaLimite.getHours() - horasMaximas);

    // Buscar pedidos sin pagar
    const { data: pedidos, error } = await supabase
      .from("pedidos")
      .select("id, total_clp, created_at, status")
      .eq("mesa_id", mesaId)
      .in("status", ["draft", "pending", "sent_to_kitchen"])
      .lt("created_at", fechaLimite.toISOString());

    if (error) {
      console.error("Error obteniendo pedidos:", error);
      throw error;
    }

    if (pedidos && pedidos.length > 0) {
      // Registrar evento
      await registrarEvento(
        mesaId,
        TIPOS_EVENTO.PEDIDO_SIN_AUTORIZACION,
        pedidos.length >= 3 ? NIVELES_RIESGO.ALTO : NIVELES_RIESGO.MEDIO,
        {
          cantidad_pedidos: pedidos.length,
          total_sin_pagar: pedidos.reduce((sum, p) => sum + (p.total_clp || 0), 0),
          pedidos: pedidos.map((p) => ({
            id: p.id,
            total: p.total_clp,
            created_at: p.created_at,
          })),
        }
      );

      return {
        detectado: true,
        cantidad: pedidos.length,
        totalSinPagar: pedidos.reduce((sum, p) => sum + (p.total_clp || 0), 0),
        pedidos,
      };
    }

    return { detectado: false };
  } catch (error) {
    console.error("Error en detectarPedidosSinPago:", error);
    throw error;
  }
}

/**
 * Detecta patrón sospechoso: crear pedido y cerrar navegador
 * @param {number|string} mesaId - ID de la mesa
 * @returns {Promise<Object>} Resultado de la detección
 */
export async function detectarPatronSospechoso(mesaId) {
  try {
    const supabase = supabaseServer;

    const fechaLimite = new Date();
    fechaLimite.setHours(fechaLimite.getHours() - 24);

    // Buscar eventos de token validado seguidos de pedidos sin pago
    const { data: eventosToken } = await supabase
      .from("eventos_riesgo")
      .select("*")
      .eq("mesa_id", mesaId)
      .eq("tipo", TIPOS_EVENTO.TOKEN_VALIDADO)
      .gte("created_at", fechaLimite.toISOString())
      .order("created_at", { ascending: false })
      .limit(10);

    if (!eventosToken || eventosToken.length === 0) {
      return { detectado: false };
    }

    // Verificar si hay pedidos sin pagar después de cada validación
    let patronesSospechosos = 0;

    for (const evento of eventosToken) {
      const fechaEvento = new Date(evento.created_at);
      const fechaFin = new Date(fechaEvento);
      fechaFin.setHours(fechaFin.getHours() + 1); // 1 hora después

      const { data: pedidos } = await supabase
        .from("pedidos")
        .select("id")
        .eq("mesa_id", mesaId)
        .in("status", ["draft", "pending"])
        .gte("created_at", fechaEvento.toISOString())
        .lte("created_at", fechaFin.toISOString());

      if (pedidos && pedidos.length > 0) {
        patronesSospechosos++;
      }
    }

    if (patronesSospechosos >= 2) {
      await registrarEvento(
        mesaId,
        TIPOS_EVENTO.PATRON_SOSPECHOSO,
        NIVELES_RIESGO.ALTO,
        {
          cantidad_patrones: patronesSospechosos,
          descripcion: "Múltiples validaciones de token seguidas de pedidos sin pago",
        }
      );

      return {
        detectado: true,
        cantidad: patronesSospechosos,
      };
    }

    return { detectado: false };
  } catch (error) {
    console.error("Error en detectarPatronSospechoso:", error);
    throw error;
  }
}

