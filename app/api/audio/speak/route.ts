import { NextRequest, NextResponse } from 'next/server';
import { createServerClient } from '@supabase/auth-helpers-nextjs';
import { cookies } from 'next/headers';
import { speakText } from '@/ai/audio/speak';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 30; // 30 segundos máximo para generar audio

/**
 * POST /api/audio/speak
 * Convierte texto a voz usando TTS de OpenAI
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

    // 1. Verificar autenticación (opcional para clientes)
    const {
      data: { user },
    } = await supabase.auth.getUser();

    // 2. Obtener datos del request
    const body = await req.json();
    const {
      text,
      restaurant_id,
      table_id,
      conversation_id,
      voice,
    } = body;

    // Validaciones
    if (!text || !text.trim()) {
      return NextResponse.json(
        { error: 'Falta el texto a convertir' },
        { status: 400 }
      );
    }

    if (!restaurant_id) {
      return NextResponse.json(
        { error: 'Falta restaurant_id' },
        { status: 400 }
      );
    }

    // Validar longitud del texto
    if (text.length > 4000) {
      return NextResponse.json(
        { error: 'El texto es demasiado largo. Máximo 4000 caracteres' },
        { status: 400 }
      );
    }

    // 3. Verificar permisos: clientes solo pueden usar TTS para su mesa
    if (table_id) {
      const { data: table, error: tableError } = await supabase
        .from('tables')
        .select('id, restaurant_id')
        .eq('id', table_id)
        .eq('restaurant_id', restaurant_id)
        .maybeSingle();

      if (tableError || !table) {
        return NextResponse.json(
          { error: 'No tienes acceso a esta mesa' },
          { status: 403 }
        );
      }
    }

    // 4. Validar voz (si se proporciona)
    const validVoices = ['alloy', 'echo', 'fable', 'onyx', 'nova', 'shimmer'];
    const selectedVoice = voice && validVoices.includes(voice) 
      ? voice as 'alloy' | 'echo' | 'fable' | 'onyx' | 'nova' | 'shimmer'
      : undefined;

    // 5. Generar audio
    const result = await speakText({
      text: text.trim(),
      conversationId: conversation_id || null,
      restaurantId: restaurant_id,
      tableId: table_id || null,
      userId: user?.id || null,
      voice: selectedVoice,
    });

    // 6. Retornar audio en Base64
    return NextResponse.json({
      audio_base64: result.audioBase64,
      format: 'mp3',
      conversation_id: conversation_id || null,
    });
  } catch (error: any) {
    console.error('Error en /api/audio/speak:', error);
    return NextResponse.json(
      {
        error: 'Error al generar audio',
        message: error.message || 'Error desconocido',
      },
      { status: 500 }
    );
  }
}

