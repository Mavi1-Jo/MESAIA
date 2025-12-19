import { NextRequest, NextResponse } from 'next/server';
import { createServerClient } from '@supabase/auth-helpers-nextjs';
import { cookies } from 'next/headers';
import { transcribeAudio } from '@/ai/audio/transcribe';
import { getOrCreateConversation } from '@/ai/memory/storeMessage';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 60; // 60 segundos máximo para procesar audio

/**
 * POST /api/audio/transcribe
 * Transcribe audio a texto usando Whisper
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

    // 2. Obtener datos del FormData
    const formData = await req.formData();
    const audioFile = formData.get('audio') as File | null;
    const restaurantId = formData.get('restaurant_id') as string | null;
    const tableId = formData.get('table_id') as string | null;
    const conversationId = formData.get('conversation_id') as string | null;

    // Validaciones básicas
    if (!audioFile) {
      return NextResponse.json(
        { error: 'No se proporcionó archivo de audio' },
        { status: 400 }
      );
    }

    if (!restaurantId) {
      return NextResponse.json(
        { error: 'Falta restaurant_id' },
        { status: 400 }
      );
    }

    // 3. Validar formato de audio
    const fileType = audioFile.type || '';
    const fileName = audioFile.name || '';
    const extension = fileName.split('.').pop()?.toLowerCase();
    
    const allowedTypes = ['audio/mpeg', 'audio/mp3', 'audio/webm', 'audio/webm;codecs=opus'];
    const allowedExtensions = ['mp3', 'webm'];
    
    const isValidType = allowedTypes.some(type => fileType.includes(type.split('/')[1]));
    const isValidExtension = extension && allowedExtensions.includes(extension);
    
    if (!isValidType && !isValidExtension) {
      return NextResponse.json(
        { error: 'Formato de audio no soportado. Solo se permiten MP3 o WebM' },
        { status: 400 }
      );
    }

    // 4. Validar tamaño (máximo 5MB, aproximadamente 30 segundos)
    const maxSizeBytes = 5 * 1024 * 1024; // 5MB
    if (audioFile.size > maxSizeBytes) {
      return NextResponse.json(
        { error: 'El archivo de audio es demasiado grande. Máximo 30 segundos (5MB)' },
        { status: 400 }
      );
    }

    // 5. Verificar permisos: clientes solo pueden usar audio para su mesa
    if (tableId) {
      const { data: table, error: tableError } = await supabase
        .from('tables')
        .select('id, restaurant_id')
        .eq('id', tableId)
        .eq('restaurant_id', restaurantId)
        .maybeSingle();

      if (tableError || !table) {
        return NextResponse.json(
          { error: 'No tienes acceso a esta mesa' },
          { status: 403 }
        );
      }
    }

    // 6. Crear o obtener conversación
    const finalConversationId = conversationId || 
      await getOrCreateConversation(
        restaurantId,
        tableId || null,
        user?.id || null
      );

    if (!finalConversationId) {
      return NextResponse.json(
        { error: 'No se pudo crear o obtener la conversación' },
        { status: 500 }
      );
    }

    // 7. Opcional: Subir audio a Supabase Storage (solo si es necesario)
    // Por ahora lo omitimos para ahorrar espacio, pero se puede activar después
    let audioStorageUrl: string | null = null;
    
    // Si quieres guardar el audio, descomenta esto:
    /*
    try {
      const audioBuffer = await audioFile.arrayBuffer();
      const filePath = `audio/${restaurantId}/${finalConversationId}/${Date.now()}.${extension || 'webm'}`;
      
      const { data: uploadData, error: uploadError } = await supabase
        .storage
        .from('audio-files')
        .upload(filePath, audioBuffer, {
          contentType: audioFile.type || 'audio/webm',
          upsert: false,
        });

      if (!uploadError && uploadData) {
        const { data: urlData } = supabase
          .storage
          .from('audio-files')
          .getPublicUrl(filePath);
        
        audioStorageUrl = urlData.publicUrl;
      }
    } catch (storageError) {
      console.warn('No se pudo subir audio a storage (continuando sin guardar):', storageError);
    }
    */

    // 8. Transcribir audio
    const result = await transcribeAudio({
      audioFile,
      conversationId: finalConversationId,
      restaurantId,
      tableId: tableId || null,
      userId: user?.id || null,
    });

    // 9. Retornar resultado
    return NextResponse.json({
      text: result.text,
      conversation_id: finalConversationId,
      message_id: result.messageId,
      audio_url: audioStorageUrl,
    });
  } catch (error: any) {
    console.error('Error en /api/audio/transcribe:', error);
    return NextResponse.json(
      {
        error: 'Error al transcribir audio',
        message: error.message || 'Error desconocido',
      },
      { status: 500 }
    );
  }
}

