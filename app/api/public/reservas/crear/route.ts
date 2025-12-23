import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { validateWithZod, createReservaSchema } from '@/lib/validators';
import { checkRateLimit, getClientIP, secureLog } from '@/lib/security';

/**
 * Endpoint público para crear una reserva
 * POST /api/public/reservas/crear
 * 
 * Body: {
 *   mesa_id: number,
 *   nombre_cliente: string,
 *   hora_llegada: string (ISO 8601),
 *   monto_reserva?: number (opcional, para reservas pagadas)
 * }
 * 
 * Retorna:
 * - 200: Reserva creada exitosamente
 * - 400: Datos inválidos
 * - 404: Mesa no encontrada
 * - 409: Mesa ya tiene reserva activa
 * - 429: Rate limit excedido
 * - 500: Error del servidor
 * 
 * Notas:
 * - Crea reservas sin pago (si no se proporciona monto_reserva)
 * - Para reservas pagadas, se requiere integración con Flow (no incluida aquí)
 * - Respeta políticas RLS de Supabase
 * - Usa solo anon key (no service role)
 * - Rate limiting: 10 requests por minuto por IP
 */
export async function POST(req: Request) {
  try {
    // Rate limiting: 10 requests por minuto por IP
    const clientIP = getClientIP(req.headers);
    const rateLimit = checkRateLimit(clientIP, 10, 60000) as { allowed: boolean; remaining: number; resetAt: Date };
    
    if (!rateLimit.allowed) {
      secureLog('warn', 'Rate limit excedido', { ip: clientIP, endpoint: '/api/public/reservas/crear' });
      return NextResponse.json(
        { 
          error: 'Demasiadas solicitudes. Por favor, intente más tarde.',
          retryAfter: Math.ceil((rateLimit.resetAt.getTime() - Date.now()) / 1000),
        },
        { 
          status: 429,
          headers: {
            'Retry-After': String(Math.ceil((rateLimit.resetAt.getTime() - Date.now()) / 1000)),
            'X-RateLimit-Limit': '10',
            'X-RateLimit-Remaining': String(rateLimit.remaining),
            'X-RateLimit-Reset': String(Math.floor(rateLimit.resetAt.getTime() / 1000)),
          },
        }
      );
    }

    // Parsear y validar body con Zod
    let body;
    try {
      body = await req.json();
    } catch (parseError) {
      secureLog('warn', 'Error parseando JSON', { ip: clientIP, error: parseError instanceof Error ? parseError.message : 'Unknown' });
      return NextResponse.json(
        { error: 'El cuerpo de la solicitud debe ser JSON válido' },
        { status: 400 }
      );
    }

    // Validar con Zod
    let validatedData;
    try {
      validatedData = validateWithZod(createReservaSchema, body);
    } catch (validationError) {
      secureLog('warn', 'Validación fallida', { ip: clientIP, error: validationError instanceof Error ? validationError.message : 'Unknown' });
      return NextResponse.json(
        { 
          error: 'Datos inválidos',
          details: validationError instanceof Error ? validationError.message : 'Error de validación',
        },
        { status: 400 }
      );
    }

    const { mesa_id, nombre_cliente, hora_llegada, monto_reserva } = validatedData;

    // Validar que la hora no sea en el pasado
    const horaDate = new Date(hora_llegada);
    const ahora = new Date();
    if (horaDate < ahora) {
      return NextResponse.json(
        { error: 'La hora de llegada no puede ser en el pasado' },
        { status: 400 }
      );
    }

    // Crear cliente Supabase con anon key (público)
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

    if (!supabaseUrl || !supabaseAnonKey) {
      secureLog('error', 'Variables de entorno de Supabase no configuradas', { ip: clientIP });
      return NextResponse.json(
        { error: 'Error de configuración del servidor' },
        { status: 500 }
      );
    }

    const supabase = createClient(supabaseUrl, supabaseAnonKey);

    // 1. Verificar que la mesa existe y está disponible
    const { data: mesa, error: mesaError } = await supabase
      .from('mesas')
      .select('id, restaurant_id, name, estado_reserva, is_active')
      .eq('id', mesa_id)
      .eq('is_active', true)
      .single();

    if (mesaError || !mesa) {
      secureLog('warn', 'Error obteniendo mesa', { 
        ip: clientIP, 
        mesa_id,
        error: mesaError?.message || 'Mesa no encontrada',
      });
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

    // 4. Preparar datos de la reserva
    const reservaData: any = {
      reserva_nombre: nombre_cliente,
      reserva_hora: hora_llegada,
      estado_reserva: monto_reserva ? 'separada' : 'reservada',
      reserva_confirmada: false,
      reserva_expira: horaExpira.toISOString(),
    };

    // Si hay monto, agregarlo (pero no crear orden de pago aquí - eso requiere service role)
    if (monto_reserva) {
      reservaData.reserva_monto = monto_reserva;
      // Nota: Para crear orden de Flow, se necesitaría service role o un endpoint separado
      // Por ahora, solo guardamos el monto
    }

    // 5. Guardar la reserva en la mesa
    const { error: updateError } = await supabase
      .from('mesas')
      .update(reservaData)
      .eq('id', mesa_id);

    if (updateError) {
      secureLog('error', 'Error actualizando mesa con reserva', { 
        ip: clientIP, 
        mesa_id,
        error: updateError.message || 'Unknown error',
      });
      return NextResponse.json(
        { error: 'Error al guardar la reserva en la base de datos' },
        { status: 500 }
      );
    }

    // 6. Si hay tabla de reservas separada, también crear registro allí
    // (opcional, según el esquema)
    try {
      await supabase.from('reservas').insert({
        mesa_id: mesa_id,
        restaurant_id: mesa.restaurant_id,
        nombre_cliente: nombre_cliente,
        hora_llegada: hora_llegada,
        monto_reserva: monto_reserva || null,
        estado: monto_reserva ? 'separada' : 'reservada',
        expira: horaExpira.toISOString(),
      });
    } catch (e) {
      // Si la tabla no existe, no es crítico
      secureLog('info', 'Tabla reservas no disponible, usando solo campo en mesas', { mesa_id });
    }

    // 7. Retornar respuesta
    return NextResponse.json({
      ok: true,
      reserva_id: mesa_id,
      mesa_id: mesa_id,
      nombre_cliente: nombre_cliente,
      hora_llegada: hora_llegada,
      reserva_expira: horaExpira.toISOString(),
      monto_reserva: monto_reserva || null,
      requiere_pago: !!monto_reserva,
      // Nota: Si requiere pago, el frontend debe llamar a otro endpoint para obtener URL de Flow
    });
  } catch (error: unknown) {
    const clientIP = getClientIP(req.headers);
    secureLog('error', 'Error en POST /api/public/reservas/crear', { 
      ip: clientIP,
      error: error instanceof Error ? error.message : 'Unknown error',
      stack: process.env.NODE_ENV === 'development' && error instanceof Error ? error.stack : undefined,
    });
    return NextResponse.json(
      { error: 'Error interno del servidor' },
      { status: 500 }
    );
  }
}

