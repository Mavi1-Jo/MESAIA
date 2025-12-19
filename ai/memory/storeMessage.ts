import { supabaseServer } from '@/lib/supabaseServer';

export type MessageRole = 'user' | 'assistant';

export interface MessageData {
  conversation_id: string;
  role: MessageRole;
  content: string;
  metadata?: Record<string, any>;
}

/**
 * Guarda un mensaje en la base de datos
 */
export async function storeMessage(data: MessageData): Promise<string | null> {
  try {
    const supabase = supabaseServer;

    const { data: message, error } = await supabase
      .from('conversation_messages')
      .insert({
        conversation_id: data.conversation_id,
        role: data.role,
        content: data.content,
        metadata: data.metadata || null,
      })
      .select('id')
      .single();

    if (error) {
      console.error('Error guardando mensaje:', error);
      return null;
    }

    return message.id;
  } catch (error) {
    console.error('Error en storeMessage:', error);
    return null;
  }
}

/**
 * Crea o obtiene una conversación existente
 */
export async function getOrCreateConversation(
  restaurantId: string,
  tableId?: string | null,
  userId?: string | null
): Promise<string | null> {
  try {
    const supabase = supabaseServer;

    // Buscar conversación existente
    let query = supabase
      .from('conversations')
      .select('id')
      .eq('restaurant_id', restaurantId);

    if (tableId) {
      query = query.eq('table_id', tableId);
    } else {
      query = query.is('table_id', null);
    }

    if (userId) {
      query = query.eq('user_id', userId);
    } else {
      query = query.is('user_id', null);
    }

    // Buscar conversación activa (no cerrada)
    query = query.is('closed_at', null);

    const { data: existing } = await query.maybeSingle();

    if (existing) {
      return existing.id;
    }

    // Crear nueva conversación
    const { data: newConversation, error } = await supabase
      .from('conversations')
      .insert({
        restaurant_id: restaurantId,
        table_id: tableId || null,
        user_id: userId || null,
        started_at: new Date().toISOString(),
      })
      .select('id')
      .single();

    if (error) {
      console.error('Error creando conversación:', error);
      return null;
    }

    return newConversation.id;
  } catch (error) {
    console.error('Error en getOrCreateConversation:', error);
    return null;
  }
}

