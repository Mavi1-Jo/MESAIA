import { NextRequest, NextResponse } from 'next/server';
import { validateAdminEnvVars } from '@/lib/adminAuth';
import { withLogging } from '@/lib/apiLogger';
import { supabaseServer } from '@/lib/supabaseServer';

/**
 * GET /api/admin/alerts
 * 
 * Obtiene las últimas 300 alertas del sistema
 * Requiere autenticación de administrador
 */
export async function GET(req: NextRequest) {
  return withLogging<any>(req, async (context) => {
    // Validar que el usuario tenga permisos de administrador
    // (Esto debería estar en el middleware, pero por ahora lo validamos aquí)
    const apiKey = req.headers.get('x-api-key');
    const adminApiKey = process.env.ADMIN_API_KEY;

    if (!adminApiKey || apiKey !== adminApiKey) {
      return NextResponse.json(
        { error: 'No autorizado' },
        { status: 401 }
      );
    }

    try {
      const supabase = supabaseServer;

      // Obtener las últimas 300 alertas
      const { data: alerts, error } = await supabase
        .from('system_alerts')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(300);

      if (error) {
        return NextResponse.json(
          { error: 'Error obteniendo alertas', detail: error.message },
          { status: 500 }
        );
      }

      return NextResponse.json({
        alerts: alerts || [],
        count: alerts?.length || 0,
      });
    } catch (error) {
      return NextResponse.json(
        {
          error: 'Error interno',
          detail: error instanceof Error ? error.message : 'Unknown error',
        },
        { status: 500 }
      );
    }
  });
}

