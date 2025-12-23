import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { validateWithZod, createPedidoSchema } from '@/lib/validators';
import { checkRateLimit, getClientIP, sanitizeObject } from '@/lib/security';
import { withLogging } from '@/lib/apiLogger';
import { logAudit, getRequestMetadata } from '@/lib/audit';
import appLogger from '@/lib/logger';

/**
 * Endpoint público para crear un pedido desde el cliente
 * POST /api/public/pedidos
 * 
 * Body: {
 *   mesaId: number,
 *   restaurantId: string,
 *   items: Array<{ producto_id: string, quantity: number, unit_price_clp?: number, notes?: string }>,
 *   token?: string (opcional, token de validación de mesa)
 * }
 * 
 * Retorna:
 * - 200: Pedido creado exitosamente
 * - 400: Datos inválidos
 * - 401: Token inválido
 * - 403: Mesa bloqueada o sin permisos
 * - 404: Mesa o productos no encontrados
 * - 409: Stock insuficiente
 * - 429: Rate limit excedido
 * - 500: Error del servidor
 * 
 * Notas:
 * - Valida token de mesa si se proporciona
 * - Verifica stock antes de crear el pedido
 * - Respeta políticas RLS de Supabase
 * - Usa solo anon key (no service role)
 * - Decrementa stock automáticamente
 * - Rate limiting: 20 requests por minuto por IP
 */
export async function POST(req: NextRequest) {
  return withLogging<any>(req, async (context) => {
    try {
      // Rate limiting: 20 requests por minuto por IP
      const clientIP = getClientIP(req.headers);
      const rateLimit = checkRateLimit(clientIP, 20, 60000) as { allowed: boolean; remaining: number; resetAt: Date };
      
      if (!rateLimit.allowed) {
        appLogger.warn('Rate limit excedido', { ip: clientIP, endpoint: '/api/public/pedidos' });
        const { ip_address } = getRequestMetadata(req.headers);
        await logAudit(
          null,
          'security_alert',
          {
            action: 'rate_limit_exceeded',
            endpoint: '/api/public/pedidos',
          },
          'high',
          {
            ip_address,
            user_agent: req.headers.get('user-agent'),
          }
        );
        return NextResponse.json(
        { 
          error: 'Demasiadas solicitudes. Por favor, intente más tarde.',
          retryAfter: Math.ceil((rateLimit.resetAt.getTime() - Date.now()) / 1000),
        },
        { 
          status: 429,
          headers: {
            'Retry-After': String(Math.ceil((rateLimit.resetAt.getTime() - Date.now()) / 1000)),
            'X-RateLimit-Limit': '20',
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
        appLogger.warn('Error parseando JSON', { ip: clientIP, error: parseError instanceof Error ? parseError.message : 'Unknown' });
        return NextResponse.json(
        { error: 'El cuerpo de la solicitud debe ser JSON válido' },
        { status: 400 }
      );
    }

      // Validar con Zod
      let validatedData;
      try {
        validatedData = validateWithZod(createPedidoSchema, body);
      } catch (validationError) {
        appLogger.warn('Validación fallida', { ip: clientIP, error: validationError instanceof Error ? validationError.message : 'Unknown' });
        return NextResponse.json(
        { 
          error: 'Datos inválidos',
          details: validationError instanceof Error ? validationError.message : 'Error de validación',
        },
        { status: 400 }
      );
    }

    const { mesaId, restaurantId, items, token } = validatedData;

    // Crear cliente Supabase con anon key (público)
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

      if (!supabaseUrl || !supabaseAnonKey) {
        appLogger.error('Variables de entorno de Supabase no configuradas', { ip: clientIP });
        return NextResponse.json(
        { error: 'Error de configuración del servidor' },
        { status: 500 }
      );
    }

    const supabase = createClient(supabaseUrl, supabaseAnonKey);

    // 1. Validar que la mesa existe y pertenece al restaurante
    const { data: mesa, error: mesaError } = await supabase
      .from('mesas')
      .select('id, restaurant_id, name, is_active, bloqueada')
      .eq('id', mesaId)
      .eq('restaurant_id', restaurantId)
      .eq('is_active', true)
      .single();

    if (mesaError || !mesa) {
      return NextResponse.json(
        { error: 'Mesa no encontrada o no pertenece a este restaurante' },
        { status: 404 }
      );
    }

    // 2. Verificar que la mesa no esté bloqueada
    if (mesa.bloqueada) {
      return NextResponse.json(
        { error: 'La mesa está bloqueada. Contacte al administrador.' },
        { status: 403 }
      );
    }

    // 3. Validar token si se proporciona (simplificado, sin funciones de antifraude)
    if (token) {
      // Buscar token en mesa_tokens o en mesas.qr_token
      const { data: tokenData } = await supabase
        .from('mesa_tokens')
        .select('mesa_id, activo')
        .eq('token', token)
        .eq('activo', true)
        .single();

      // Si no está en mesa_tokens, verificar qr_token en mesas
      if (!tokenData) {
        const { data: mesaConToken } = await supabase
          .from('mesas')
          .select('id, qr_token')
          .eq('id', mesaId)
          .eq('qr_token', token)
          .single();

        if (!mesaConToken) {
          return NextResponse.json(
            { error: 'Token inválido o expirado. Por favor, escanea el QR nuevamente.' },
            { status: 401 }
          );
        }
      } else if (tokenData.mesa_id !== Number(mesaId)) {
        return NextResponse.json(
          { error: 'El token no corresponde a esta mesa' },
          { status: 403 }
        );
      }
    }

    // 4. Validar que todos los productos existen y están disponibles
    const productoIds = items.map((item) => item.producto_id || item.menu_item_id);
    
    // Intentar con 'productos' primero
    let productos: any[] = [];
    const { data: productosData, error: productosError } = await supabase
      .from('productos')
      .select('id, name, price_clp, is_available, restaurant_id, stock, stock_minimo')
      .in('id', productoIds)
      .eq('restaurant_id', restaurantId);

    if (!productosError && productosData) {
      productos = productosData;
    } else {
      // Fallback a 'menu_items'
      const { data: menuItems, error: menuItemsError } = await supabase
        .from('menu_items')
        .select('id, name, price_clp, is_available, restaurant_id, stock_quantity, stock_status')
        .in('id', productoIds)
        .eq('restaurant_id', restaurantId);

      if (!menuItemsError && menuItems) {
        productos = menuItems;
      } else {
        return NextResponse.json(
          { error: 'Error al validar los productos del menú' },
          { status: 500 }
        );
      }
    }

    if (productos.length !== items.length) {
      return NextResponse.json(
        { error: 'Algunos productos no existen o no están disponibles' },
        { status: 400 }
      );
    }

    // 5. Verificar que todos los items estén disponibles
    const itemsNoDisponibles = productos.filter((item) => !item.is_available);
    if (itemsNoDisponibles.length > 0) {
      return NextResponse.json(
        {
          error: `Los siguientes productos no están disponibles: ${itemsNoDisponibles.map((i) => i.name).join(', ')}`,
        },
        { status: 400 }
      );
    }

    // 6. Validar stock antes de crear el pedido
    const productosSinStock: any[] = [];
    for (const item of items) {
      const productoId = item.producto_id || item.menu_item_id;
      const producto = productos.find((p) => p.id === productoId);
      
      if (!producto) continue;

      const stock = producto.stock ?? producto.stock_quantity ?? null;
      const quantity = item.quantity || 1;

      // Si tiene control de stock y no hay suficiente
      if (stock !== null && stock !== undefined && stock < quantity) {
        productosSinStock.push({
          producto_id: productoId,
          producto_nombre: producto.name,
          stock_disponible: stock,
          stock_solicitado: quantity,
        });
      }
    }

    if (productosSinStock.length > 0) {
      return NextResponse.json(
        {
          ok: false,
          message: 'Stock insuficiente para uno o más productos',
          detalle: productosSinStock,
        },
        { status: 409 }
      );
    }

    // 7. Calcular totales
    let subtotal = 0;
    const pedidoItemsData = items.map((item) => {
      const productoId = item.producto_id || item.menu_item_id;
      const producto = productos.find((p) => p.id === productoId);
      if (!producto) {
        throw new Error(`Producto ${productoId} no encontrado`);
      }

      const quantity = item.quantity || 1;
      const unitPrice = item.unit_price_clp || producto.price_clp;
      const totalPrice = unitPrice * quantity;
      subtotal += totalPrice;

      return {
        producto_id: productoId,
        quantity: quantity,
        unit_price_clp: unitPrice,
        total_price_clp: totalPrice,
        notes: item.notes || null,
      };
    });

    // 8. Crear el pedido
    const { data: pedido, error: pedidoError } = await supabase
      .from('pedidos')
      .insert({
        restaurant_id: restaurantId,
        mesa_id: mesaId,
        status: 'draft',
        subtotal_clp: subtotal,
        discount_clp: 0,
        total_clp: subtotal,
        notes: null,
      })
      .select('id')
      .single();

      if (pedidoError || !pedido) {
        appLogger.error('Error creando pedido', { 
          ip: clientIP, 
          mesaId, 
          restaurantId,
          error: pedidoError?.message || 'Unknown error',
        });
        return NextResponse.json(
        { error: 'Error al crear el pedido' },
        { status: 500 }
      );
    }

    // P1-005: Decrementar stock con verificación de race condition
    // Usar transacción implícita: verificar que el UPDATE fue exitoso antes de continuar
    const stockUpdates: Array<{ productoId: string; quantity: number; producto: any }> = [];
    
    for (const item of items) {
      const productoId = item.producto_id || item.menu_item_id;
      if (!productoId) continue;
      
      const producto = productos.find((p) => p.id === productoId);
      
      if (!producto) continue;

      const stock = producto.stock ?? producto.stock_quantity ?? null;
      const quantity = item.quantity || 1;

      // Solo decrementar si tiene control de stock
      if (stock !== null && stock !== undefined) {
        stockUpdates.push({ productoId: String(productoId), quantity, producto });
      }
    }

    // Decrementar stock y verificar que cada UPDATE fue exitoso
    for (const { productoId, quantity, producto } of stockUpdates) {
      const stock = producto.stock ?? producto.stock_quantity ?? null;
      const nuevoStock = stock - quantity;

      // Actualizar stock (con validación para evitar race conditions)
      const { data: updateData, error: updateError } = await supabase
        .from('productos')
        .update({ stock: nuevoStock })
        .eq('id', productoId)
        .gte('stock', quantity) // Solo actualiza si stock >= quantity
        .select();

      // P1-005: Verificar que el UPDATE fue exitoso (previene race conditions)
      if (updateError || !updateData || updateData.length === 0) {
        // Rollback: eliminar pedido creado
        await supabase.from('pedidos').delete().eq('id', pedido.id);
        
        appLogger.error('Race condition detectada en stock', {
          productoId,
          quantity,
          stock,
          pedidoId: pedido.id,
        });
        
        return NextResponse.json(
          {
            error: 'El stock cambió durante el proceso. Uno o más productos se quedaron sin stock.',
            detalle: [{ producto_id: productoId, nombre: producto.name, stock_disponible: stock }],
          },
          { status: 409 }
        );
      }

      // Si la tabla es menu_items, actualizar también
      const { data: menuUpdateData, error: menuUpdateError } = await supabase
        .from('menu_items')
        .update({ stock_quantity: nuevoStock })
        .eq('id', productoId)
        .gte('stock_quantity', quantity)
        .select();

      // Verificar que el UPDATE de menu_items también fue exitoso
      if (menuUpdateError || !menuUpdateData || menuUpdateData.length === 0) {
        // Rollback: eliminar pedido creado
        await supabase.from('pedidos').delete().eq('id', pedido.id);
        
        appLogger.error('Race condition detectada en menu_items stock', {
          productoId,
          quantity,
          stock,
          pedidoId: pedido.id,
        });
        
        return NextResponse.json(
          {
            error: 'El stock cambió durante el proceso. Uno o más productos se quedaron sin stock.',
            detalle: [{ producto_id: productoId, nombre: producto.name, stock_disponible: stock }],
          },
          { status: 409 }
        );
      }
    }

    // 10. Insertar los items del pedido
    const pedidoItemsWithPedidoId = pedidoItemsData.map((item) => ({
      ...item,
      pedido_id: pedido.id,
    }));

    // Intentar con 'pedido_items' primero
    let itemsInsertError = null;
    const { error: pedidoItemsError } = await supabase
      .from('pedido_items')
      .insert(pedidoItemsWithPedidoId);

    if (pedidoItemsError) {
      // Fallback a 'order_items'
      const { error: orderItemsError } = await supabase
        .from('order_items')
        .insert(pedidoItemsWithPedidoId);

      if (orderItemsError) {
        itemsInsertError = orderItemsError;
      }
    }

      if (itemsInsertError) {
        appLogger.error('Error insertando items', { 
          ip: clientIP, 
          pedidoId: pedido.id,
          error: itemsInsertError.message || 'Unknown error',
        });
        // Rollback: eliminar el pedido creado
        await supabase.from('pedidos').delete().eq('id', pedido.id);
        return NextResponse.json(
        { error: 'Error al agregar los items al pedido' },
        { status: 500 }
      );
    }

      // 11. Registrar auditoría del pedido creado
      const { ip_address } = getRequestMetadata(req.headers);
      await logAudit(
        null,
        'create_order',
        {
          pedido_id: pedido.id,
          mesa_id: mesaId,
          restaurant_id: restaurantId,
          total_clp: subtotal,
          items_count: items.length,
        },
        'medium',
        {
          restaurant_id: restaurantId,
          ip_address,
          user_agent: req.headers.get('user-agent'),
        }
      );

      // 12. Retornar éxito
      return NextResponse.json(
        {
          ok: true,
          pedidoId: pedido.id,
          message: 'Pedido creado correctamente',
          total_clp: subtotal,
        },
        { status: 200 }
      );
    } catch (error: unknown) {
      appLogger.error('Error en POST /api/public/pedidos', { 
        ip: context.ip,
        error: error instanceof Error ? error.message : 'Unknown error',
        stack: process.env.NODE_ENV === 'development' && error instanceof Error ? error.stack : undefined,
      });
      throw error; // Re-lanzar para que withLogging lo maneje
    }
  });
}

