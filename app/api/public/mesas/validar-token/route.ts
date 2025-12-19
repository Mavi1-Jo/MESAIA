import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';

/**
 * Endpoint público para validar un token de mesa
 * POST /api/public/mesas/validar-token
 * 
 * Body: { token: string }
 * 
 * Retorna:
 * - 200: Token válido, información de la mesa
 * - 400: Token no proporcionado
 * - 401: Token inválido o expirado
 * - 403: Mesa bloqueada o inactiva
 * - 500: Error del servidor
 * 
 * Notas:
 * - Valida tokens de mesa para acceso público
 * - Respeta políticas RLS de Supabase
 * - Usa solo anon key (no service role)
 * - No requiere autenticación previa
 */
export async function POST(req: Request) {
  try {
    const body = await req.json();
    const { token } = body;

    // Validar que se proporcionó el token
    if (!token || typeof token !== 'string') {
      return NextResponse.json(
        { error: 'Token requerido' },
        { status: 400 }
      );
    }

    // Crear cliente Supabase con anon key (público)
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

    if (!supabaseUrl || !supabaseAnonKey) {
      console.error('Variables de entorno de Supabase no configuradas');
      return NextResponse.json(
        { error: 'Error de configuración del servidor' },
        { status: 500 }
      );
    }

    const supabase = createClient(supabaseUrl, supabaseAnonKey);

    // Obtener IP del cliente para auditoría (opcional)
    const ipAddress =
      req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ||
      req.headers.get('x-real-ip') ||
      'unknown';

    // 1. Buscar el token activo en la tabla mesa_tokens
    // Nota: La tabla puede tener diferentes nombres según el esquema
    let tokenData: any = null;
    let tokenError = null;

    // Intentar con 'mesa_tokens' primero
    const { data: mesaTokens, error: mesaTokensError } = await supabase
      .from('mesa_tokens')
      .select('id, mesa_id, token, activo, created_at')
      .eq('token', token)
      .eq('activo', true)
      .single();

    if (!mesaTokensError && mesaTokens) {
      tokenData = mesaTokens;
    } else {
      // Fallback: buscar en la tabla 'mesas' directamente si tiene qr_token
      const { data: mesa, error: mesaError } = await supabase
        .from('mesas')
        .select('id, name, restaurant_id, qr_token, is_active, bloqueada')
        .eq('qr_token', token)
        .eq('is_active', true)
        .single();

      if (!mesaError && mesa) {
        tokenData = {
          mesa_id: mesa.id,
          token: mesa.qr_token,
          activo: true,
        };
      } else {
        tokenError = mesaError;
      }
    }

    if (tokenError || !tokenData) {
      return NextResponse.json(
        {
          ok: false,
          valido: false,
          acceso_permitido: false,
          error: 'Token inválido o expirado',
        },
        { status: 401 }
      );
    }

    // 2. Obtener información de la mesa
    const mesaId = tokenData.mesa_id;
    const { data: mesa, error: mesaError } = await supabase
      .from('mesas')
      .select('id, name, restaurant_id, is_active, bloqueada')
      .eq('id', mesaId)
      .single();

    if (mesaError || !mesa) {
      return NextResponse.json(
        {
          ok: false,
          valido: false,
          acceso_permitido: false,
          error: 'Mesa no encontrada',
        },
        { status: 404 }
      );
    }

    // 3. Verificar que la mesa esté activa y no bloqueada
    if (!mesa.is_active || mesa.bloqueada) {
      return NextResponse.json(
        {
          ok: false,
          valido: true,
          acceso_permitido: false,
          error: 'La mesa está bloqueada o inactiva',
          mesa: {
            id: mesa.id,
            name: mesa.name,
            restaurant_id: mesa.restaurant_id,
          },
        },
        { status: 403 }
      );
    }

    // 4. Obtener información del restaurante
    const { data: restaurant } = await supabase
      .from('restaurants')
      .select('id, name, slug')
      .eq('id', mesa.restaurant_id)
      .single();

    // 5. Retornar respuesta exitosa
    return NextResponse.json(
      {
        ok: true,
        valido: true,
        acceso_permitido: true,
        mesa: {
          id: mesa.id,
          name: mesa.name,
          restaurant_id: mesa.restaurant_id,
        },
        restaurant: restaurant || null,
        token_id: tokenData.id || null,
      },
      { status: 200 }
    );
  } catch (error: any) {
    console.error('Error en POST /api/public/mesas/validar-token:', error);
    return NextResponse.json(
      { error: error.message || 'Error interno del servidor' },
      { status: 500 }
    );
  }
}

