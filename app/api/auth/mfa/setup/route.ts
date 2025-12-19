import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { protectRoute } from '@/auth/protectRoute';
import { setupMFA } from '@/auth/mfa/setupMFA';
import { getCurrentUser } from '@/auth/getUserRole';

/**
 * POST /api/auth/mfa/setup
 * Genera un secreto TOTP y QR code para configurar MFA
 */
export async function POST(req: NextRequest) {
  // Nota: Si no existe el permiso 'manage_security', puedes usar 'view_admin_panel' temporalmente
  // o crear el permiso en la base de datos
  return protectRoute(req, 'view_admin_panel', async (user) => {
    try {
      if (!user.email) {
        return NextResponse.json(
          { error: 'Email del usuario no disponible' },
          { status: 400 }
        );
      }

      const result = await setupMFA(user.id, user.email);

      return NextResponse.json({
        success: true,
        secret: result.secret,
        qrCode: result.qrCode,
        otpauthUrl: result.otpauthUrl,
      });
    } catch (error: any) {
      console.error('Error en setup MFA:', error);
      return NextResponse.json(
        { error: 'Error al configurar MFA', message: error.message },
        { status: 500 }
      );
    }
  });
}

/**
 * GET /api/auth/mfa/status
 * Obtiene el estado de MFA del usuario actual
 */
export async function GET(req: NextRequest) {
  const user = await getCurrentUser();

  if (!user) {
    return NextResponse.json(
      { error: 'Unauthorized' },
      { status: 401 }
    );
  }

  try {
    const { getMFAStatus } = await import('@/auth/mfa/setupMFA');
    const status = await getMFAStatus(user.id);

    return NextResponse.json({
      success: true,
      ...status,
    });
  } catch (error: any) {
    console.error('Error obteniendo estado MFA:', error);
    return NextResponse.json(
      { error: 'Error al obtener estado MFA' },
      { status: 500 }
    );
  }
}

