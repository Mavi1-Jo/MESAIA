/**
 * Módulo de conciliación diaria de pagos
 * Genera reportes de conciliación comparando ventas (pedidos) con pagos registrados
 */

/**
 * Genera una conciliación diaria para un restaurante
 * @param {Object} supabase - Cliente de Supabase
 * @param {number} restaurant_id - ID del restaurante
 * @param {string} fecha - Fecha en formato YYYY-MM-DD (opcional, por defecto hoy)
 * @returns {Promise<Object>} Objeto con la conciliación generada
 */
export async function generarConciliacion(supabase, restaurant_id, fecha = null) {
  try {
    // Si no se proporciona fecha, usar hoy
    const fechaConciliacion = fecha || new Date().toISOString().split('T')[0];

    // Obtener diferencias (totales de pedidos vs pagos)
    // Calculamos directamente aquí para evitar dependencias circulares
    const fechaInicio = `${fechaConciliacion}T00:00:00.000Z`;
    const fechaFin = `${fechaConciliacion}T23:59:59.999Z`;

    // Obtener total de pedidos del día
    const { data: pedidos, error: pedidosError } = await supabase
      .from('pedidos')
      .select('total_clp, status, mesa_id')
      .eq('restaurant_id', restaurant_id)
      .gte('created_at', fechaInicio)
      .lte('created_at', fechaFin);

    if (pedidosError) {
      console.error('Error obteniendo pedidos para conciliación:', pedidosError);
      throw pedidosError;
    }

    // Obtener total de pagos del día
    const { data: pagosDelDia, error: pagosError } = await supabase
      .from('pagos')
      .select('monto, metodo, mesa_id')
      .eq('restaurant_id', restaurant_id)
      .gte('fecha', fechaInicio)
      .lte('fecha', fechaFin);

    if (pagosError) {
      console.error('Error obteniendo pagos para conciliación:', pagosError);
      throw pagosError;
    }

    // Calcular totales
    const totalPedidos = (pedidos || []).reduce((sum, p) => sum + (p.total_clp || 0), 0);
    const totalPagos = (pagosDelDia || []).reduce((sum, p) => sum + (p.monto || 0), 0);
    const totalFlow = (pagosDelDia || []).filter(p => p.metodo === 'flow').reduce((sum, p) => sum + (p.monto || 0), 0);
    const totalPos = (pagosDelDia || []).filter(p => p.metodo === 'pos_fisico').reduce((sum, p) => sum + (p.monto || 0), 0);
    const pedidosCerrados = (pedidos || []).filter(p => p.status === 'pagado' || p.status === 'cerrado').length;
    const mesasUnicas = new Set((pedidos || []).map(p => p.mesa_id));

    const diferencias = {
      total_pedidos: totalPedidos,
      total_pagos: totalPagos,
      total_flow: totalFlow,
      total_pos: totalPos,
      diferencia: totalPedidos - totalPagos,
      pedidos_cerrados: pedidosCerrados,
      total_mesas: mesasUnicas.size,
    };

    // Contar mesas únicas (ya calculado arriba)

    // Identificar pagos sin mesa asociada (riesgo)
    const pagosSinMesa = (pagosDelDia || []).filter(p => !p.mesa_id);

    // Preparar datos de conciliación
    const conciliacionData = {
      restaurant_id,
      fecha: fechaConciliacion,
      total_flow: diferencias.total_flow,
      total_pos: diferencias.total_pos,
      total_pedidos: diferencias.total_pedidos,
      total_pagos: diferencias.total_pagos,
      total_mesas: mesasUnicas.size,
      diferencia: diferencias.diferencia,
      pedidos_cerrados: diferencias.pedidos_cerrados,
      pagos_sin_mesa: pagosSinMesa.length,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };

    // Guardar o actualizar en la tabla conciliacion_diaria
    const { data: conciliacionExistente, error: checkError } = await supabase
      .from('conciliacion_diaria')
      .select('id')
      .eq('restaurant_id', restaurant_id)
      .eq('fecha', fechaConciliacion)
      .maybeSingle();

    let resultado;

    if (conciliacionExistente) {
      // Actualizar conciliación existente
      const { data, error } = await supabase
        .from('conciliacion_diaria')
        .update(conciliacionData)
        .eq('id', conciliacionExistente.id)
        .select()
        .single();

      if (error) {
        console.error('Error actualizando conciliación:', error);
        throw error;
      }

      resultado = data;
    } else {
      // Crear nueva conciliación
      const { data, error } = await supabase
        .from('conciliacion_diaria')
        .insert(conciliacionData)
        .select()
        .single();

      if (error) {
        console.error('Error creando conciliación:', error);
        throw error;
      }

      resultado = data;
    }

    // Retornar conciliación con detalles adicionales
    return {
      ...resultado,
      pagos_sin_mesa_detalle: pagosSinMesa,
      total_pedidos_count: (pedidos || []).length,
      alertas: generarAlertas(conciliacionData, pagosSinMesa),
    };
  } catch (error) {
    console.error('Error generando conciliación:', error);
    throw error;
  }
}

/**
 * Genera alertas basadas en la conciliación
 * @param {Object} conciliacionData - Datos de la conciliación
 * @param {Array} pagosSinMesa - Lista de pagos sin mesa asociada
 * @returns {Array} Array de alertas
 */
function generarAlertas(conciliacionData, pagosSinMesa) {
  const alertas = [];

  // Alerta si hay diferencia significativa
  if (Math.abs(conciliacionData.diferencia) > 1000) {
    alertas.push({
      tipo: 'diferencia',
      severidad: conciliacionData.diferencia > 0 ? 'alta' : 'media',
      mensaje: `Hay una diferencia de $${Math.abs(conciliacionData.diferencia).toLocaleString('es-CL')} entre ventas y pagos registrados.`,
      diferencia: conciliacionData.diferencia,
    });
  }

  // Alerta si hay pagos sin mesa asociada
  if (pagosSinMesa.length > 0) {
    alertas.push({
      tipo: 'pagos_sin_mesa',
      severidad: 'alta',
      mensaje: `Hay ${pagosSinMesa.length} pago(s) sin mesa asociada. Esto puede indicar un problema de registro.`,
      cantidad: pagosSinMesa.length,
    });
  }

  // Alerta si hay más pedidos que pagos
  if (conciliacionData.total_pedidos > conciliacionData.total_pagos) {
    const pedidosSinPago = conciliacionData.total_pedidos - conciliacionData.total_pagos;
    if (pedidosSinPago > 0) {
      alertas.push({
        tipo: 'pedidos_sin_pago',
        severidad: 'media',
        mensaje: `Hay ${pedidosSinPago} pedido(s) que no tienen pago registrado.`,
        cantidad: pedidosSinPago,
      });
    }
  }

  return alertas;
}

/**
 * Obtiene la conciliación del día (si existe)
 * @param {Object} supabase - Cliente de Supabase
 * @param {number} restaurant_id - ID del restaurante
 * @param {string} fecha - Fecha en formato YYYY-MM-DD (opcional, por defecto hoy)
 * @returns {Promise<Object|null>} Conciliación del día o null si no existe
 */
export async function obtenerConciliacionDelDia(supabase, restaurant_id, fecha = null) {
  const fechaConciliacion = fecha || new Date().toISOString().split('T')[0];

  const { data, error } = await supabase
    .from('conciliacion_diaria')
    .select('*')
    .eq('restaurant_id', restaurant_id)
    .eq('fecha', fechaConciliacion)
    .maybeSingle();

  if (error) {
    console.error('Error obteniendo conciliación:', error);
    throw error;
  }

  return data;
}

