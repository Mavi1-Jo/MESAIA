import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { withLogging } from '@/lib/apiLogger';
import { logAudit, getRequestMetadata } from '@/lib/audit';
import appLogger from '@/lib/logger';

/**
 * Endpoint público para obtener el menú de un restaurante
 * GET /api/public/menu?restaurant_id=xxx&table_id=xxx
 * 
 * Parámetros de consulta:
 * - restaurant_id (requerido): ID del restaurante
 * - table_id (opcional): ID de la mesa para contexto adicional
 * 
 * Retorna:
 * - 200: Menú completo con categorías e items disponibles
 * - 400: Parámetros inválidos
 * - 404: Restaurante no encontrado
 * - 500: Error del servidor
 * 
 * Notas:
 * - Solo muestra items disponibles (is_available = true)
 * - Filtra items con stock_status = 'soldout'
 * - Respeta políticas RLS de Supabase
 * - Usa solo anon key (no service role)
 */
export async function GET(req: NextRequest) {
  return withLogging<any>(req, async (context) => {
    try {
    const { searchParams } = new URL(req.url);
    const restaurantId = searchParams.get('restaurant_id');
    const tableId = searchParams.get('table_id');

    // Validar parámetros requeridos
    if (!restaurantId) {
      return NextResponse.json(
        { error: 'Parámetro restaurant_id es requerido' },
        { status: 400 }
      );
    }

    // Crear cliente Supabase con anon key (público)
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

    if (!supabaseUrl || !supabaseAnonKey) {
      appLogger.error('Variables de entorno de Supabase no configuradas', {
        endpoint: '/api/public/menu',
        ip: context.ip,
      });
      return NextResponse.json(
        { error: 'Error de configuración del servidor' },
        { status: 500 }
      );
    }

    const supabase = createClient(supabaseUrl, supabaseAnonKey);

    // 1. Verificar que el restaurante existe y está activo
    const { data: restaurant, error: restaurantError } = await supabase
      .from('restaurants')
      .select('id, name, slug, is_active')
      .eq('id', restaurantId)
      .eq('is_active', true)
      .single();

    if (restaurantError || !restaurant) {
      return NextResponse.json(
        { error: 'Restaurante no encontrado o inactivo' },
        { status: 404 }
      );
    }

    // 2. Obtener categorías activas del menú
    const { data: categories, error: categoriesError } = await supabase
      .from('menu_categories')
      .select('id, name, description, position')
      .eq('restaurant_id', restaurantId)
      .eq('is_active', true)
      .order('position', { ascending: true });

    if (categoriesError) {
      appLogger.error('Error obteniendo categorías', {
        error: categoriesError.message,
        restaurant_id: restaurantId,
        ip: context.ip,
      });
      return NextResponse.json(
        { error: 'Error al obtener categorías del menú' },
        { status: 500 }
      );
    }

    // 3. Obtener items del menú disponibles
    // Nota: La tabla puede ser 'menu_items' o 'productos' según el esquema
    // Intentamos ambas para compatibilidad
    let items: any[] = [];
    let itemsError = null;

    // Intentar con 'productos' primero (esquema más reciente)
    const { data: productos, error: productosError } = await supabase
      .from('productos')
      .select('id, name, description, price_clp, is_available, stock, stock_minimo, category_id, restaurant_id')
      .eq('restaurant_id', restaurantId)
      .eq('is_available', true);

    if (!productosError && productos) {
      items = productos;
    } else {
      // Fallback a 'menu_items' si 'productos' no existe
      const { data: menuItems, error: menuItemsError } = await supabase
        .from('menu_items')
        .select('id, name, description, price_clp, is_available, stock_quantity, stock_status, category_id, restaurant_id')
        .eq('restaurant_id', restaurantId)
        .eq('is_available', true);

      if (!menuItemsError && menuItems) {
        // Filtrar items con stock_status = 'soldout'
        items = menuItems.filter((item: any) => item.stock_status !== 'soldout');
      } else {
        itemsError = menuItemsError;
      }
    }

    if (itemsError) {
      appLogger.error('Error obteniendo items del menú', {
        error: itemsError.message,
        restaurant_id: restaurantId,
        ip: context.ip,
      });
      return NextResponse.json(
        { error: 'Error al obtener items del menú' },
        { status: 500 }
      );
    }

    // 4. Filtrar items sin stock (si tienen stock controlado)
    const itemsDisponibles = items.filter((item: any) => {
      // Si tiene stock y stock <= 0, no mostrarlo
      if (item.stock !== null && item.stock !== undefined) {
        return item.stock > 0;
      }
      // Si tiene stock_quantity y stock_quantity <= 0, no mostrarlo
      if (item.stock_quantity !== null && item.stock_quantity !== undefined) {
        return item.stock_quantity > 0;
      }
      // Si no tiene control de stock, mostrarlo
      return true;
    });

    // 5. Agrupar items por categoría
    const menuPorCategoria = (categories || []).map((category) => {
      const itemsEnCategoria = itemsDisponibles.filter(
        (item: any) => item.category_id === category.id
      );

      return {
        ...category,
        items: itemsEnCategoria.map((item: any) => ({
          id: item.id,
          name: item.name,
          description: item.description,
          price_clp: item.price_clp,
          stock: item.stock ?? item.stock_quantity ?? null,
        })),
      };
    }).filter((category) => category.items.length > 0); // Solo categorías con items

      // Registrar auditoría
      const { ip_address } = getRequestMetadata(req.headers);
      await logAudit(
        null,
        'api_access',
        {
          action: 'get_menu',
          restaurant_id: restaurantId,
          table_id: tableId,
          total_items: itemsDisponibles.length,
        },
        'low',
        {
          restaurant_id: restaurantId,
          ip_address,
          user_agent: req.headers.get('user-agent'),
        }
      );

      // 6. Retornar respuesta optimizada
      return NextResponse.json(
        {
          restaurant: {
            id: restaurant.id,
            name: restaurant.name,
            slug: restaurant.slug,
          },
          categories: menuPorCategoria,
          total_items: itemsDisponibles.length,
          table_id: tableId || null,
        },
        {
          status: 200,
          headers: {
            'Cache-Control': 'public, s-maxage=60, stale-while-revalidate=120',
          },
        }
      );
    } catch (error: any) {
      appLogger.error('Error en GET /api/public/menu', {
        error: error.message || 'Unknown error',
        ip: context.ip,
        stack: process.env.NODE_ENV === 'development' ? error.stack : undefined,
      });
      throw error; // Re-lanzar para que withLogging lo maneje
    }
  });
}

