import OpenAI from 'openai';
import { IntentType, ParsedData, IntentDetectionResult } from './intentTypes';
import { supabaseServer } from '@/lib/supabaseServer';

const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY,
});

/**
 * Detecta la intención del usuario a partir de su mensaje
 * @param userText Texto del usuario
 * @param context Contexto adicional (restaurant_id, table_id, etc.)
 * @returns Resultado de la detección de intención
 */
export async function detectIntent(
  userText: string,
  context: {
    restaurant_id: string;
    table_id?: string;
    conversation_id?: string;
    user_id?: string;
  }
): Promise<IntentDetectionResult> {
  try {
    // Construir prompt para clasificación
    const systemPrompt = `Eres un clasificador de intenciones para un sistema de restaurante.
Analiza el mensaje del usuario y determina su intención principal.

Intenciones posibles:
- ask_menu: El usuario quiere ver el menú o información sobre platos disponibles
- ask_ingredients: El usuario pregunta sobre ingredientes de un plato específico
- ask_time: El usuario pregunta sobre tiempo de espera o preparación
- create_order: El usuario quiere agregar un plato a su pedido
- modify_order: El usuario quiere modificar un pedido existente (cambiar cantidad, notas, etc.)
- cancel_order: El usuario quiere cancelar un item o pedido completo
- ask_status: El usuario pregunta sobre el estado de su pedido
- ask_bill: El usuario quiere ver la cuenta o el total
- pay: El usuario quiere pagar
- reservation: El usuario quiere hacer una reserva
- complaint: El usuario tiene una queja o reclamo
- greeting: Saludo o conversación casual
- fallback: No se puede determinar una intención clara

Responde SOLO con un JSON válido en este formato:
{
  "intent": "nombre_de_la_intencion",
  "confidence": 0.95,
  "parsedData": {
    "item_id": "uuid-si-aplica",
    "item_name": "nombre-del-plato-si-aplica",
    "quantity": 2,
    "notes": "sin cebolla",
    "reservation_date": "2024-12-25",
    "reservation_time": "20:00",
    "party_size": 4,
    "customer_name": "Juan Pérez",
    "customer_phone": "+56912345678",
    "order_id": "uuid-del-pedido",
    "amount": 15000
  }
}

IMPORTANTE:
- confidence debe ser entre 0.0 y 1.0
- Solo incluye en parsedData los campos que sean relevantes para la intención detectada
- Si detectas create_order, intenta extraer item_name, quantity y notes si están presentes
- Si detectas reservation, intenta extraer fecha, hora, cantidad de personas
- Si no estás seguro, usa fallback con confidence bajo`;

    const completion = await openai.chat.completions.create({
      model: 'gpt-4o-mini',
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: userText },
      ],
      temperature: 0.3,
      max_tokens: 500,
      response_format: { type: 'json_object' },
    });

    const responseText = completion.choices[0]?.message?.content || '{}';
    const parsed = JSON.parse(responseText);

    // Validar y normalizar el resultado
    const intent = Object.values(IntentType).includes(parsed.intent as IntentType)
      ? (parsed.intent as IntentType)
      : IntentType.FALLBACK;

    const confidence = Math.max(0, Math.min(1, parsed.confidence || 0.5));
    const parsedData: ParsedData = parsed.parsedData || {};

    // Si hay item_name pero no item_id, intentar buscar el item en el menú
    if (parsedData.item_name && !parsedData.item_id && context.restaurant_id) {
      const itemId = await findMenuItemByName(
        parsedData.item_name,
        context.restaurant_id
      );
      if (itemId) {
        parsedData.item_id = itemId;
      }
    }

    const result: IntentDetectionResult = {
      intent,
      confidence,
      parsedData,
    };

    // Registrar en intent_events
    await logIntentEvent({
      restaurant_id: context.restaurant_id,
      table_id: context.table_id || null,
      conversation_id: context.conversation_id || null,
      user_id: context.user_id || null,
      user_text: userText,
      detected_intent: intent,
      confidence,
      parsed_data: parsedData,
    });

    return result;
  } catch (error) {
    console.error('Error detectando intención:', error);
    
    // En caso de error, retornar fallback
    return {
      intent: IntentType.FALLBACK,
      confidence: 0.0,
      parsedData: {},
    };
  }
}

/**
 * Busca un item del menú por nombre
 */
async function findMenuItemByName(
  itemName: string,
  restaurantId: string
): Promise<string | null> {
  try {
    const supabase = supabaseServer;
    const { data } = await supabase
      .from('menu_items')
      .select('id')
      .eq('restaurant_id', restaurantId)
      .ilike('name', `%${itemName}%`)
      .eq('is_available', true)
      .limit(1)
      .maybeSingle();

    return data?.id || null;
  } catch (error) {
    console.error('Error buscando item del menú:', error);
    return null;
  }
}

/**
 * Registra un evento de detección de intención
 */
async function logIntentEvent(event: {
  restaurant_id: string;
  table_id: string | null;
  conversation_id: string | null;
  user_id: string | null;
  user_text: string;
  detected_intent: IntentType;
  confidence: number;
  parsed_data: ParsedData;
}): Promise<void> {
  try {
    const supabase = supabaseServer;
    await supabase.from('intent_events').insert({
      restaurant_id: event.restaurant_id,
      table_id: event.table_id,
      conversation_id: event.conversation_id,
      user_id: event.user_id,
      user_text: event.user_text,
      detected_intent: event.detected_intent,
      confidence: event.confidence,
      parsed_data: event.parsed_data,
      action_executed: false,
      created_at: new Date().toISOString(),
    });
  } catch (error) {
    console.error('Error registrando intent event:', error);
    // No lanzar error, solo loguear
  }
}

