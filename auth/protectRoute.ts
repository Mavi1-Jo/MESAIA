import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { getCurrentUser } from './getUserRole';
import { checkPermission } from './checkPermission';

/**
 * Middleware para proteger rutas API basado en permisos
 * 
 * Uso:
 * export async function GET(req: NextRequest) {
 *   return protectRoute(req, 'view_admin_panel', async (user) => {
 *     // Tu lógica aquí, user ya está autenticado y tiene el permiso
 *     return NextResponse.json({ data: '...' });
 *   });
 * }
 * 
 * @param req - Request de Next.js
 * @param requiredPermission - Código del permiso requerido
 * @param handler - Función que maneja la request si el usuario tiene permiso
 * @returns NextResponse con 401/403 si no tiene acceso, o el resultado del handler
 */
export async function protectRoute(
  req: NextRequest,
  requiredPermission: string,
  handler: (user: { id: string; email?: string }, req: NextRequest) => Promise<NextResponse>
): Promise<NextResponse> {
  try {
    // 1. Verificar que el usuario esté autenticado
    const user = await getCurrentUser();

    if (!user) {
      return NextResponse.json(
        {
          error: 'Unauthorized',
          message: 'Debes iniciar sesión para acceder a este recurso'
        },
        { status: 401 }
      );
    }

    // 2. Verificar que el usuario tenga el permiso requerido
    const hasPermission = await checkPermission(user.id, requiredPermission);

    if (!hasPermission) {
      return NextResponse.json(
        {
          error: 'Forbidden',
          message: `No tienes permiso para realizar esta acción. Se requiere: ${requiredPermission}`
        },
        { status: 403 }
      );
    }

    // 3. Ejecutar el handler si todo está bien
    return await handler(user, req);
  } catch (error) {
    console.error('Error en protectRoute:', error);
    return NextResponse.json(
      {
        error: 'Internal Server Error',
        message: 'Error al verificar permisos'
      },
      { status: 500 }
    );
  }
}

/**
 * Protege una ruta requiriendo cualquiera de los permisos especificados
 */
export async function protectRouteAny(
  req: NextRequest,
  requiredPermissions: string[],
  handler: (user: { id: string; email?: string }, req: NextRequest) => Promise<NextResponse>
): Promise<NextResponse> {
  try {
    const user = await getCurrentUser();

    if (!user) {
      return NextResponse.json(
        {
          error: 'Unauthorized',
          message: 'Debes iniciar sesión para acceder a este recurso'
        },
        { status: 401 }
      );
    }

    const { checkAnyPermission } = await import('./checkPermission');
    const hasPermission = await checkAnyPermission(user.id, requiredPermissions);

    if (!hasPermission) {
      return NextResponse.json(
        {
          error: 'Forbidden',
          message: `No tienes permiso para realizar esta acción. Se requiere uno de: ${requiredPermissions.join(', ')}`
        },
        { status: 403 }
      );
    }

    return await handler(user, req);
  } catch (error) {
    console.error('Error en protectRouteAny:', error);
    return NextResponse.json(
      {
        error: 'Internal Server Error',
        message: 'Error al verificar permisos'
      },
      { status: 500 }
    );
  }
}

/**
 * Protege una ruta requiriendo todos los permisos especificados
 */
export async function protectRouteAll(
  req: NextRequest,
  requiredPermissions: string[],
  handler: (user: { id: string; email?: string }, req: NextRequest) => Promise<NextResponse>
): Promise<NextResponse> {
  try {
    const user = await getCurrentUser();

    if (!user) {
      return NextResponse.json(
        {
          error: 'Unauthorized',
          message: 'Debes iniciar sesión para acceder a este recurso'
        },
        { status: 401 }
      );
    }

    const { checkAllPermissions } = await import('./checkPermission');
    const hasPermission = await checkAllPermissions(user.id, requiredPermissions);

    if (!hasPermission) {
      return NextResponse.json(
        {
          error: 'Forbidden',
          message: `No tienes permiso para realizar esta acción. Se requieren todos: ${requiredPermissions.join(', ')}`
        },
        { status: 403 }
      );
    }

    return await handler(user, req);
  } catch (error) {
    console.error('Error en protectRouteAll:', error);
    return NextResponse.json(
      {
        error: 'Internal Server Error',
        message: 'Error al verificar permisos'
      },
      { status: 500 }
    );
  }
}

