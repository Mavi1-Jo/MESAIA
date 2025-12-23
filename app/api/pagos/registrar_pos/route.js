import { NextResponse } from 'next/server';
import { supabaseServer } from '@/lib/supabaseServer';
import { registerPosPayment } from '@/lib/pagos';
import { sendRealtimeEvent, EVENT_TYPES } from '@/lib/realtime';
import { validateRestaurantAccess } from '@/lib/validateRestaurantAccess';

/**
 * Endpoint para registrar un pago POS físico
 * POST /api/pagos/registrar_pos
 * 
 * Solo puede ser usado por roles: mesero, admin, owner, manager
 * Los clientes nunca pueden llamar a este endpoint
 */
export async function POST(req) {
  try {
    // 1. Validar autenticación y rol
    const authHeader = req.headers.get('authorization');
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return NextResponse.json(
        { error: 'No autorizado. Se requiere token de autenticación.' },
        { status: 401 }
      );
    }

    const token = authHeader.replace('Bearer ', '');
    const supabase = supabaseServer;

    // Verificar el token y obtener el usuario
    const { data: { user }, error: authError } = await supabase.auth.getUser(token);

    if (authError || !user) {
      return NextResponse.json(
        { error: 'Token inválido o expirado' },
        { status: 401 }
      );
    }

    // Obtener el rol del usuario (buscamos en restaurant_users)
    // Nota: En producción, deberías tener una tabla de usuarios con roles
    // Por ahora, validamos que el usuario tenga algún rol válido
    const { data: userRole, error: roleError } = await supabase
      .from('restaurant_users')
      .select('role, restaurant_id')
      .eq('user_email', user.email)
      .limit(1)
      .maybeSingle();

    // Si no tiene rol en restaurant_users, verificar si es admin del sistema
    // Por ahora, permitimos si tiene cualquier rol o si es un usuario del sistema
    const rolesPermitidos = ['owner', 'manager', 'admin', 'mesero', 'staff'];
    const tieneRolValido = userRole && rolesPermitidos.includes(userRole.role?.toLowerCase());

    // Si no tiene rol válido, rechazar
    if (!tieneRolValido) {
      return NextResponse.json(
        { error: 'No tienes permisos para registrar pagos POS. Solo meseros y administradores pueden hacerlo.' },
        { status: 403 }
      );
    }

    // 2. Obtener datos del body
    const body = await req.json();
    const { mesaId, pedidoId, monto, voucherData } = body;

    // Validaciones básicas
    if (!mesaId || !pedidoId || !monto || monto <= 0) {
      return NextResponse.json(
        { error: 'Datos inválidos. Se requiere mesaId, pedidoId y monto mayor a 0.' },
        { status: 400 }
      );
    }

    // 3. Validar que el pedido existe y pertenece a la mesa
    const { data: pedido, error: pedidoError } = await supabase
      .from('pedidos')
      .select('id, mesa_id, restaurant_id, total_clp, status')
      .eq('id', pedidoId)
      .eq('mesa_id', mesaId)
      .single();

    if (pedidoError || !pedido) {
      return NextResponse.json(
        { error: 'Pedido no encontrado o no pertenece a esta mesa' },
        { status: 404 }
      );
    }

    // P1-002: Validar que el restaurante del pedido coincide con el del usuario
    // Hardear validación: siempre validar acceso al restaurante del pedido
    const access = await validateRestaurantAccess(pedido.restaurant_id);
    if (!access) {
      return NextResponse.json(
        { error: 'No tienes permisos para registrar pagos en este restaurante' },
        { status: 403 }
      );
    }

    // 5. Registrar el pago en la tabla pagos
    const pagoData = {
      pedido_id: pedidoId,
      mesa_id: mesaId,
      restaurant_id: pedido.restaurant_id,
      monto: monto,
      voucher_data: voucherData ? JSON.stringify(voucherData) : null,
    };

    const pagoRegistrado = await registerPosPayment(supabase, pagoData);

    // 6. Actualizar el pedido: marcar como pagado y cerrado
    const { error: updateError } = await supabase
      .from('pedidos')
      .update({
        status: 'cerrado',
        pagado: true,
        total_pagado: monto,
        updated_at: new Date().toISOString(),
      })
      .eq('id', pedidoId);

    if (updateError) {
      console.error('Error actualizando pedido:', updateError);
      return NextResponse.json(
        { error: 'Error al actualizar el estado del pedido' },
        { status: 500 }
      );
    }

    // 7. Actualizar el estado de la mesa a "pagado"
    const { error: mesaUpdateError } = await supabase
      .from('mesas')
      .update({
        // Si la mesa tiene un campo estado, actualizarlo
        // Por ahora, solo actualizamos updated_at
        updated_at: new Date().toISOString(),
      })
      .eq('id', mesaId);

    if (mesaUpdateError) {
      console.error('Error actualizando mesa:', mesaUpdateError);
      // No es crítico, continuamos
    }

    // 8. Enviar evento en tiempo real
    try {
      await sendRealtimeEvent(supabase, EVENT_TYPES.PAGO_CONFIRMADO, {
        pedido_id: pedidoId,
        restaurant_id: pedido.restaurant_id,
        mesa_id: mesaId,
        monto_pagado: monto,
        metodo: 'pos_fisico',
        pago_id: pagoRegistrado.id,
        confirmed_at: new Date().toISOString(),
      });
    } catch (realtimeError) {
      console.error('Error enviando evento Realtime (no crítico):', realtimeError);
    }

    // 9. Retornar éxito
    return NextResponse.json({
      ok: true,
      pago_id: pagoRegistrado.id,
      message: 'Pago POS registrado correctamente',
    });
  } catch (error) {
    console.error('Error en POST /api/pagos/registrar_pos:', error);
    return NextResponse.json(
      { error: 'Error interno del servidor' },
      { status: 500 }
    );
  }
}

