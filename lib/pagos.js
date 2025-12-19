/**
 * Módulo para manejar lógica de pagos parciales y propinas
 * Funciones auxiliares para calcular montos, aplicar pagos y gestionar saldos
 */

/**
 * Calcula el monto pendiente de un pedido
 * @param {number} totalOriginal - Total original del pedido
 * @param {number} totalPagado - Total ya pagado
 * @param {number} propinaTotal - Propina total acumulada (opcional)
 * @returns {number} Monto pendiente
 */
export function calcularPendiente(totalOriginal, totalPagado, propinaTotal = 0) {
  const totalConPropina = totalOriginal + propinaTotal;
  const pendiente = totalConPropina - totalPagado;
  return Math.max(0, pendiente); // No puede ser negativo
}

/**
 * Calcula el porcentaje pagado de un pedido
 * @param {number} totalOriginal - Total original del pedido
 * @param {number} totalPagado - Total ya pagado
 * @param {number} propinaTotal - Propina total acumulada (opcional)
 * @returns {number} Porcentaje pagado (0-100)
 */
export function calcularPorcentajePagado(totalOriginal, totalPagado, propinaTotal = 0) {
  const totalConPropina = totalOriginal + propinaTotal;
  if (totalConPropina === 0) return 0;
  const porcentaje = (totalPagado / totalConPropina) * 100;
  return Math.min(100, Math.max(0, Math.round(porcentaje * 100) / 100)); // Redondear a 2 decimales
}

/**
 * Aplica un pago a un pedido y actualiza los saldos
 * @param {Object} pedido - Objeto del pedido con total_original, total_pagado, saldos
 * @param {number} monto - Monto del pago
 * @param {number} propina - Propina del pago (opcional)
 * @param {string} flowOrderId - ID de la orden en Flow
 * @param {string} persona - Nombre de la persona que paga (opcional)
 * @returns {Object} Objeto con los nuevos valores actualizados
 */
export function aplicarPago(pedido, monto, propina = 0, flowOrderId, persona = null) {
  const totalOriginal = pedido.total_original || pedido.total_clp || 0;
  const totalPagadoActual = pedido.total_pagado || 0;
  const saldosActuales = Array.isArray(pedido.saldos) ? pedido.saldos : [];

  // Calcular nuevos valores
  const nuevoTotalPagado = totalPagadoActual + monto + propina;
  const propinaTotal = saldosActuales.reduce((sum, pago) => sum + (pago.propina || 0), 0) + propina;

  // Crear registro del nuevo pago
  const nuevoPago = {
    persona: persona || 'Cliente',
    monto: monto,
    propina: propina,
    flow_id: flowOrderId,
    fecha: new Date().toISOString(),
  };

  // Agregar el nuevo pago a los saldos
  const nuevosSaldos = [...saldosActuales, nuevoPago];

  // Verificar si el pedido está completamente pagado
  const totalConPropina = totalOriginal + propinaTotal;
  const estaCompletamentePagado = nuevoTotalPagado >= totalConPropina;

  return {
    total_pagado: nuevoTotalPagado,
    saldos: nuevosSaldos,
    esta_completamente_pagado: estaCompletamentePagado,
    pendiente: calcularPendiente(totalOriginal, nuevoTotalPagado, propinaTotal),
    porcentaje_pagado: calcularPorcentajePagado(totalOriginal, nuevoTotalPagado, propinaTotal),
  };
}

/**
 * Calcula propina sugerida basada en un porcentaje
 * @param {number} monto - Monto base
 * @param {number} porcentaje - Porcentaje de propina (ej: 10, 12, 15)
 * @returns {number} Monto de propina calculado
 */
export function calcularPropina(monto, porcentaje) {
  return Math.round((monto * porcentaje) / 100);
}

/**
 * Valida que un monto de pago parcial sea válido
 * @param {number} monto - Monto a pagar
 * @param {number} pendiente - Monto pendiente del pedido
 * @returns {Object} { valido: boolean, error: string }
 */
export function validarMontoParcial(monto, pendiente) {
  if (!monto || monto <= 0) {
    return { valido: false, error: 'El monto debe ser mayor a 0' };
  }

  if (monto > pendiente) {
    return { valido: false, error: `El monto no puede ser mayor al pendiente ($${pendiente.toLocaleString('es-CL')})` };
  }

  return { valido: true, error: null };
}

/**
 * Registra un pago Flow en la tabla pagos
 * @param {Object} supabase - Cliente de Supabase
 * @param {Object} payload - Datos del pago Flow
 * @param {number} payload.pedido_id - ID del pedido
 * @param {number} payload.mesa_id - ID de la mesa
 * @param {number} payload.restaurant_id - ID del restaurante
 * @param {number} payload.monto - Monto del pago
 * @param {string} payload.flow_order_id - ID de la orden en Flow
 * @param {string} payload.voucher_data - Datos del voucher (JSON string)
 * @returns {Promise<Object>} Resultado de la inserción
 */
export async function registerFlowPayment(supabase, payload) {
  const { pedido_id, mesa_id, restaurant_id, monto, flow_order_id, voucher_data } = payload;

  const { data, error } = await supabase
    .from('pagos')
    .insert({
      pedido_id,
      mesa_id,
      restaurant_id,
      monto,
      metodo: 'flow',
      flow_order_id,
      voucher_data: voucher_data || null,
      fecha: new Date().toISOString(),
      created_at: new Date().toISOString(),
    })
    .select()
    .single();

  if (error) {
    console.error('Error registrando pago Flow:', error);
    throw error;
  }

  return data;
}

/**
 * Registra un pago POS físico en la tabla pagos
 * @param {Object} supabase - Cliente de Supabase
 * @param {Object} payload - Datos del pago POS
 * @param {number} payload.pedido_id - ID del pedido
 * @param {number} payload.mesa_id - ID de la mesa
 * @param {number} payload.restaurant_id - ID del restaurante
 * @param {number} payload.monto - Monto del pago
 * @param {string} payload.voucher_data - Datos del voucher (JSON string)
 * @returns {Promise<Object>} Resultado de la inserción
 */
export async function registerPosPayment(supabase, payload) {
  const { pedido_id, mesa_id, restaurant_id, monto, voucher_data } = payload;

  const { data, error } = await supabase
    .from('pagos')
    .insert({
      pedido_id,
      mesa_id,
      restaurant_id,
      monto,
      metodo: 'pos_fisico',
      voucher_data: voucher_data || null,
      fecha: new Date().toISOString(),
      created_at: new Date().toISOString(),
    })
    .select()
    .single();

  if (error) {
    console.error('Error registrando pago POS:', error);
    throw error;
  }

  return data;
}

/**
 * Obtiene los pagos del día para un restaurante
 * @param {Object} supabase - Cliente de Supabase
 * @param {number} restaurant_id - ID del restaurante
 * @param {string} fecha - Fecha en formato YYYY-MM-DD
 * @returns {Promise<Array>} Lista de pagos del día
 */
export async function obtenerPagosDelDia(supabase, restaurant_id, fecha) {
  const fechaInicio = `${fecha}T00:00:00.000Z`;
  const fechaFin = `${fecha}T23:59:59.999Z`;

  const { data, error } = await supabase
    .from('pagos')
    .select('*')
    .eq('restaurant_id', restaurant_id)
    .gte('fecha', fechaInicio)
    .lte('fecha', fechaFin)
    .order('fecha', { ascending: false });

  if (error) {
    console.error('Error obteniendo pagos del día:', error);
    throw error;
  }

  return data || [];
}

/**
 * Obtiene las diferencias entre ventas y pagos para una fecha
 * @param {Object} supabase - Cliente de Supabase
 * @param {number} restaurant_id - ID del restaurante
 * @param {string} fecha - Fecha en formato YYYY-MM-DD
 * @returns {Promise<Object>} Objeto con totales y diferencias
 */
export async function obtenerDiferencias(supabase, restaurant_id, fecha) {
  const fechaInicio = `${fecha}T00:00:00.000Z`;
  const fechaFin = `${fecha}T23:59:59.999Z`;

  // Obtener total de pedidos del día
  const { data: pedidos, error: pedidosError } = await supabase
    .from('pedidos')
    .select('total_clp, status')
    .eq('restaurant_id', restaurant_id)
    .gte('created_at', fechaInicio)
    .lte('created_at', fechaFin);

  if (pedidosError) {
    console.error('Error obteniendo pedidos:', pedidosError);
    throw pedidosError;
  }

  // Obtener total de pagos del día
  const { data: pagos, error: pagosError } = await supabase
    .from('pagos')
    .select('monto, metodo')
    .eq('restaurant_id', restaurant_id)
    .gte('fecha', fechaInicio)
    .lte('fecha', fechaFin);

  if (pagosError) {
    console.error('Error obteniendo pagos:', pagosError);
    throw pagosError;
  }

  // Calcular totales
  const totalPedidos = (pedidos || []).reduce((sum, p) => sum + (p.total_clp || 0), 0);
  const totalPagos = (pagos || []).reduce((sum, p) => sum + (p.monto || 0), 0);
  const totalFlow = (pagos || []).filter(p => p.metodo === 'flow').reduce((sum, p) => sum + (p.monto || 0), 0);
  const totalPos = (pagos || []).filter(p => p.metodo === 'pos_fisico').reduce((sum, p) => sum + (p.monto || 0), 0);

  // Contar pedidos cerrados
  const pedidosCerrados = (pedidos || []).filter(p => p.status === 'pagado' || p.status === 'cerrado').length;
  const totalMesas = new Set((pedidos || []).map(p => p.mesa_id)).size;

  return {
    total_pedidos: totalPedidos,
    total_pagos: totalPagos,
    total_flow: totalFlow,
    total_pos: totalPos,
    diferencia: totalPedidos - totalPagos,
    pedidos_cerrados: pedidosCerrados,
    total_mesas: totalMesas,
  };
}

