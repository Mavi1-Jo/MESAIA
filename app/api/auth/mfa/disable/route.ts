import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { protectRoute } from '@/auth/protectRoute';
import { disableMFA } from '@/auth/mfa/setupMFA';

/**
 * POST /api/auth/mfa/disable
 * Deshabilita MFA para el usuario actual
 */
export async function POST(req: NextRequest) {
  // Nota: Si no existe el permiso 'manage_security', puedes usar 'view_admin_panel' temporalmente
  return protectRoute(req, 'view_admin_panel', async (user) => {
    try {
      await disableMFA(user.id);

      return NextResponse.json({
        success: true,
        message: 'MFA deshabilitado correctamente',
      });
    } catch (error: any) {
      console.error('Error deshabilitando MFA:', error);
      return NextResponse.json(
        { error: 'Error al deshabilitar MFA', message: error.message },
        { status: 500 }
      );
    }
  });
}

