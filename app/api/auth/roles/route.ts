import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { getCurrentUser, getCurrentUserRoles } from '@/auth/getUserRole';
import { supabaseServer } from '@/lib/supabaseServer';

/**
 * GET /api/auth/roles
 * Obtiene los roles y permisos del usuario actual
 */
export async function GET(req: NextRequest) {
  try {
    const user = await getCurrentUser();

    if (!user) {
      return NextResponse.json(
        { error: 'Unauthorized' },
        { status: 401 }
      );
    }

    // Obtener roles del usuario
    const roles = await getCurrentUserRoles();

    // Obtener permisos de esos roles
    const supabase = supabaseServer;
    const { data: permissions, error } = await supabase
      .from('role_permissions')
      .select('permission_code, permission:permissions(name, description)')
      .in('role_code', roles);

    if (error) {
      console.error('Error obteniendo permisos:', error);
    }

    // Obtener información de los roles
    const { data: rolesInfo, error: rolesError } = await supabase
      .from('roles')
      .select('code, name, description')
      .in('code', roles);

    if (rolesError) {
      console.error('Error obteniendo información de roles:', rolesError);
    }

    return NextResponse.json({
      success: true,
      user: {
        id: user.id,
        email: user.email,
      },
      roles: rolesInfo || [],
      permissions: permissions?.map((p: any) => ({
        code: p.permission_code,
        name: Array.isArray(p.permission) ? p.permission[0]?.name : p.permission?.name,
        description: Array.isArray(p.permission) ? p.permission[0]?.description : p.permission?.description,
      })) || [],
    });
  } catch (error: any) {
    console.error('Error en /api/auth/roles:', error);
    return NextResponse.json(
      { error: 'Error al obtener roles y permisos' },
      { status: 500 }
    );
  }
}

