import { NextRequest, NextResponse } from 'next/server';
import { createServerClient } from '@supabase/auth-helpers-nextjs';
import { cookies } from 'next/headers';
import { getContextForUser, buildSystemPrompt } from '@/ai/context/getContextForUser';
import { getOrCreateConversation, storeMessage } from '@/ai/memory/storeMessage';
import { logEvent } from '@/ai/auditing/logEvent';
import { detectIntent } from '@/ai/intents/detectIntent';
import { executeAction } from '@/ai/intents/executeAction';
import { IntentType } from '@/ai/intents/intentTypes';
import OpenAI from 'openai';

// Inicializar cliente de OpenAI
const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY,
});

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * POST /api/ia/chat
 * Endpoint principal para el chat de IA
 */
export async function POST(req: NextRequest) {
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

    // 1. Verificar autenticación (opcional para clientes, requerido para staff)
    const {
      data: { user },
    } = await supabase.auth.getUser();

    // 2. Obtener datos del request
    const body = await req.json();
    const {
      message,
      restaurant_id,
      table_id,
      conversation_id: existingConversationId,
    } = body;

    if (!message || !restaurant_id) {
      return NextResponse.json(
        { error: 'Faltan parámetros requeridos: message, restaurant_id' },
        { status: 400 }
      );
    }

    // 3. Obtener contexto del usuario
    const context = await getContextForUser(restaurant_id, table_id || null, existingConversationId || null);

    if (!context) {
      return NextResponse.json(
        { error: 'No se pudo obtener el contexto del usuario' },
        { status: 400 }
      );
    }

    // 4. Verificar permisos según el rol
    const { role } = context.userContext;

    // Los clientes solo pueden acceder a su mesa
    if (role === 'customer' && table_id) {
      // Verificar que la mesa pertenece al restaurante
      const { data: table } = await supabase
        .from('tables')
        .select('id, restaurant_id')
        .eq('id', table_id)
        .eq('restaurant_id', restaurant_id)
        .maybeSingle();

      if (!table) {
        return NextResponse.json(
          { error: 'No tienes acceso a esta mesa' },
          { status: 403 }
        );
      }
    }

    // Los admin pueden ver todas las conversaciones
    // Los kitchen/waiter pueden ver conversaciones de su restaurante
    if (role !== 'customer' && !user) {
      return NextResponse.json(
        { error: 'Se requiere autenticación para este rol' },
        { status: 401 }
      );
    }

    // 5. Crear o obtener conversación
    const conversationId = existingConversationId || 
      await getOrCreateConversation(
        restaurant_id,
        table_id || null,
        user?.id || null
      );

    if (!conversationId) {
      return NextResponse.json(
        { error: 'No se pudo crear o obtener la conversación' },
        { status: 500 }
      );
    }

    // 6. Guardar mensaje del usuario
    const userMessageId = await storeMessage({
      conversation_id: conversationId,
      role: 'user',
      content: message,
    });

    if (!userMessageId) {
      console.error('No se pudo guardar el mensaje del usuario');
    }

    // 7. INTENT ENGINE: Detectar intención del usuario
    let detectedIntent = null;
    let actionResult = null;
    let useActionResponse = false;

    try {
      const intentResult = await detectIntent(message, {
        restaurant_id: restaurant_id,
        table_id: table_id || undefined,
        conversation_id: conversationId,
        user_id: user?.id || undefined,
      });

      detectedIntent = intentResult;

      // Si la confianza es alta (>0.7) y no es fallback/greeting, ejecutar acción
      if (
        intentResult.confidence > 0.7 &&
        intentResult.intent !== IntentType.FALLBACK &&
        intentResult.intent !== IntentType.GREETING
      ) {
        actionResult = await executeAction(
          intentResult.intent,
          intentResult.parsedData,
          {
            restaurant_id: restaurant_id,
            table_id: table_id || undefined,
            conversation_id: conversationId,
            user_id: user?.id || undefined,
          }
        );

        // Si la acción se ejecutó exitosamente y tiene mensaje, usar esa respuesta
        if (actionResult.success && actionResult.message && actionResult.actionExecuted) {
          useActionResponse = true;
        }
      }
    } catch (error) {
      console.error('Error en Intent Engine:', error);
      // Continuar con respuesta normal si hay error
    }

    // 8. Construir system prompt
    const systemPrompt = buildSystemPrompt(context);

    // 9. Cargar mensajes recientes para el contexto
    const { loadRecentMessages } = await import('@/ai/memory/loadMessages');
    const recentMessages = await loadRecentMessages(conversationId, 20);

    // 10. Preparar mensajes para OpenAI
    const messages: OpenAI.Chat.Completions.ChatCompletionMessageParam[] = [
      {
        role: 'system',
        content: systemPrompt,
      },
      ...recentMessages.map((msg) => ({
        role: msg.role === 'user' ? 'user' : 'assistant',
        content: msg.content,
      }) as OpenAI.Chat.Completions.ChatCompletionMessageParam),
      {
        role: 'user',
        content: message,
      },
    ];

    // 11. Crear un ReadableStream para la respuesta
    const encoder = new TextEncoder();
    let fullResponse = '';

    const readableStream = new ReadableStream({
      async start(controller) {
        try {
          const startTime = Date.now();
          const model = process.env.OPENAI_MODEL || 'gpt-4o-mini';

          // Si tenemos una respuesta de acción, usarla directamente
          if (useActionResponse && actionResult?.message) {
            fullResponse = actionResult.message;
            
            // Enviar respuesta completa de una vez
            controller.enqueue(encoder.encode(`data: ${JSON.stringify({ content: fullResponse })}\n\n`));
            
            // Guardar respuesta completa
            const assistantMessageId = await storeMessage({
              conversation_id: conversationId,
              role: 'assistant',
              content: fullResponse,
            });

            // Guardar auditoría
            const responseTime = Date.now() - startTime;
            await logEvent({
              conversation_id: conversationId,
              user_id: user?.id || null,
              restaurant_id: restaurant_id,
              table_id: table_id || null,
              input_text: message,
              output_text: fullResponse,
              model_used: model,
              response_time_ms: responseTime,
              metadata: {
                role: role,
                message_count: recentMessages.length + 2,
                intent: detectedIntent?.intent,
                intent_confidence: detectedIntent?.confidence,
                action_executed: actionResult?.actionExecuted,
              },
            });

            // Enviar evento de finalización con metadata de intent
            controller.enqueue(
              encoder.encode(
                `data: ${JSON.stringify({
                  done: true,
                  messageId: assistantMessageId,
                  intent: detectedIntent?.intent,
                  action: actionResult?.actionExecuted ? 'executed' : 'none',
                  data: actionResult?.data,
                })}\n\n`
              )
            );
            controller.close();
            return;
          }

          // Si no hay respuesta de acción, usar modelo normal
          const stream = await openai.chat.completions.create({
            model: model,
            messages: messages,
            stream: true,
            temperature: 0.7,
            max_tokens: 1000,
          });

          for await (const chunk of stream) {
            const content = chunk.choices[0]?.delta?.content || '';
            if (content) {
              fullResponse += content;
              controller.enqueue(encoder.encode(`data: ${JSON.stringify({ content })}\n\n`));
            }
          }

          // Guardar respuesta completa
          const responseTime = Date.now() - startTime;
          const assistantMessageId = await storeMessage({
            conversation_id: conversationId,
            role: 'assistant',
            content: fullResponse,
          });

          // Guardar auditoría
          await logEvent({
            conversation_id: conversationId,
            user_id: user?.id || null,
            restaurant_id: restaurant_id,
            table_id: table_id || null,
            input_text: message,
            output_text: fullResponse,
            model_used: model,
            response_time_ms: responseTime,
            metadata: {
              role: role,
              message_count: recentMessages.length + 2,
              intent: detectedIntent?.intent,
              intent_confidence: detectedIntent?.confidence,
              action_executed: actionResult?.actionExecuted || false,
            },
          });

          // Enviar evento de finalización con metadata de intent
          controller.enqueue(
            encoder.encode(
              `data: ${JSON.stringify({
                done: true,
                messageId: assistantMessageId,
                intent: detectedIntent?.intent,
                action: actionResult?.actionExecuted ? 'executed' : 'none',
                data: actionResult?.data,
              })}\n\n`
            )
          );
          controller.close();
        } catch (error) {
          console.error('Error en streaming:', error);
          controller.error(error);
        }
      },
    });

    return new Response(readableStream, {
      headers: {
        'Content-Type': 'text/event-stream',
        'Cache-Control': 'no-cache',
        'Connection': 'keep-alive',
        'X-Conversation-Id': conversationId,
      },
    });
  } catch (error: any) {
    console.error('Error en /api/ia/chat:', error);
    return NextResponse.json(
      {
        error: 'Error interno del servidor',
        message: error.message || 'Error desconocido',
      },
      { status: 500 }
    );
  }
}

