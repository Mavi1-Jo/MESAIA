import { supabaseClient as supabase } from './supabaseClient';

/**
 * Canal de Realtime para notificaciones internas del restaurante
 * Nombre del canal: "mesa_ia_realtime"
 */
export const REALTIME_CHANNEL = 'mesa_ia_realtime';

/**
 * Conecta al canal de Realtime de MESA IA
 * @returns {RealtimeChannel} Canal de Supabase Realtime
 */
export function connectRealtime() {
  const channel = supabase.channel(REALTIME_CHANNEL, {
    config: {
      broadcast: { self: true },
      presence: { key: '' }
    }
  });

  return channel;
}

/**
 * Suscribe a un canal de Realtime con handlers personalizados
 * @param {string} channelName - Nombre del canal
 * @param {Object} handlers - Objetos con funciones onBroadcast, onPresence, etc.
 * @returns {RealtimeChannel} Canal suscrito
 */
export function subscribeToChannel(channelName, handlers = {}) {
  const channel = supabase.channel(channelName, {
    config: {
      broadcast: { self: true },
      presence: { key: '' }
    }
  });

  // Handler para mensajes broadcast
  if (handlers.onBroadcast) {
    channel.on('broadcast', { event: '*' }, (payload) => {
      handlers.onBroadcast(payload);
    });
  }

  // Handler para cambios de presencia
  if (handlers.onPresence) {
    channel.on('presence', { event: '*' }, (payload) => {
      handlers.onPresence(payload);
    });
  }

  // Handler para cambios en base de datos (opcional)
  if (handlers.onPostgresChanges) {
    const { event, schema, table, filter } = handlers.onPostgresChanges;
    channel.on('postgres_changes', {
      event: event || '*',
      schema: schema || 'public',
      table: table,
      filter: filter || undefined
    }, (payload) => {
      handlers.onPostgresChanges.handler(payload);
    });
  }

  // Suscribir al canal
  channel.subscribe((status) => {
    if (status === 'SUBSCRIBED') {
      console.log(`✅ Suscrito al canal: ${channelName}`);
    } else if (status === 'CHANNEL_ERROR') {
      console.error(`❌ Error suscribiéndose al canal: ${channelName}`);
    }
  });

  return channel;
}

/**
 * Enviar evento broadcast al canal de Realtime
 * Esta función se usa desde el backend (API routes)
 * @param {Object} supabaseClient - Cliente de Supabase (del servidor)
 * @param {string} type - Tipo de evento (ej: 'pedido_nuevo', 'pago_confirmado')
 * @param {Object} payload - Datos del evento
 * @returns {Promise<boolean>} true si se envió correctamente
 */
export async function sendRealtimeEvent(supabaseClient, type, payload) {
  try {
    const channel = supabaseClient.channel(REALTIME_CHANNEL);
    
    // Suscribirse temporalmente al canal para poder enviar
    await channel.subscribe();
    
    // Enviar el evento broadcast
    const result = await channel.send({
      type: 'broadcast',
      event: type,
      payload: payload
    });

    // Desuscribirse después de enviar
    await channel.unsubscribe();

    return result === 'ok';
  } catch (error) {
    console.error('Error enviando evento Realtime:', error);
    return false;
  }
}

/**
 * Tipos de eventos disponibles en el sistema
 */
export const EVENT_TYPES = {
  PEDIDO_NUEVO: 'pedido_nuevo',
  PEDIDO_LISTO: 'pedido_listo',
  PAGO_CONFIRMADO: 'pago_confirmado',
  RESERVA_CONFIRMADA: 'reserva_confirmada',
  MESA_LIBRE_AUTO: 'mesa_libre_auto'
};

