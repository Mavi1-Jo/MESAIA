import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { protectRoute } from '@/auth/protectRoute';
import { verifyMFA } from '@/auth/mfa/verifyMFA';
import { enableMFA } from '@/auth/mfa/setupMFA';

/**
 * POST /api/auth/mfa/verify
 * Verifica un código TOTP y habilita MFA si es la primera vez
 * Body: { token: string, enable?: boolean }
 */
export async function POST(req: NextRequest) {
  // Nota: Si no existe el permiso 'manage_security', puedes usar 'view_admin_panel' temporalmente
  return protectRoute(req, 'view_admin_panel', async (user) => {
    try {
      const body = await req.json();
      const { token, enable } = body;

      if (!token || typeof token !== 'string') {
        return NextResponse.json(
          { error: 'Se requiere un código de verificación' },
          { status: 400 }
        );
      }

      const isValid = await verifyMFA(user.id, token);

      if (!isValid) {
        return NextResponse.json(
          { error: 'Código inválido', verified: false },
          { status: 400 }
        );
      }

      // Si se solicita habilitar MFA y el código es válido
      if (enable === true) {
        await enableMFA(user.id, true);
      }

      return NextResponse.json({
        success: true,
        verified: true,
        message: enable ? 'MFA habilitado correctamente' : 'Código verificado',
      });
    } catch (error: any) {
      console.error('Error verificando MFA:', error);
      return NextResponse.json(
        { error: 'Error al verificar código MFA', message: error.message },
        { status: 500 }
      );
    }
  });
}

