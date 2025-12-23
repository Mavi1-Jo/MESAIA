import { NextResponse } from 'next/server';
import { supabaseServer } from '@/lib/supabaseServer';
import { verifySignature } from '@/lib/flow';
import { aplicarPago, registerFlowPayment } from '@/lib/pagos';
import { sendRealtimeEvent, EVENT_TYPES } from '@/lib/realtime';

/**
 * Endpoint de confirmación de pago (webhook) desde Flow.cl
 * POST /api/pagos/confirmacion
 * 
 * Flow envía una petición POST a este endpoint cuando el pago cambia de estado.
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
      console.error('Firma inválida en webhook de Flow');
      return NextResponse.json(
        { error: 'Firma inválida' },
        { status: 401 }
      );
    }

    // 2. Extraer datos del webhook
    // Según documentación de Flow, el webhook incluye:
    // - token: token de la orden
    // - status: estado del pago (1=pendiente, 2=pagado, 3=rechazado, 4=anulado)
    // - flowOrder: ID de la orden en Flow
    const { token, status, flowOrder, commerceOrder } = body;

    if (!flowOrder && !commerceOrder) {
      console.error('Webhook sin flowOrder ni commerceOrder');
      return NextResponse.json(
        { error: 'Faltan datos de la orden' },
        { status: 400 }
      );
    }

    const supabase = supabaseServer;

    // 3. Buscar el pago parcial por flow_order_id para obtener monto y propina
    let pagoParcial = null;
    if (flowOrder) {
      const { data, error } = await supabase
        .from('pagos_parciales')
        .select('id, pedido_id, monto, propina, persona, estado')
        .eq('flow_order_id', flowOrder)
        .single();
      
      if (!error && data) {
        pagoParcial = data;
      }
    }

    // 4. Buscar el pedido por pedido_id del pago parcial o por commerceOrder
    let pedido;
    
    if (pagoParcial) {
      const { data, error } = await supabase
        .from('pedidos')
        .select('id, mesa_id, restaurant_id, total_clp, total_original, total_pagado, saldos, status, pagado')
        .eq('id', pagoParcial.pedido_id)
        .single();
      
      if (!error && data) {
        pedido = data;
      }
    }

    // Si no encontramos por pago parcial, intentar por flow_order_id directo en pedidos
    if (!pedido && flowOrder) {
      const { data, error } = await supabase
        .from('pedidos')
        .select('id, mesa_id, restaurant_id, total_clp, total_original, total_pagado, saldos, status, pagado')
        .eq('flow_order_id', flowOrder)
        .single();
      
      if (!error && data) {
        pedido = data;
      }
    }

    // Si no encontramos por flow_order_id, intentamos por commerceOrder (pedido_id)
    if (!pedido && commerceOrder) {
      const { data, error } = await supabase
        .from('pedidos')
        .select('id, mesa_id, restaurant_id, total_clp, total_original, total_pagado, saldos, status, pagado')
        .eq('id', commerceOrder)
        .single();
      
      if (!error && data) {
        pedido = data;
      }
    }

    if (!pedido) {
      console.error('Pedido no encontrado para flowOrder:', flowOrder, 'commerceOrder:', commerceOrder);
      // Respondemos 200 para que Flow no reintente
      return NextResponse.json({ ok: true, message: 'Pedido no encontrado' });
    }

    // 5. Procesar según el estado del pago
    // Flow status: 1=pendiente, 2=pagado, 3=rechazado, 4=anulado
    const statusNum = parseInt(status, 10);

    if (statusNum === 2) {
      // Pago exitoso
      let montoPago = 0;
      let propinaPago = 0;
      let personaPago = null;

      // Si tenemos el pago parcial, usar esos datos
      if (pagoParcial) {
        montoPago = pagoParcial.monto;
        propinaPago = pagoParcial.propina || 0;
        personaPago = pagoParcial.persona;
      } else {
        // Si no tenemos el pago parcial, intentar obtenerlo del total_clp
        // Esto es para compatibilidad con pagos completos del paso 5A
        montoPago = pedido.total_clp || 0;
      }

      // P0-005: Validar que el monto recibido del webhook coincida con el esperado
      // Flow puede enviar el monto en body.amount o body.amount_clp
      const montoRecibido = body.amount || body.amount_clp;
      if (montoRecibido !== undefined && montoRecibido !== null) {
        const montoEsperado = montoPago + propinaPago;
        // Permitir diferencia de hasta 1 CLP por redondeo
        if (Math.abs(montoRecibido - montoEsperado) > 1) {
          console.error(`P0-005: Monto del webhook no coincide. Esperado: ${montoEsperado}, Recibido: ${montoRecibido}`);
          return NextResponse.json(
            { 
              error: 'Monto del pago no coincide con el esperado',
              esperado: montoEsperado,
              recibido: montoRecibido
            },
            { status: 400 }
          );
        }
      }

      // Aplicar el pago usando la función de lib/pagos.js
      const resultadoPago = aplicarPago(
        pedido,
        montoPago,
        propinaPago,
        flowOrder,
        personaPago
      );

      // Actualizar el pedido con los nuevos valores
      const updateData = {
        total_pagado: resultadoPago.total_pagado,
        saldos: resultadoPago.saldos,
        updated_at: new Date().toISOString(),
      };

      // Si está completamente pagado, actualizar estado y pagado
      if (resultadoPago.esta_completamente_pagado) {
        updateData.pagado = true;
        updateData.status = 'pagado';
      }

      const { error: updateError } = await supabase
        .from('pedidos')
        .update(updateData)
        .eq('id', pedido.id);

      if (updateError) {
        console.error('Error actualizando pedido como pagado:', updateError);
        return NextResponse.json(
          { error: 'Error al actualizar el pedido' },
          { status: 500 }
        );
      }

      // Actualizar el estado del pago parcial a 'confirmed'
      if (pagoParcial) {
        await supabase
          .from('pagos_parciales')
          .update({
            estado: 'confirmed',
            confirmed_at: new Date().toISOString(),
          })
          .eq('id', pagoParcial.id);
      }

      // Registrar el pago en la tabla pagos (Fase 3 Paso 6)
      try {
        await registerFlowPayment(supabase, {
          pedido_id: pedido.id,
          mesa_id: pedido.mesa_id,
          restaurant_id: pedido.restaurant_id,
          monto: montoPago + propinaPago,
          flow_order_id: flowOrder,
          voucher_data: JSON.stringify({
            flow_order: flowOrder,
            token: token,
            status: status,
            monto: montoPago,
            propina: propinaPago,
          }),
        });
      } catch (pagoError) {
        console.error('Error registrando pago en tabla pagos (no crítico):', pagoError);
        // No fallamos el webhook si esto falla, pero lo registramos
      }

      // Enviar evento de notificación en tiempo real
      try {
        // Obtener información de la mesa para el evento
        let mesaInfo = null;
        if (pedido.mesa_id) {
          const { data } = await supabase
            .from('mesas')
            .select('id, name, restaurant_id')
            .eq('id', pedido.mesa_id)
            .single();
          mesaInfo = data;
        }

        await sendRealtimeEvent(supabase, EVENT_TYPES.PAGO_CONFIRMADO, {
          pedido_id: pedido.id,
          restaurant_id: pedido.restaurant_id || mesaInfo?.restaurant_id || null,
          mesa_id: pedido.mesa_id || null,
          mesa_nombre: mesaInfo?.name || null,
          monto_pagado: montoPago,
          propina: propinaPago,
          total_pagado: resultadoPago.total_pagado,
          pendiente: resultadoPago.pendiente,
          esta_completamente_pagado: resultadoPago.esta_completamente_pagado,
          flow_order: flowOrder,
          confirmed_at: new Date().toISOString()
        });
      } catch (realtimeError) {
        console.error("Error enviando evento Realtime (no crítico):", realtimeError);
      }

      console.log(`Pago parcial aplicado al pedido ${pedido.id}. Total pagado: ${resultadoPago.total_pagado}, Pendiente: ${resultadoPago.pendiente}`);
    } else if (statusNum === 3) {
      // Pago rechazado
      const { error: updateError } = await supabase
        .from('pedidos')
        .update({
          status: 'pago_rechazado',
          updated_at: new Date().toISOString(),
        })
        .eq('id', pedido.id);

      if (updateError) {
        console.error('Error actualizando pedido como rechazado:', updateError);
      }

      // Actualizar el estado del pago parcial a 'failed'
      if (pagoParcial) {
        await supabase
          .from('pagos_parciales')
          .update({
            estado: 'failed',
          })
          .eq('id', pagoParcial.id);
      }
    } else if (statusNum === 4) {
      // Pago anulado
      const { error: updateError } = await supabase
        .from('pedidos')
        .update({
          status: 'pago_anulado',
          updated_at: new Date().toISOString(),
        })
        .eq('id', pedido.id);

      if (updateError) {
        console.error('Error actualizando pedido como anulado:', updateError);
      }

      // Actualizar el estado del pago parcial a 'cancelled'
      if (pagoParcial) {
        await supabase
          .from('pagos_parciales')
          .update({
            estado: 'cancelled',
          })
          .eq('id', pagoParcial.id);
      }
    }
    // Si statusNum === 1 (pendiente), no hacemos nada, solo esperamos

    // 5. Responder 200 a Flow para confirmar que recibimos el webhook
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error('Error en POST /api/pagos/confirmacion:', error);
    // Aún así respondemos 200 para que Flow no reintente en caso de errores transitorios
    // Pero registramos el error para debugging
    return NextResponse.json(
      { ok: true, error: 'Error procesando webhook' },
      { status: 200 }
    );
  }
}

