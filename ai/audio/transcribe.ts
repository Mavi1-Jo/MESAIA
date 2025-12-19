import OpenAI from 'openai';
import { supabaseServer } from '@/lib/supabaseServer';
import { storeMessage } from '@/ai/memory/storeMessage';
import { logEvent } from '@/ai/auditing/logEvent';

const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY,
});

export interface TranscribeOptions {
  audioFile: File | Blob;
  conversationId: string;
  restaurantId: string;
  tableId?: string | null;
  userId?: string | null;
}

export interface TranscribeResult {
  text: string;
  messageId: string | null;
  auditLogId: string | null;
}

/**
 * Transcribe audio usando Whisper de OpenAI
 * Guarda la transcripción en conversation_messages y registra auditoría
 */
export async function transcribeAudio(
  options: TranscribeOptions
): Promise<TranscribeResult> {
  const startTime = Date.now();

  try {
    // 1. Validar que el archivo sea válido
    if (!options.audioFile || options.audioFile.size === 0) {
      throw new Error('Archivo de audio vacío o inválido');
    }

    // 2. Validar formato (solo mp3 o webm)
    const fileType = options.audioFile.type || '';
    const allowedTypes = ['audio/mpeg', 'audio/mp3', 'audio/webm', 'audio/webm;codecs=opus'];
    
    if (!allowedTypes.some(type => fileType.includes(type.split('/')[1]))) {
      // Verificar también por extensión si no hay tipo MIME
      const fileName = (options.audioFile as any).name || '';
      const extension = fileName.split('.').pop()?.toLowerCase();
      
      if (extension && !['mp3', 'webm'].includes(extension)) {
        throw new Error('Formato de audio no soportado. Solo se permiten MP3 o WebM');
      }
    }

    // 3. Validar duración (máximo 30 segundos)
    // Nota: No podemos verificar la duración exacta sin procesar el audio,
    // pero limitamos el tamaño del archivo como aproximación
    // Un audio de 30 segundos en WebM/MP3 suele ser < 1MB
    const maxSizeBytes = 5 * 1024 * 1024; // 5MB como límite seguro
    if (options.audioFile.size > maxSizeBytes) {
      throw new Error('El archivo de audio es demasiado grande. Máximo 30 segundos');
    }

    // 4. Convertir el archivo a formato que OpenAI acepta
    const audioBuffer = await options.audioFile.arrayBuffer();
    const audioFile = new File(
      [audioBuffer],
      options.audioFile instanceof File ? options.audioFile.name : 'audio.webm',
      { type: options.audioFile.type || 'audio/webm' }
    );

    // 5. Llamar a Whisper API
    const transcription = await openai.audio.transcriptions.create({
      file: audioFile,
      model: 'whisper-1',
      language: 'es', // Español por defecto, pero Whisper detecta automáticamente
    });

    const transcribedText = transcription.text.trim();

    if (!transcribedText) {
      throw new Error('No se pudo transcribir el audio. El audio podría estar vacío o ser inaudible');
    }

    // 6. Guardar mensaje en conversation_messages
    const messageId = await storeMessage({
      conversation_id: options.conversationId,
      role: 'user',
      content: transcribedText,
      metadata: {
        source: 'audio',
        audio_format: fileType || 'unknown',
        audio_size_bytes: options.audioFile.size,
      },
    });

    // 7. Registrar auditoría
    const responseTime = Date.now() - startTime;
    const auditLogId = await logEvent({
      conversation_id: options.conversationId,
      user_id: options.userId || null,
      restaurant_id: options.restaurantId,
      table_id: options.tableId || null,
      input_text: '[AUDIO]', // Marcamos que fue audio
      output_text: transcribedText,
      model_used: 'whisper-1',
      response_time_ms: responseTime,
      metadata: {
        operation: 'transcribe',
        audio_format: fileType || 'unknown',
        audio_size_bytes: options.audioFile.size,
      },
    });

    return {
      text: transcribedText,
      messageId,
      auditLogId,
    };
  } catch (error: any) {
    console.error('Error en transcribeAudio:', error);
    throw error;
  }
}

