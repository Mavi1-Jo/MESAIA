import { NextResponse } from 'next/server';

/**
 * Middleware de seguridad para rutas de notificaciones
 * 
 * Protege las rutas /notificaciones/* para que solo usuarios autenticados
 * con roles del restaurante puedan acceder.
 * 
 * IMPORTANTE: Este middleware es básico. En producción deberías:
 * 1. Verificar autenticación real con Supabase Auth
 * 2. Validar roles específicos (cocina, mesero, admin)
 * 3. Verificar que el usuario pertenece al restaurante correcto
 */
export function middleware(request) {
  const { pathname } = request.nextUrl;

  // Solo aplicar a rutas de notificaciones
  if (!pathname.startsWith('/notificaciones')) {
    return NextResponse.next();
  }

  // Por ahora, permitimos acceso pero en producción deberías:
  // 1. Verificar token de sesión
  // 2. Verificar que el usuario tiene rol válido
  // 3. Redirigir a login si no está autenticado

  // Ejemplo de verificación (comentado para desarrollo):
  /*
  const token = request.cookies.get('sb-access-token');
  
  if (!token) {
    return NextResponse.redirect(new URL('/login', request.url));
  }

  // Verificar rol del usuario
  const userRole = await verifyUserRole(token);
  const allowedRoles = ['owner', 'manager', 'staff'];
  
  if (!allowedRoles.includes(userRole)) {
    return NextResponse.json(
      { error: 'No tienes permiso para acceder a esta página' },
      { status: 403 }
    );
  }
  */

  // Por ahora, permitir acceso (desarrollo)
  // TODO: Implementar verificación real de autenticación
  return NextResponse.next();
}

export const config = {
  matcher: [
    '/notificaciones/:path*',
    '/api/admin/:path*',
  ],
};


