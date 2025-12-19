import { getUserRole } from './getUserRole';
import { supabaseServer } from '@/lib/supabaseServer';

/**
 * Verifica si un usuario tiene un permiso específico
 * Busca los roles del usuario y luego los permisos asignados a esos roles
 * @param userId - ID del usuario (UUID de auth.users)
 * @param permissionCode - Código del permiso a verificar (ej: 'view_admin_panel', 'manage_menu')
 * @returns true si el usuario tiene el permiso, false en caso contrario
 */
export async function checkPermission(
  userId: string,
  permissionCode: string
): Promise<boolean> {
  try {
    // 1. Obtener roles del usuario
    const userRoles = await getUserRole(userId);

    if (userRoles.length === 0) {
      return false;
    }

    // 2. Buscar permisos asignados a esos roles
    const supabase = supabaseServer;

    const { data: rolePermissions, error } = await supabase
      .from('role_permissions')
      .select('permission_code')
      .in('role_code', userRoles)
      .eq('permission_code', permissionCode);

    if (error) {
      console.error('Error verificando permisos:', error);
      return false;
    }

    // Si hay al menos un resultado, el usuario tiene el permiso
    return (rolePermissions?.length || 0) > 0;
  } catch (error) {
    console.error('Error en checkPermission:', error);
    return false;
  }
}

/**
 * Verifica si el usuario autenticado actual tiene un permiso específico
 * @param permissionCode - Código del permiso a verificar
 * @returns true si el usuario tiene el permiso, false en caso contrario
 */
export async function checkCurrentUserPermission(
  permissionCode: string
): Promise<boolean> {
  try {
    const { getCurrentUser } = await import('./getUserRole');
    const user = await getCurrentUser();

    if (!user) {
      return false;
    }

    return await checkPermission(user.id, permissionCode);
  } catch (error) {
    console.error('Error en checkCurrentUserPermission:', error);
    return false;
  }
}

/**
 * Verifica si el usuario tiene alguno de los permisos especificados
 * Útil para casos donde se requiere uno de varios permisos
 */
export async function checkAnyPermission(
  userId: string,
  permissionCodes: string[]
): Promise<boolean> {
  for (const code of permissionCodes) {
    if (await checkPermission(userId, code)) {
      return true;
    }
  }
  return false;
}

/**
 * Verifica si el usuario tiene todos los permisos especificados
 * Útil para casos donde se requieren múltiples permisos
 */
export async function checkAllPermissions(
  userId: string,
  permissionCodes: string[]
): Promise<boolean> {
  for (const code of permissionCodes) {
    if (!(await checkPermission(userId, code))) {
      return false;
    }
  }
  return true;
}

