import crypto from 'crypto';

/**
 * Módulo para interactuar con la API de Flow.cl
 * Maneja la creación de órdenes de pago y verificación de firmas
 */

const FLOW_API_KEY = process.env.FLOW_API_KEY;
const FLOW_SECRET_KEY = process.env.FLOW_SECRET_KEY;
const FLOW_COMMERCE_ID = process.env.FLOW_COMMERCE_ID;
const FLOW_BASE_URL = process.env.FLOW_BASE_URL || 'https://www.flow.cl/api';

/**
 * Crea una orden de pago en Flow.cl
 * @param {number} pedidoId - ID del pedido en nuestra base de datos
 * @param {number} total - Monto total en CLP
 * @param {string} email - Email del cliente
 * @param {string} urlReturn - URL donde Flow redirige después del pago
 * @param {string} urlConfirmation - URL del webhook de confirmación
 * @returns {Promise<Object>} Respuesta de Flow con token, flowOrder y url
 */
export async function createOrder(pedidoId, total, email, urlReturn, urlConfirmation) {
  if (!FLOW_API_KEY || !FLOW_SECRET_KEY || !FLOW_COMMERCE_ID) {
    throw new Error('Faltan las credenciales de Flow.cl en las variables de entorno');
  }

  if (!total || total <= 0) {
    throw new Error('El monto debe ser mayor a 0');
  }

  // Parámetros para crear la orden en Flow
  const params = {
    apiKey: FLOW_API_KEY,
    commerceOrder: String(pedidoId), // Flow espera string
    subject: `Pago Pedido #${pedidoId}`,
    amount: total,
    email: email || 'cliente@ejemplo.com', // Email del cliente
    urlReturn: urlReturn,
    urlConfirmation: urlConfirmation,
    currency: 'CLP',
  };

  // Generar firma según documentación de Flow
  const signature = signParams(params, FLOW_SECRET_KEY);
  params.s = signature;

  try {
    const response = await fetch(`${FLOW_BASE_URL}/payment/create`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: new URLSearchParams(params),
    });

    if (!response.ok) {
      const errorText = await response.text();
      console.error('Error en Flow API:', errorText);
      throw new Error(`Error al crear la orden de pago en Flow: ${response.status}`);
    }

    const data = await response.json();

    // Flow devuelve code: 1 si es exitoso
    if (data.code !== 1) {
      throw new Error(`Flow rechazó la orden: ${data.message || 'Error desconocido'}`);
    }

    return {
      token: data.token,
      flowOrder: data.flowOrder,
      url: data.url,
    };
  } catch (error) {
    console.error('Error en createOrder:', error);
    throw error;
  }
}

/**
 * Verifica la firma de una petición de Flow.cl
 * @param {Object} params - Parámetros recibidos de Flow
 * @returns {boolean} true si la firma es válida
 */
export function verifySignature(params) {
  if (!FLOW_SECRET_KEY) {
    console.error('FLOW_SECRET_KEY no está configurado');
    return false;
  }

  // Extraer la firma recibida
  const { s: receivedSignature, ...restParams } = params;

  if (!receivedSignature) {
    return false;
  }

  // Generar la firma esperada
  const expectedSignature = signParams(restParams, FLOW_SECRET_KEY);

  // Comparar firmas de forma segura (timing-safe comparison)
  // timingSafeEqual requiere que ambos buffers tengan el mismo tamaño
  const receivedBuffer = Buffer.from(receivedSignature, 'hex');
  const expectedBuffer = Buffer.from(expectedSignature, 'hex');
  
  if (receivedBuffer.length !== expectedBuffer.length) {
    return false;
  }
  
  return crypto.timingSafeEqual(receivedBuffer, expectedBuffer);
}

/**
 * Genera la firma HMAC-SHA256 para los parámetros según documentación de Flow
 * @param {Object} params - Parámetros a firmar
 * @param {string} secret - Clave secreta de Flow
 * @returns {string} Firma en hexadecimal
 */
function signParams(params, secret) {
  // Ordenar las claves alfabéticamente
  const sortedKeys = Object.keys(params).sort();

  // Concatenar: key1value1key2value2...
  const toSign = sortedKeys.map((key) => `${key}${params[key]}`).join('');

  // Generar HMAC-SHA256
  const signature = crypto
    .createHmac('sha256', secret)
    .update(toSign)
    .digest('hex');

  return signature;
}

/**
 * Crea una orden de pago parcial en Flow.cl
 * Similar a createOrder pero diseñada para pagos parciales con propina
 * @param {number} pedidoId - ID del pedido en nuestra base de datos
 * @param {number} monto - Monto base a pagar (sin propina)
 * @param {number} propina - Monto de propina (opcional, default 0)
 * @param {string} email - Email del cliente
 * @param {string} urlReturn - URL donde Flow redirige después del pago
 * @param {string} urlConfirmation - URL del webhook de confirmación
 * @param {string} persona - Nombre de la persona que paga (opcional)
 * @returns {Promise<Object>} Respuesta de Flow con token, flowOrder y url
 */
export async function createPartialOrder(pedidoId, monto, propina = 0, email, urlReturn, urlConfirmation, persona = null) {
  if (!FLOW_API_KEY || !FLOW_SECRET_KEY || !FLOW_COMMERCE_ID) {
    throw new Error('Faltan las credenciales de Flow.cl en las variables de entorno');
  }

  if (!monto || monto <= 0) {
    throw new Error('El monto debe ser mayor a 0');
  }

  const total = monto + propina;

  // Parámetros para crear la orden en Flow
  const params = {
    apiKey: FLOW_API_KEY,
    commerceOrder: String(pedidoId), // Flow espera string
    subject: persona 
      ? `Pago Parcial Pedido #${pedidoId} - ${persona}`
      : `Pago Parcial Pedido #${pedidoId}`,
    amount: total,
    email: email || 'cliente@ejemplo.com',
    urlReturn: urlReturn,
    urlConfirmation: urlConfirmation,
    currency: 'CLP',
  };

  // Generar firma según documentación de Flow
  const signature = signParams(params, FLOW_SECRET_KEY);
  params.s = signature;

  try {
    const response = await fetch(`${FLOW_BASE_URL}/payment/create`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: new URLSearchParams(params),
    });

    if (!response.ok) {
      const errorText = await response.text();
      console.error('Error en Flow API:', errorText);
      throw new Error(`Error al crear la orden de pago parcial en Flow: ${response.status}`);
    }

    const data = await response.json();

    // Flow devuelve code: 1 si es exitoso
    if (data.code !== 1) {
      throw new Error(`Flow rechazó la orden: ${data.message || 'Error desconocido'}`);
    }

    return {
      token: data.token,
      flowOrder: data.flowOrder,
      url: data.url,
    };
  } catch (error) {
    console.error('Error en createPartialOrder:', error);
    throw error;
  }
}

/**
 * Crea una orden de pago de reserva en Flow.cl
 * Específica para reservas de mesas con pago anticipado
 * @param {string|number} reservaId - ID único de la reserva (puede ser mesa_id o un ID generado)
 * @param {number} montoReserva - Monto de la reserva en CLP
 * @param {string} nombreCliente - Nombre del cliente que hace la reserva
 * @param {string} email - Email del cliente
 * @param {string} urlReturn - URL donde Flow redirige después del pago
 * @param {string} urlConfirmation - URL del webhook de confirmación
 * @returns {Promise<Object>} Respuesta de Flow con token, flowOrder y url
 */
export async function createReservationOrder(reservaId, montoReserva, nombreCliente, email, urlReturn, urlConfirmation) {
  if (!FLOW_API_KEY || !FLOW_SECRET_KEY || !FLOW_COMMERCE_ID) {
    throw new Error('Faltan las credenciales de Flow.cl en las variables de entorno');
  }

  if (!montoReserva || montoReserva <= 0) {
    throw new Error('El monto de la reserva debe ser mayor a 0');
  }

  if (!nombreCliente) {
    throw new Error('El nombre del cliente es requerido');
  }

  // Parámetros para crear la orden en Flow
  const params = {
    apiKey: FLOW_API_KEY,
    commerceOrder: `RESERVA-${reservaId}`, // Prefijo para identificar que es una reserva
    subject: `Reserva Mesa - ${nombreCliente}`,
    amount: montoReserva,
    email: email || 'cliente@ejemplo.com',
    urlReturn: urlReturn,
    urlConfirmation: urlConfirmation,
    currency: 'CLP',
  };

  // Generar firma según documentación de Flow
  const signature = signParams(params, FLOW_SECRET_KEY);
  params.s = signature;

  try {
    const response = await fetch(`${FLOW_BASE_URL}/payment/create`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: new URLSearchParams(params),
    });

    if (!response.ok) {
      const errorText = await response.text();
      console.error('Error en Flow API:', errorText);
      throw new Error(`Error al crear la orden de reserva en Flow: ${response.status}`);
    }

    const data = await response.json();

    // Flow devuelve code: 1 si es exitoso
    if (data.code !== 1) {
      throw new Error(`Flow rechazó la orden: ${data.message || 'Error desconocido'}`);
    }

    return {
      token: data.token,
      flowOrder: data.flowOrder,
      url: data.url,
    };
  } catch (error) {
    console.error('Error en createReservationOrder:', error);
    throw error;
  }
}

