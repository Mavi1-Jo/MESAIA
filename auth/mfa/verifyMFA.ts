import { supabaseServer } from '@/lib/supabaseServer';
import speakeasy from 'speakeasy';

/**
 * Verifica un código TOTP para un usuario
 * @param userId - ID del usuario
 * @param token - Código de 6 dígitos del autenticador
 * @returns true si el código es válido, false en caso contrario
 */
export async function verifyMFA(userId: string, token: string): Promise<boolean> {
  try {
    // 1. Obtener el secreto del usuario
    const supabase = supabaseServer;

    const { data: mfaData, error } = await supabase
      .from('users_mfa')
      .select('mfa_secret')
      .eq('user_id', userId)
      .maybeSingle();

    if (error || !mfaData || !mfaData.mfa_secret) {
      console.error('Error obteniendo secreto MFA:', error);
      return false;
    }

    // 2. Verificar el token
    const verified = speakeasy.totp.verify({
      secret: mfaData.mfa_secret,
      encoding: 'base32',
      token: token,
      window: 2, // Permite tokens de ±2 períodos (60 segundos cada uno)
    });

    return verified === true;
  } catch (error) {
    console.error('Error en verifyMFA:', error);
    return false;
  }
}

/**
 * Verifica si un usuario tiene MFA habilitado
 * @param userId - ID del usuario
 * @returns true si MFA está habilitado, false en caso contrario
 */
export async function isMFAEnabled(userId: string): Promise<boolean> {
  try {
    const supabase = supabaseServer;

    const { data, error } = await supabase
      .from('users_mfa')
      .select('mfa_enabled')
      .eq('user_id', userId)
      .maybeSingle();

    if (error) {
      console.error('Error verificando estado MFA:', error);
      return false;
    }

    return data?.mfa_enabled || false;
  } catch (error) {
    console.error('Error en isMFAEnabled:', error);
    return false;
  }
}

/**
 * Verifica si un rol requiere MFA obligatorio
 * @param roleCodes - Array de códigos de roles
 * @returns true si alguno de los roles requiere MFA
 */
export function requiresMFA(roleCodes: string[]): boolean {
  // Roles que requieren MFA obligatorio
  const mfaRequiredRoles = ['owner', 'admin'];
  return roleCodes.some(role => mfaRequiredRoles.includes(role));
}

/**
 * Verifica si un usuario debe tener MFA habilitado según su rol
 * @param userId - ID del usuario
 * @returns true si el rol del usuario requiere MFA
 */
export async function shouldRequireMFA(userId: string): Promise<boolean> {
  try {
    const { getUserRole } = await import('../getUserRole');
    const roles = await getUserRole(userId);
    return requiresMFA(roles);
  } catch (error) {
    console.error('Error en shouldRequireMFA:', error);
    return false;
  }
}

