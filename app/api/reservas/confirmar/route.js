import { NextResponse } from 'next/server';
import { supabaseServer } from '@/lib/supabaseServer';
import { verifySignature } from '@/lib/flow';
import { sendRealtimeEvent, EVENT_TYPES } from '@/lib/realtime';

/**
 * Endpoint de confirmación de pago de reserva (webhook) desde Flow.cl
 * POST /api/reservas/confirmar
 * 
 * Flow envía una petición POST a este endpoint cuando el pago de reserva cambia de estado.
 * 
 * IMPORTANTE: Este endpoint debe ser accesible públicamente para que Flow pueda llamarlo.
 * La seguridad se garantiza mediante la verificación de la firma.
 */
export async function POST(req) {
  try {
    // Flow envía los datos como form-urlencoded o JSON
    // Intentamos leer como JSON primero
    let body;
    const contentType = req.headers.get('content-type');
    
    if (contentType?.includes('application/json')) {
      body = await req.json();
    } else {
      // Si es form-urlencoded, lo parseamos manualmente
      const formData = await req.formData();
      body = Object.fromEntries(formData);
    }

    // 1. Validar la firma de Flow
    if (!verifySignature(body)) {
      console.error('Firma inválida en webhook de Flow para reserva');
      return NextResponse.json(
        { error: 'Firma inválida' },
        { status: 401 }
      );
    }

    // 2. Extraer datos del webhook
    // Flow envía: token, status, flowOrder, commerceOrder
    const { token, status, flowOrder, commerceOrder } = body;

    if (!flowOrder) {
      console.error('Webhook sin flowOrder');
      return NextResponse.json(
        { error: 'Faltan datos de la orden' },
        { status: 400 }
      );
    }

    const supabase = supabaseServer;

    // 3. Buscar la mesa por reserva_pago_flow_id
    const { data: mesa, error: mesaError } = await supabase
      .from('mesas')
      .select('id, restaurant_id, name, reserva_nombre, reserva_hora, reserva_monto, estado_reserva, reserva_confirmada')
      .eq('reserva_pago_flow_id', flowOrder)
      .single();

    if (mesaError || !mesa) {
      console.error('Mesa no encontrada para flowOrder:', flowOrder, mesaError);
      // Respondemos 200 para que Flow no reintente
      return NextResponse.json({ ok: true, message: 'Mesa no encontrada' });
    }

    // 4. Procesar según el estado del pago
    // Flow status: 1=pendiente, 2=pagado, 3=rechazado, 4=anulado
    const statusNum = parseInt(status, 10);

    if (statusNum === 2) {
      // Pago exitoso - Confirmar la reserva
      const { error: updateError } = await supabase
        .from('mesas')
        .update({
          reserva_confirmada: true,
          estado_reserva: 'pagada',
        })
        .eq('id', mesa.id);

      if (updateError) {
        console.error('Error actualizando mesa como reserva confirmada:', updateError);
        return NextResponse.json(
          { error: 'Error al actualizar la reserva' },
          { status: 500 }
        );
      }

      // 5. Enviar evento de notificación en tiempo real
      try {
        await sendRealtimeEvent(supabase, EVENT_TYPES.RESERVA_CONFIRMADA, {
          mesa_id: mesa.id,
          restaurant_id: mesa.restaurant_id,
          mesa_nombre: mesa.name,
          cliente_nombre: mesa.reserva_nombre,
          reserva_hora: mesa.reserva_hora,
          reserva_monto: mesa.reserva_monto,
          confirmed_at: new Date().toISOString()
        });
      } catch (notifError) {
        console.error('Error enviando notificación Realtime (no crítico):', notifError);
        // No fallamos si la notificación falla, el pago ya está confirmado
      }

      console.log(`Reserva confirmada exitosamente para mesa ${mesa.id}`);
    } else if (statusNum === 3) {
      // Pago rechazado - Liberar la reserva
      const { error: updateError } = await supabase
        .from('mesas')
        .update({
          estado_reserva: null,
          reserva_confirmada: false,
          reserva_nombre: null,
          reserva_hora: null,
          reserva_pago_flow_id: null,
          reserva_monto: null,
          reserva_expira: null,
        })
        .eq('id', mesa.id);

      if (updateError) {
        console.error('Error liberando reserva rechazada:', updateError);
      }
    } else if (statusNum === 4) {
      // Pago anulado - Liberar la reserva
      const { error: updateError } = await supabase
        .from('mesas')
        .update({
          estado_reserva: null,
          reserva_confirmada: false,
          reserva_nombre: null,
          reserva_hora: null,
          reserva_pago_flow_id: null,
          reserva_monto: null,
          reserva_expira: null,
        })
        .eq('id', mesa.id);

      if (updateError) {
        console.error('Error liberando reserva anulada:', updateError);
      }
    }
    // Si statusNum === 1 (pendiente), no hacemos nada, solo esperamos

    // 6. Responder 200 a Flow para confirmar que recibimos el webhook
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error('Error en POST /api/reservas/confirmar:', error);
    // Aún así respondemos 200 para que Flow no reintente en caso de errores transitorios
    // Pero registramos el error para debugging
    return NextResponse.json(
      { ok: true, error: 'Error procesando webhook' },
      { status: 200 }
    );
  }
}

