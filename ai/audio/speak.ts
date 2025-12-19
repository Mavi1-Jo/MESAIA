import OpenAI from 'openai';
import { logEvent } from '@/ai/auditing/logEvent';

const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY,
});

export interface SpeakOptions {
  text: string;
  conversationId?: string | null;
  restaurantId: string;
  tableId?: string | null;
  userId?: string | null;
  voice?: 'alloy' | 'echo' | 'fable' | 'onyx' | 'nova' | 'shimmer';
}

export interface SpeakResult {
  audioBase64: string;
  audioUrl?: string;
  auditLogId: string | null;
}

/**
 * Convierte texto a voz usando TTS de OpenAI (gpt-4o-mini-tts)
 * Retorna el audio en Base64
 */
export async function speakText(options: SpeakOptions): Promise<SpeakResult> {
  const startTime = Date.now();

  try {
    // 1. Validar texto
    const text = options.text.trim();
    if (!text) {
      throw new Error('El texto no puede estar vacío');
    }

    // 2. Validar longitud (máximo 4000 caracteres para TTS)
    if (text.length > 4000) {
      throw new Error('El texto es demasiado largo. Máximo 4000 caracteres');
    }

    // 3. Llamar a TTS API
    const voice = options.voice || 'nova'; // Voz por defecto: 'nova' (femenina, natural)
    const model = 'tts-1'; // Modelo estándar de TTS (más rápido y económico)
    // Alternativa: 'tts-1-hd' para mejor calidad (más lento y costoso)

    const response = await openai.audio.speech.create({
      model: model,
      voice: voice,
      input: text,
      response_format: 'mp3', // Formato de salida
    });

    // 4. Convertir respuesta a Base64
    const arrayBuffer = await response.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);
    const audioBase64 = buffer.toString('base64');

    // 5. Registrar auditoría
    const responseTime = Date.now() - startTime;
    const auditLogId = await logEvent({
      conversation_id: options.conversationId || null,
      user_id: options.userId || null,
      restaurant_id: options.restaurantId,
      table_id: options.tableId || null,
      input_text: text,
      output_text: '[AUDIO_TTS]', // Marcamos que fue generación de audio
      model_used: `${model}-${voice}`,
      response_time_ms: responseTime,
      metadata: {
        operation: 'text_to_speech',
        text_length: text.length,
        voice: voice,
        audio_format: 'mp3',
        audio_size_bytes: buffer.length,
      },
    });

    return {
      audioBase64,
      auditLogId,
    };
  } catch (error: any) {
    console.error('Error en speakText:', error);
    throw error;
  }
}

