import { NextRequest, NextResponse } from 'next/server';
import { withLogging } from '@/lib/apiLogger';
import { resolveAlert } from '@/monitoring/alertManager';

/**
 * POST /api/admin/alerts/[alertId]/resolve
 * 
 * Marca una alerta como resuelta
 * Requiere autenticación de administrador
 */
export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ alertId: string }> }
) {
  return withLogging<any>(req, async (context) => {
    // Validar que el usuario tenga permisos de administrador
    const apiKey = req.headers.get('x-api-key');
    const adminApiKey = process.env.ADMIN_API_KEY;

    if (!adminApiKey || apiKey !== adminApiKey) {
      return NextResponse.json(
        { error: 'No autorizado' },
        { status: 401 }
      );
    }

    try {
      const { alertId } = await params;

      if (!alertId) {
        return NextResponse.json(
          { error: 'ID de alerta requerido' },
          { status: 400 }
        );
      }

      const success = await resolveAlert(alertId);

      if (!success) {
        return NextResponse.json(
          { error: 'Error resolviendo alerta' },
          { status: 500 }
        );
      }

      return NextResponse.json({
        success: true,
        message: 'Alerta resuelta exitosamente',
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

