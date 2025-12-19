import { NextResponse } from 'next/server';
import { supabaseServer } from '@/lib/supabaseServer';
import { generarConciliacion } from '@/lib/conciliacion';

/**
 * Endpoint para generar conciliación diaria
 * POST /api/conciliacion/generar
 */
export async function POST(req) {
  try {
    const body = await req.json();
    const { restaurant_id, fecha } = body;

    if (!restaurant_id) {
      return NextResponse.json(
        { error: 'Se requiere restaurant_id' },
        { status: 400 }
      );
    }

    const supabase = supabaseServer;
    const conciliacion = await generarConciliacion(supabase, restaurant_id, fecha);

    return NextResponse.json({
      ok: true,
      conciliacion,
    });
  } catch (error) {
    console.error('Error generando conciliación:', error);
    return NextResponse.json(
      { error: error.message || 'Error generando conciliación' },
      { status: 500 }
    );
  }
}

/**
 * Endpoint para obtener conciliación del día
 * GET /api/conciliacion/generar?restaurant_id=X&fecha=YYYY-MM-DD
 */
export async function GET(req) {
  try {
    const { searchParams } = new URL(req.url);
    const restaurant_id = searchParams.get('restaurant_id');
    const fecha = searchParams.get('fecha');

    if (!restaurant_id) {
      return NextResponse.json(
        { error: 'Se requiere restaurant_id' },
        { status: 400 }
      );
    }

    const supabase = supabaseServer;
    const fechaInicio = fecha ? `${fecha}T00:00:00.000Z` : null;
    const fechaFin = fecha ? `${fecha}T23:59:59.999Z` : null;

    let query = supabase
      .from('conciliacion_diaria')
      .select('*')
      .eq('restaurant_id', restaurant_id);

    if (fecha) {
      query = query.eq('fecha', fecha);
    } else {
      // Si no hay fecha, obtener la más reciente
      query = query.order('fecha', { ascending: false }).limit(1);
    }

    const { data, error } = await query.maybeSingle();

    if (error) {
      console.error('Error obteniendo conciliación:', error);
      throw error;
    }

    return NextResponse.json({
      ok: true,
      conciliacion: data,
    });
  } catch (error) {
    console.error('Error obteniendo conciliación:', error);
    return NextResponse.json(
      { error: error.message || 'Error obteniendo conciliación' },
      { status: 500 }
    );
  }
}

