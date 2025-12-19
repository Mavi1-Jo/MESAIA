'use client';

import { useState, useCallback, useRef } from 'react';

export interface Message {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: Date;
  intent?: string;
  action?: string;
  data?: any;
}

export interface UseMesaIAReturn {
  messages: Message[];
  isLoading: boolean;
  error: string | null;
  conversationId: string | null;
  sendMessage: (message: string) => Promise<void>;
  clearMessages: () => void;
}

export interface UseMesaIAOptions {
  restaurantId: string;
  tableId?: string;
  conversationId?: string;
}

/**
 * Hook para interactuar con Mesa IA
 */
export function useMesaIA(options: UseMesaIAOptions): UseMesaIAReturn {
  const { restaurantId, tableId, conversationId: initialConversationId } = options;

  const [messages, setMessages] = useState<Message[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [conversationId, setConversationId] = useState<string | null>(initialConversationId || null);
  const abortControllerRef = useRef<AbortController | null>(null);

  const sendMessage = useCallback(async (message: string) => {
    if (!message.trim() || isLoading) {
      return;
    }

    setIsLoading(true);
    setError(null);

    // Agregar mensaje del usuario inmediatamente
    const userMessage: Message = {
      id: `user-${Date.now()}`,
      role: 'user',
      content: message,
      timestamp: new Date(),
    };

    setMessages((prev) => [...prev, userMessage]);

    // Crear mensaje de asistente vacío para mostrar mientras carga
    const assistantMessageId = `assistant-${Date.now()}`;
    const assistantMessage: Message = {
      id: assistantMessageId,
      role: 'assistant',
      content: '',
      timestamp: new Date(),
    };

    setMessages((prev) => [...prev, assistantMessage]);

    try {
      // Cancelar request anterior si existe
      if (abortControllerRef.current) {
        abortControllerRef.current.abort();
      }

      abortControllerRef.current = new AbortController();

      const response = await fetch('/api/ia/chat', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          message,
          restaurant_id: restaurantId,
          table_id: tableId || null,
          conversation_id: conversationId,
        }),
        signal: abortControllerRef.current.signal,
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({ error: 'Error desconocido' }));
        throw new Error(errorData.error || `Error ${response.status}`);
      }

      // Obtener conversation_id del header si existe
      const newConversationId = response.headers.get('X-Conversation-Id');
      if (newConversationId && !conversationId) {
        setConversationId(newConversationId);
      }

      // Leer stream
      const reader = response.body?.getReader();
      const decoder = new TextDecoder();

      if (!reader) {
        throw new Error('No se pudo leer la respuesta');
      }

      let buffer = '';

      while (true) {
        const { done, value } = await reader.read();

        if (done) {
          break;
        }

        buffer += decoder.decode(value, { stream: true });

        // Procesar líneas completas
        const lines = buffer.split('\n');
        buffer = lines.pop() || ''; // Guardar línea incompleta

        for (const line of lines) {
          if (line.trim() && line.startsWith('data: ')) {
            try {
              const jsonStr = line.slice(6).trim();
              if (jsonStr === '[DONE]') {
                setIsLoading(false);
                continue;
              }
              
              const data = JSON.parse(jsonStr);

              if (data.content) {
                // Actualizar mensaje del asistente con nuevo contenido
                setMessages((prev) =>
                  prev.map((msg) =>
                    msg.id === assistantMessageId
                      ? { ...msg, content: msg.content + data.content }
                      : msg
                  )
                );
              }

              if (data.done) {
                setIsLoading(false);
                if (data.messageId) {
                  // Opcional: actualizar ID del mensaje con el ID real de la BD
                }
                
                // Actualizar mensaje con metadata de intent/action
                if (data.intent || data.action || data.data) {
                  setMessages((prev) =>
                    prev.map((msg) =>
                      msg.id === assistantMessageId
                        ? {
                            ...msg,
                            intent: data.intent,
                            action: data.action,
                            data: data.data,
                          }
                        : msg
                    )
                  );
                }
              }
            } catch (e) {
              // Ignorar errores de parsing en líneas vacías o mal formadas
              if (line.trim() && !line.startsWith(':')) {
                console.error('Error parseando datos del stream:', e, line);
              }
            }
          }
        }
      }
      
      setIsLoading(false);
    } catch (err: any) {
      if (err.name === 'AbortError') {
        // Request cancelado, no hacer nada
        return;
      }

      console.error('Error enviando mensaje:', err);
      setError(err.message || 'Error al enviar mensaje');

      // Remover mensaje del asistente vacío
      setMessages((prev) => prev.filter((msg) => msg.id !== assistantMessageId));

      setIsLoading(false);
    }
  }, [restaurantId, tableId, conversationId, isLoading]);

  const clearMessages = useCallback(() => {
    setMessages([]);
    setError(null);
    setConversationId(null);
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
    }
  }, []);

  return {
    messages,
    isLoading,
    error,
    conversationId,
    sendMessage,
    clearMessages,
  };
}

