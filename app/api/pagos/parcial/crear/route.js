import { NextResponse } from 'next/server';
import { supabaseServer } from '@/lib/supabaseServer';
import { createPartialOrder } from '@/lib/flow';
import { calcularPendiente, validarMontoParcial } from '@/lib/pagos';
import { validateRestaurantAccess, unauthorizedResponse } from '@/lib/validateRestaurantAccess';

/**
 * Endpoint para crear una orden de pago parcial en Flow.cl
 * POST /api/pagos/parcial/crear
 * 
 * Body: { 
 *   pedido_id: number,
 *   monto: number,
 *   propina?: number,
 *   persona?: string,
 *   tipo_monto?: 'exacto' | 'porcentaje',
 *   porcentaje?: number
 * }
 * 
 * Devuelve: { url: string, flow_order_id: string } - URL de Flow donde el cliente debe pagar
 */
export async function POST(req) {
  try {
    const body = await req.json();
    const { pedido_id, monto, propina = 0, persona = null, tipo_monto, porcentaje } = body;

    // Validar que se recibió el pedido_id
    if (!pedido_id) {
      return NextResponse.json(
        { error: 'Se requiere pedido_id' },
        { status: 400 }
      );
    }

    const supabase = supabaseServer;

    // 1. Obtener datos del pedido desde Supabase
    const { data: pedido, error: pedidoError } = await supabase
      .from('pedidos')
      .select('id, total_clp, total_original, total_pagado, saldos, restaurant_id, mesa_id, status')
      .eq('id', pedido_id)
      .single();

    if (pedidoError || !pedido) {
      console.error('Error obteniendo pedido:', pedidoError);
      return NextResponse.json(
        { error: 'Pedido no encontrado' },
        { status: 404 }
      );
    }

    // P0-004: Validar autenticación y pertenencia al restaurante del pedido
    const access = await validateRestaurantAccess(pedido.restaurant_id);
    if (!access) {
      return unauthorizedResponse("Se requiere autenticación y acceso al restaurante para crear pagos parciales");
    }

    // 2. Calcular el total original (usar total_original si existe, sino total_clp)
    const totalOriginal = pedido.total_original || pedido.total_clp || 0;
    const totalPagado = pedido.total_pagado || 0;

    // 3. Calcular propina total acumulada de pagos anteriores
    const saldosActuales = Array.isArray(pedido.saldos) ? pedido.saldos : [];
    const propinaTotalAnterior = saldosActuales.reduce((sum, pago) => sum + (pago.propina || 0), 0);

    // 4. Calcular monto a pagar según el tipo
    let montoAPagar = monto;
    
    if (tipo_monto === 'porcentaje' && porcentaje) {
      // Calcular monto basado en porcentaje del total original
      montoAPagar = Math.round((totalOriginal * porcentaje) / 100);
    }

    // 5. Calcular pendiente
    const pendiente = calcularPendiente(totalOriginal, totalPagado, propinaTotalAnterior);

    // 6. Validar el monto
    const validacion = validarMontoParcial(montoAPagar, pendiente);
    if (!validacion.valido) {
      return NextResponse.json(
        { error: validacion.error },
        { status: 400 }
      );
    }

    // 7. Validar que el pedido no esté completamente pagado
    if (pendiente <= 0) {
      return NextResponse.json(
        { error: 'Este pedido ya está completamente pagado' },
        { status: 400 }
      );
    }

    // 8. Obtener URL base del servidor
    const servidorUrl = process.env.NEXT_PUBLIC_SERVIDOR_URL || 'http://localhost:3000';
    const urlReturn = `${servidorUrl}/pagos/retorno`;
    const urlConfirmation = `${servidorUrl}/api/pagos/confirmacion`;

    // 9. Obtener email del cliente (por ahora usar un email por defecto)
    // TODO: Obtener email del cliente si está disponible en la sesión o mesa
    const email = 'cliente@ejemplo.com';

    // 10. Crear orden parcial en Flow
    let flowResponse;
    try {
      flowResponse = await createPartialOrder(
        pedido.id,
        montoAPagar,
        propina || 0,
        email,
        urlReturn,
        urlConfirmation,
        persona
      );
    } catch (flowError) {
      console.error('Error creando orden parcial en Flow:', flowError);
      return NextResponse.json(
        { 
          error: 'Error al crear la orden de pago parcial en Flow',
          detalle: flowError.message 
        },
        { status: 500 }
      );
    }

    // 11. Guardar el pago parcial en la tabla auxiliar para rastreo
    const { error: pagoParcialError } = await supabase
      .from('pagos_parciales')
      .insert({
        pedido_id: pedido.id,
        flow_order_id: flowResponse.flowOrder,
        monto: montoAPagar,
        propina: propina || 0,
        persona: persona,
        estado: 'pending',
      });

    if (pagoParcialError) {
      console.error('Error guardando pago parcial:', pagoParcialError);
      // No fallamos aquí, pero registramos el error
    }

    // 12. Actualizar flow_order_id en la tabla pedidos (último pago)
    // Nota: No actualizamos total_pagado ni saldos aquí porque el pago aún no está confirmado
    // Eso se hará en el webhook de confirmación
    const { error: updateError } = await supabase
      .from('pedidos')
      .update({ 
        flow_order_id: flowResponse.flowOrder,
        // Mantener el estado actual o actualizar a pending_payment si está en draft
        status: pedido.status === 'draft' ? 'pending_payment' : pedido.status
      })
      .eq('id', pedido.id);

    if (updateError) {
      console.error('Error actualizando pedido con flow_order_id:', updateError);
      // No fallamos aquí, pero registramos el error
    }

    // 12. Devolver la URL de pago
    return NextResponse.json({
      url: flowResponse.url,
      flow_order_id: flowResponse.flowOrder,
      pedido_id: pedido.id,
      monto: montoAPagar,
      propina: propina || 0,
      total: montoAPagar + (propina || 0),
    });
  } catch (error) {
    console.error('Error en POST /api/pagos/parcial/crear:', error);
    return NextResponse.json(
      { error: error.message || 'Error interno del servidor' },
      { status: 500 }
    );
  }
}

