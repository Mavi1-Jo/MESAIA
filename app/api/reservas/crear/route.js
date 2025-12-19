import { NextResponse } from 'next/server';
import { supabaseServer } from '@/lib/supabaseServer';
import { createReservationOrder } from '@/lib/flow';

/**
 * Endpoint para crear una reserva pagada
 * POST /api/reservas/crear
 * 
 * Body: {
 *   mesa_id: number,
 *   nombre_cliente: string,
 *   hora_llegada: string (ISO 8601),
 *   monto_reserva: number
 * }
 * 
 * Devuelve: { url: string, reserva_id: number } - URL de Flow donde el cliente debe pagar
 */
export async function POST(req) {
  try {
    const body = await req.json();
    const { mesa_id, nombre_cliente, hora_llegada, monto_reserva } = body;

    // Validar campos requeridos
    if (!mesa_id || !nombre_cliente || !hora_llegada || !monto_reserva) {
      return NextResponse.json(
        { error: 'Faltan campos requeridos: mesa_id, nombre_cliente, hora_llegada, monto_reserva' },
        { status: 400 }
      );
    }

    // Validar monto
    if (monto_reserva <= 0) {
      return NextResponse.json(
        { error: 'El monto de la reserva debe ser mayor a 0' },
        { status: 400 }
      );
    }

    // Validar formato de hora
    const horaDate = new Date(hora_llegada);
    if (isNaN(horaDate.getTime())) {
      return NextResponse.json(
        { error: 'Formato de hora_llegada inválido. Debe ser ISO 8601' },
        { status: 400 }
      );
    }

    const supabase = supabaseServer;

    // 1. Verificar que la mesa existe y está disponible
    const { data: mesa, error: mesaError } = await supabase
      .from('mesas')
      .select('id, restaurant_id, name, estado_reserva')
      .eq('id', mesa_id)
      .eq('is_active', true)
      .single();

    if (mesaError || !mesa) {
      console.error('Error obteniendo mesa:', mesaError);
      return NextResponse.json(
        { error: 'Mesa no encontrada o inactiva' },
        { status: 404 }
      );
    }

    // 2. Verificar que la mesa no esté ya reservada
    if (mesa.estado_reserva === 'separada' || mesa.estado_reserva === 'pagada') {
      return NextResponse.json(
        { error: 'Esta mesa ya tiene una reserva activa' },
        { status: 409 }
      );
    }

    // 3. Calcular hora de expiración (hora_llegada + 1 hora)
    const horaExpira = new Date(horaDate);
    horaExpira.setHours(horaExpira.getHours() + 1);

    // 4. Obtener URL base del servidor
    const servidorUrl = process.env.NEXT_PUBLIC_SERVIDOR_URL || process.env.NEXT_PUBLIC_BASE_URL || 'http://localhost:3000';
    const urlReturn = `${servidorUrl}/mesa/${mesa_id}`;
    const urlConfirmation = `${servidorUrl}/api/reservas/confirmar`;

    // 5. Crear orden en Flow
    let flowResponse;
    try {
      flowResponse = await createReservationOrder(
        mesa_id,
        monto_reserva,
        nombre_cliente,
        'cliente@ejemplo.com', // TODO: Obtener email del cliente si está disponible
        urlReturn,
        urlConfirmation
      );
    } catch (flowError) {
      console.error('Error creando orden en Flow:', flowError);
      return NextResponse.json(
        { 
          error: 'Error al crear la orden de pago en Flow',
          detalle: flowError.message 
        },
        { status: 500 }
      );
    }

    // 6. Guardar la reserva en la mesa
    const { error: updateError } = await supabase
      .from('mesas')
      .update({
        reserva_nombre: nombre_cliente,
        reserva_hora: hora_llegada,
        reserva_pago_flow_id: flowResponse.flowOrder,
        reserva_monto: monto_reserva,
        estado_reserva: 'separada',
        reserva_confirmada: false,
        reserva_expira: horaExpira.toISOString(),
      })
      .eq('id', mesa_id);

    if (updateError) {
      console.error('Error actualizando mesa con reserva:', updateError);
      return NextResponse.json(
        { error: 'Error al guardar la reserva en la base de datos' },
        { status: 500 }
      );
    }

    // 7. Devolver la URL de pago
    return NextResponse.json({
      url: flowResponse.url,
      flow_order_id: flowResponse.flowOrder,
      mesa_id: mesa_id,
      reserva_expira: horaExpira.toISOString(),
    });
  } catch (error) {
    console.error('Error en POST /api/reservas/crear:', error);
    return NextResponse.json(
      { error: error.message || 'Error interno del servidor' },
      { status: 500 }
    );
  }
}

