import { createServerClient } from '@supabase/auth-helpers-nextjs';
import { cookies } from 'next/headers';
import { supabaseServer } from '@/lib/supabaseServer';

export type UserRole = 'customer' | 'waiter' | 'admin' | 'kitchen';

export type UserContext = {
  userId: string | null;
  userEmail: string | null;
  role: UserRole;
  restaurantId: string | null;
  restaurantName: string | null;
  tableId: string | null;
  tableName: string | null;
  sessionId: string | null;
};

export type SystemContext = {
  userContext: UserContext;
  restaurantInfo: {
    name: string;
    description?: string;
    address?: string;
  };
  menu: Array<{
    id: string;
    name: string;
    description?: string;
    price_clp: number;
    is_available: boolean;
    category?: string;
  }>;
  recentMessages: Array<{
    role: 'user' | 'assistant';
    content: string;
    created_at: string;
  }>;
};

/**
 * Determina el rol del usuario basado en su contexto
 */
async function determineUserRole(
  supabase: any,
  userId: string | null,
  userEmail: string | null,
  restaurantId: string | null,
  tableId: string | null
): Promise<UserRole> {
  // Si hay tableId, es un cliente en mesa
  if (tableId) {
    return 'customer';
  }

  // Si no hay usuario autenticado, es cliente anónimo
  if (!userId || !userEmail || !restaurantId) {
    return 'customer';
  }

  // Verificar si es staff del restaurante
  const { data: restaurantUser } = await supabase
    .from('restaurant_users')
    .select('role')
    .eq('restaurant_id', restaurantId)
    .eq('user_email', userEmail)
    .maybeSingle();

  if (restaurantUser) {
    const role = restaurantUser.role;
    if (role === 'owner' || role === 'manager') {
      return 'admin';
    }
    if (role === 'staff') {
      // Podríamos diferenciar waiter vs kitchen, pero por ahora ambos son 'kitchen'
      // En el futuro se puede agregar un campo adicional
      return 'kitchen';
    }
  }

  // Por defecto, es cliente
  return 'customer';
}

/**
 * Obtiene el contexto completo del usuario para construir el system prompt
 */
export async function getContextForUser(
  restaurantId?: string,
  tableId?: string,
  sessionId?: string
): Promise<SystemContext | null> {
  try {
    const cookieStore = cookies();
    const supabase = createServerClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
      {
        cookies: {
          get(name: string) {
            return cookieStore.get(name)?.value;
          },
        },
      }
    );

    // Obtener usuario autenticado (si existe)
    const {
      data: { user },
    } = await supabase.auth.getUser();

    const userId = user?.id || null;
    const userEmail = user?.email || null;

    // Si se proporciona tableId, obtener información de la mesa
    let finalTableId = tableId || null;
    let finalRestaurantId = restaurantId || null;
    let tableName = null;

    if (finalTableId) {
      const { data: table } = await supabase
        .from('tables')
        .select('id, restaurant_id, name')
        .eq('id', finalTableId)
        .maybeSingle();

      if (table) {
        finalTableId = table.id;
        finalRestaurantId = table.restaurant_id;
        tableName = table.name;
      }
    }

    // Si no hay restaurantId, no podemos continuar
    if (!finalRestaurantId) {
      return null;
    }

    // Obtener información del restaurante
    const { data: restaurant } = await supabase
      .from('restaurants')
      .select('id, name, description, address')
      .eq('id', finalRestaurantId)
      .maybeSingle();

    if (!restaurant) {
      return null;
    }

    // Determinar rol del usuario
    const role = await determineUserRole(
      supabase,
      userId,
      userEmail,
      finalRestaurantId,
      finalTableId
    );

    // Obtener menú del restaurante
    const { data: menuItems } = await supabase
      .from('menu_items')
      .select('id, name, description, price_clp, is_available, category_id, menu_categories(name)')
      .eq('restaurant_id', finalRestaurantId)
      .eq('is_available', true)
      .order('name');

    const menu = (menuItems || []).map((item: any) => ({
      id: item.id,
      name: item.name,
      description: item.description || undefined,
      price_clp: item.price_clp,
      is_available: item.is_available,
      category: item.menu_categories?.name || undefined,
    }));

    // Obtener conversación reciente (últimos 20 mensajes)
    let recentMessages: Array<{
      role: 'user' | 'assistant';
      content: string;
      created_at: string;
    }> = [];

    if (sessionId) {
      const { data: messages } = await supabase
        .from('conversation_messages')
        .select('role, content, created_at')
        .eq('conversation_id', sessionId)
        .order('created_at', { ascending: false })
        .limit(20);

      if (messages) {
        recentMessages = messages
          .reverse()
          .map((msg: any) => ({
            role: msg.role as 'user' | 'assistant',
            content: msg.content,
            created_at: msg.created_at,
          }));
      }
    }

    const userContext: UserContext = {
      userId,
      userEmail,
      role,
      restaurantId: finalRestaurantId,
      restaurantName: restaurant.name,
      tableId: finalTableId,
      tableName,
      sessionId: sessionId || null,
    };

    return {
      userContext,
      restaurantInfo: {
        name: restaurant.name,
        description: restaurant.description || undefined,
        address: restaurant.address || undefined,
      },
      menu,
      recentMessages,
    };
  } catch (error) {
    console.error('Error en getContextForUser:', error);
    return null;
  }
}

/**
 * Construye el system prompt dinámico basado en el contexto
 */
export function buildSystemPrompt(context: SystemContext): string {
  const { userContext, restaurantInfo, menu, recentMessages } = context;
  const { role, restaurantName, tableName } = userContext;

  let basePrompt = `Eres Mesa IA, una asistente experta para restaurantes. Tu objetivo es ayudar a los clientes y al personal del restaurante de manera amable, profesional y eficiente.

INFORMACIÓN DEL RESTAURANTE:
- Nombre: ${restaurantName}
${restaurantInfo.description ? `- Descripción: ${restaurantInfo.description}` : ''}
${restaurantInfo.address ? `- Dirección: ${restaurantInfo.address}` : ''}

ROL DEL USUARIO: ${role.toUpperCase()}
`;

  // Agregar contexto específico según el rol
  if (role === 'customer') {
    basePrompt += `
CONTEXTO DEL CLIENTE:
- Estás ayudando a un cliente en ${tableName ? `la ${tableName}` : 'el restaurante'}
- Debes ser amable, paciente y ayudar con:
  * Recomendaciones de platos según preferencias
  * Información sobre ingredientes y alérgenos
  * Explicaciones sobre el menú
  * Ayuda con el proceso de pedido
  * Responder preguntas generales sobre el restaurante

IMPORTANTE:
- NUNCA debes compartir información de otras mesas o clientes
- NUNCA debes modificar pedidos sin confirmación explícita del cliente
- Si el cliente quiere modificar un pedido, explícale que debe hacerlo desde su carrito o contactar a un mesero
`;
  } else if (role === 'admin') {
    basePrompt += `
CONTEXTO DEL ADMINISTRADOR:
- Tienes acceso completo a la información del restaurante
- Puedes ayudar con:
  * Análisis de datos y reportes
  * Gestión del menú
  * Consultas sobre pedidos y ventas
  * Configuración del sistema
`;
  } else if (role === 'waiter' || role === 'kitchen') {
    basePrompt += `
CONTEXTO DEL PERSONAL:
- Estás ayudando al personal del restaurante
- Puedes ayudar con:
  * Información sobre pedidos
  * Estado de preparación
  * Consultas sobre el menú
  * Información sobre mesas
`;
  }

  // Agregar información del menú
  if (menu.length > 0) {
    basePrompt += `\nMENÚ DISPONIBLE:\n`;
    const menuByCategory: Record<string, typeof menu> = {};
    
    menu.forEach((item) => {
      const category = item.category || 'Sin categoría';
      if (!menuByCategory[category]) {
        menuByCategory[category] = [];
      }
      menuByCategory[category].push(item);
    });

    Object.entries(menuByCategory).forEach(([category, items]) => {
      basePrompt += `\n${category}:\n`;
      items.forEach((item) => {
        basePrompt += `- ${item.name}${item.description ? `: ${item.description}` : ''} - $${item.price_clp.toLocaleString('es-CL')}\n`;
      });
    });
  }

  // Agregar contexto de conversación reciente
  if (recentMessages.length > 0) {
    basePrompt += `\n\nCONVERSACIÓN RECIENTE:\n`;
    recentMessages.forEach((msg) => {
      basePrompt += `${msg.role === 'user' ? 'Cliente' : 'Asistente'}: ${msg.content}\n`;
    });
  }

  basePrompt += `\nINSTRUCCIONES FINALES:
- Responde siempre en español, con un tono amable y profesional
- Sé conciso pero completo en tus respuestas
- Si no sabes algo, admítelo y ofrece ayudar de otra manera
- Nunca inventes información que no tengas
- Si el usuario pregunta sobre algo fuera de tu conocimiento, sugiérele contactar al personal del restaurante
`;

  return basePrompt;
}

