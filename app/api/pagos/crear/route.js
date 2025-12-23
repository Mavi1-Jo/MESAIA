import { NextResponse } from 'next/server';
import { supabaseServer } from '@/lib/supabaseServer';
import { createOrder } from '@/lib/flow';
import { createAlert } from '@/monitoring/alertManager';
import { detectPaymentFailures } from '@/monitoring/anomalyDetector';
import { validateRestaurantAccess, unauthorizedResponse } from '@/lib/validateRestaurantAccess';

/**
 * Endpoint para crear una orden de pago en Flow.cl
 * POST /api/pagos/crear
 * 
 * Body: { pedido_id: number }
 * 
 * Devuelve: { url: string } - URL de Flow donde el cliente debe pagar
 */
export async function POST(req) {
  try {
    const body = await req.json();
    const { pedido_id } = body;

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
      .select('id, total_clp, restaurant_id, mesa_id, status')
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
      return unauthorizedResponse("Se requiere autenticación y acceso al restaurante para crear pagos");
    }

    // 2. Validar que el pedido tiene un total válido
    const total = pedido.total_clp || 0;
    if (total <= 0) {
      return NextResponse.json(
        { error: 'El pedido no tiene un monto válido para pagar' },
        { status: 400 }
      );
    }

    // 3. Validar que el pedido no esté ya pagado
    if (pedido.status === 'pagado' || pedido.status === 'paid') {
      return NextResponse.json(
        { error: 'Este pedido ya fue pagado' },
        { status: 400 }
      );
    }

    // 4. Obtener URL base del servidor
    const servidorUrl = process.env.NEXT_PUBLIC_SERVIDOR_URL || 'http://localhost:3000';
    const urlReturn = `${servidorUrl}/pagos/retorno`;
    const urlConfirmation = `${servidorUrl}/api/pagos/confirmacion`;

    // 5. Crear orden en Flow
    let flowResponse;
    try {
      flowResponse = await createOrder(
        pedido.id,
        total,
        'cliente@ejemplo.com', // TODO: Obtener email del cliente si está disponible
        urlReturn,
        urlConfirmation
      );
    } catch (flowError) {
      console.error('Error creando orden en Flow:', flowError);
      
      // Detectar fallo de pago y crear alerta
      await detectPaymentFailures(pedido.restaurant_id?.toString(), undefined);
      
      await createAlert({
        type: 'payment_failure',
        severity: 'error',
        message: `Error al crear orden de pago en Flow para pedido ${pedido_id}`,
        detail: {
          pedido_id,
          restaurant_id: pedido.restaurant_id,
          error: flowError.message || 'Unknown error',
          total_clp: total,
        },
        restaurant_id: pedido.restaurant_id?.toString() || null,
      });
      
      return NextResponse.json(
        { 
          error: 'Error al crear la orden de pago en Flow',
          detalle: flowError.message 
        },
        { status: 500 }
      );
    }

    // 6. Guardar flow_order_id en la tabla pedidos
    const { error: updateError } = await supabase
      .from('pedidos')
      .update({ 
        flow_order_id: flowResponse.flowOrder,
        // Actualizar estado a 'pending_payment' si estaba en 'draft'
        status: pedido.status === 'draft' ? 'pending_payment' : pedido.status
      })
      .eq('id', pedido.id);

    if (updateError) {
      console.error('Error actualizando pedido con flow_order_id:', updateError);
      // No fallamos aquí, pero registramos el error
      // El pago puede continuar aunque no guardemos el flow_order_id
    }

    // 7. Devolver la URL de pago
    return NextResponse.json({
      url: flowResponse.url,
      flow_order_id: flowResponse.flowOrder,
      pedido_id: pedido.id,
    });
  } catch (error) {
    console.error('Error en POST /api/pagos/crear:', error);
    return NextResponse.json(
      { error: error.message || 'Error interno del servidor' },
      { status: 500 }
    );
  }
}

