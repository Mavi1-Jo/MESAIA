import { supabaseServer } from '@/lib/supabaseServer';

export interface AuditLogData {
  conversation_id: string | null;
  user_id: string | null;
  restaurant_id: string;
  table_id: string | null;
  input_text: string;
  output_text: string;
  model_used: string;
  tokens_used?: number;
  response_time_ms?: number;
  metadata?: Record<string, any>;
}

/**
 * Registra un evento de auditoría de IA
 */
export async function logEvent(data: AuditLogData): Promise<string | null> {
  try {
    const supabase = supabaseServer;

    const { data: logEntry, error } = await supabase
      .from('ia_audit_log')
      .insert({
        conversation_id: data.conversation_id,
        user_id: data.user_id,
        restaurant_id: data.restaurant_id,
        table_id: data.table_id,
        input_text: data.input_text,
        output_text: data.output_text,
        model_used: data.model_used,
        tokens_used: data.tokens_used || null,
        response_time_ms: data.response_time_ms || null,
        metadata: data.metadata || null,
      })
      .select('id')
      .single();

    if (error) {
      console.error('Error guardando auditoría:', error);
      return null;
    }

    return logEntry.id;
  } catch (error) {
    console.error('Error en logEvent:', error);
    return null;
  }
}

