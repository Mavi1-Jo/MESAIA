import { supabaseServer } from '@/lib/supabaseServer';
import { cookies } from 'next/headers';
import { createServerClient } from '@supabase/auth-helpers-nextjs';

/**
 * Obtiene los roles de un usuario desde la tabla users_roles
 * @param userId - ID del usuario (UUID de auth.users)
 * @returns Array de códigos de roles (ej: ['owner', 'admin', 'manager'])
 */
export async function getUserRole(userId: string): Promise<string[]> {
  try {
    const supabase = supabaseServer;
    
    // Consultar roles del usuario desde users_roles
    const { data: userRoles, error } = await supabase
      .from('users_roles')
      .select('role_code')
      .eq('user_id', userId);

    if (error) {
      console.error('Error obteniendo roles del usuario:', error);
      return [];
    }

    // Extraer los códigos de roles
    return userRoles?.map((ur: any) => ur.role_code) || [];
  } catch (error) {
    console.error('Error en getUserRole:', error);
    return [];
  }
}

/**
 * Obtiene los roles del usuario autenticado actual desde las cookies
 * Útil para usar en API routes y Server Components
 */
export async function getCurrentUserRoles(): Promise<string[]> {
  try {
    const cookieStore = cookies();
    
    const supabase = createServerClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
      {
        cookies: {
          get(name: string) {
            return cookieStore.get(name)?.value;
          },
        },
      }
    );

    const { data: { user }, error: userError } = await supabase.auth.getUser();

    if (userError || !user) {
      return [];
    }

    return await getUserRole(user.id);
  } catch (error) {
    console.error('Error en getCurrentUserRoles:', error);
    return [];
  }
}

/**
 * Obtiene el usuario autenticado actual
 * Útil para usar en API routes
 */
export async function getCurrentUser() {
  try {
    const cookieStore = cookies();
    
    const supabase = createServerClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
      {
        cookies: {
          get(name: string) {
            return cookieStore.get(name)?.value;
          },
        },
      }
    );

    const { data: { user }, error } = await supabase.auth.getUser();

    if (error || !user) {
      return null;
    }

    return user;
  } catch (error) {
    console.error('Error en getCurrentUser:', error);
    return null;
  }
}

