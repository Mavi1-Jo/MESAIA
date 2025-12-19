import { supabaseServer } from '@/lib/supabaseServer';

export type MessageRole = 'user' | 'assistant';

export interface Message {
  id: string;
  conversation_id: string;
  role: MessageRole;
  content: string;
  metadata?: Record<string, any>;
  created_at: string;
}

/**
 * Carga los mensajes de una conversación
 */
export async function loadMessages(
  conversationId: string,
  limit: number = 50
): Promise<Message[]> {
  try {
    const supabase = supabaseServer;

    const { data: messages, error } = await supabase
      .from('conversation_messages')
      .select('id, conversation_id, role, content, metadata, created_at')
      .eq('conversation_id', conversationId)
      .order('created_at', { ascending: true })
      .limit(limit);

    if (error) {
      console.error('Error cargando mensajes:', error);
      return [];
    }

    return (messages || []).map((msg: any) => ({
      id: msg.id,
      conversation_id: msg.conversation_id,
      role: msg.role as MessageRole,
      content: msg.content,
      metadata: msg.metadata || undefined,
      created_at: msg.created_at,
    }));
  } catch (error) {
    console.error('Error en loadMessages:', error);
    return [];
  }
}

/**
 * Carga los últimos N mensajes de una conversación (más recientes)
 */
export async function loadRecentMessages(
  conversationId: string,
  limit: number = 20
): Promise<Message[]> {
  try {
    const supabase = supabaseServer;

    const { data: messages, error } = await supabase
      .from('conversation_messages')
      .select('id, conversation_id, role, content, metadata, created_at')
      .eq('conversation_id', conversationId)
      .order('created_at', { ascending: false })
      .limit(limit);

    if (error) {
      console.error('Error cargando mensajes recientes:', error);
      return [];
    }

    // Invertir para tener los más antiguos primero
    return (messages || [])
      .reverse()
      .map((msg: any) => ({
        id: msg.id,
        conversation_id: msg.conversation_id,
        role: msg.role as MessageRole,
        content: msg.content,
        metadata: msg.metadata || undefined,
        created_at: msg.created_at,
      }));
  } catch (error) {
    console.error('Error en loadRecentMessages:', error);
    return [];
  }
}

