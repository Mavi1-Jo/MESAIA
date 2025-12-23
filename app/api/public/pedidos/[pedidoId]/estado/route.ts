import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';

/**
 * Endpoint público para obtener el estado de un pedido
 * GET /api/public/pedidos/[pedidoId]/estado
 * 
 * Parámetros:
 * - pedidoId: ID del pedido
 * 
 * Retorna:
 * - 200: Estado del pedido con información detallada
 * - 404: Pedido no encontrado
 * - 500: Error del servidor
 * 
 * Notas:
 * - Permite a los clientes consultar el estado de su pedido
 * - Respeta políticas RLS de Supabase
 * - Usa solo anon key (no service role)
 * - Incluye información de items y totales
 */
export async function GET(
  req: Request,
  { params }: { params: Promise<{ pedidoId: string }> }
) {
  try {
    const { pedidoId } = await params;

    if (!pedidoId) {
      return NextResponse.json(
        { error: 'ID de pedido requerido' },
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

    // 1. Obtener información del pedido
    const { data: pedido, error: pedidoError } = await supabase
      .from('pedidos')
      .select('id, restaurant_id, mesa_id, status, subtotal_clp, discount_clp, total_clp, created_at, updated_at')
      .eq('id', pedidoId)
      .single();

    if (pedidoError || !pedido) {
      return NextResponse.json(
        { error: 'Pedido no encontrado' },
        { status: 404 }
      );
    }

    // 2. Obtener items del pedido
    let items: any[] = [];
    
    // Intentar con 'pedido_items' primero
    const { data: pedidoItems, error: pedidoItemsError } = await supabase
      .from('pedido_items')
      .select('id, producto_id, quantity, unit_price_clp, total_price_clp, notes')
      .eq('pedido_id', pedidoId);

    if (!pedidoItemsError && pedidoItems) {
      items = pedidoItems;
    } else {
      // Fallback a 'order_items'
      const { data: orderItems, error: orderItemsError } = await supabase
        .from('order_items')
        .select('id, producto_id, quantity, unit_price_clp, total_price_clp, notes')
        .eq('pedido_id', pedidoId);

      if (!orderItemsError && orderItems) {
        items = orderItems;
      }
    }

    // 3. Obtener información de la mesa
    const { data: mesa } = await supabase
      .from('mesas')
      .select('id, name')
      .eq('id', pedido.mesa_id)
      .single();

    // 4. Obtener información del restaurante
    const { data: restaurant } = await supabase
      .from('restaurants')
      .select('id, name, slug')
      .eq('id', pedido.restaurant_id)
      .single();

    // 5. Obtener nombres de productos para los items
    const productoIds = items.map((item) => item.producto_id).filter(Boolean);
    let productos: any[] = [];

    if (productoIds.length > 0) {
      // Intentar con 'productos' primero
      const { data: productosData } = await supabase
        .from('productos')
        .select('id, name')
        .in('id', productoIds);

      if (productosData) {
        productos = productosData;
      } else {
        // Fallback a 'menu_items'
        const { data: menuItems } = await supabase
          .from('menu_items')
          .select('id, name')
          .in('id', productoIds);

        if (menuItems) {
          productos = menuItems;
        }
      }
    }

    // 6. Enriquecer items con nombres de productos
    const itemsConNombres = items.map((item) => {
      const producto = productos.find((p) => p.id === item.producto_id);
      return {
        ...item,
        producto_nombre: producto?.name || 'Producto no encontrado',
      };
    });

    // 7. Mapear estados a descripciones amigables
    const estadosMap: Record<string, string> = {
      draft: 'Borrador',
      pending: 'Pendiente',
      confirmed: 'Confirmado',
      preparing: 'En preparación',
      ready: 'Listo',
      served: 'Servido',
      completed: 'Completado',
      cancelled: 'Cancelado',
    };

    // 8. Retornar respuesta completa
    return NextResponse.json(
      {
        pedido: {
          id: pedido.id,
          status: pedido.status,
          status_label: estadosMap[pedido.status] || pedido.status,
          subtotal_clp: pedido.subtotal_clp,
          discount_clp: pedido.discount_clp,
          total_clp: pedido.total_clp,
          created_at: pedido.created_at,
          updated_at: pedido.updated_at,
        },
        mesa: mesa
          ? {
              id: mesa.id,
              name: mesa.name,
            }
          : null,
        restaurant: restaurant
          ? {
              id: restaurant.id,
              name: restaurant.name,
              slug: restaurant.slug,
            }
          : null,
        items: itemsConNombres,
        total_items: items.length,
      },
      {
        status: 200,
        headers: {
          'Cache-Control': 'no-cache, no-store, must-revalidate',
        },
      }
    );
  } catch (error: any) {
    console.error('Error en GET /api/public/pedidos/[pedidoId]/estado:', error);
    return NextResponse.json(
      { error: error.message || 'Error interno del servidor' },
      { status: 500 }
    );
  }
}

