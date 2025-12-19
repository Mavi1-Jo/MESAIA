import { supabaseServer } from '@/lib/supabaseServer';
import speakeasy from 'speakeasy';
import QRCode from 'qrcode';

/**
 * Genera un secreto TOTP para un usuario y devuelve el QR code para Google Authenticator
 * @param userId - ID del usuario (UUID de auth.users)
 * @param userEmail - Email del usuario (para el label del QR)
 * @returns Objeto con secret, qrCode (data URL) y otpauthUrl
 */
export async function setupMFA(
  userId: string,
  userEmail: string
): Promise<{
  secret: string;
  qrCode: string;
  otpauthUrl: string;
}> {
  try {
    // 1. Generar secreto TOTP
    const secret = speakeasy.generateSecret({
      name: `MESA IA (${userEmail})`,
      issuer: 'MESA IA',
      length: 32,
    });

    if (!secret.base32) {
      throw new Error('Error generando secreto TOTP');
    }

    // 2. Generar URL para QR code
    const otpauthUrl = secret.otpauth_url;
    if (!otpauthUrl) {
      throw new Error('Error generando URL OTP');
    }

    // 3. Generar QR code como data URL
    const qrCode = await QRCode.toDataURL(otpauthUrl);

    // 4. Guardar el secreto en la base de datos (encriptado o en una tabla segura)
    // Por ahora lo guardamos en una columna mfa_secret en auth.users o en una tabla users_mfa
    const supabase = supabaseServer;

    // Guardar el secreto en la tabla users_mfa
    const { error: updateError } = await supabase
      .from('users_mfa')
      .upsert({
        user_id: userId,
        mfa_secret: secret.base32,
        mfa_enabled: false, // Se habilita después de verificar el primer código
        created_at: new Date().toISOString(),
      }, {
        onConflict: 'user_id'
      });

    // Si la tabla no existe, lanzar error informativo
    if (updateError) {
      console.error('Error guardando secreto MFA:', updateError);
      // Nota: Asegúrate de ejecutar el script SQL fase3_step15_users_mfa.sql en Supabase
      throw new Error('Error al guardar secreto MFA. Verifica que la tabla users_mfa exista.');
    }

    return {
      secret: secret.base32,
      qrCode,
      otpauthUrl,
    };
  } catch (error) {
    console.error('Error en setupMFA:', error);
    throw error;
  }
}

/**
 * Habilita MFA para un usuario después de verificar el código
 * @param userId - ID del usuario
 * @param verified - Si el código fue verificado correctamente
 */
export async function enableMFA(userId: string, verified: boolean): Promise<void> {
  try {
    const supabase = supabaseServer;

    if (verified) {
      // Habilitar MFA en la base de datos
      const { error } = await supabase
        .from('users_mfa')
        .update({
          mfa_enabled: true,
          enabled_at: new Date().toISOString(),
        })
        .eq('user_id', userId);

      if (error) {
        console.error('Error habilitando MFA:', error);
        throw error;
      }
    }
  } catch (error) {
    console.error('Error en enableMFA:', error);
    throw error;
  }
}

/**
 * Deshabilita MFA para un usuario
 * @param userId - ID del usuario
 */
export async function disableMFA(userId: string): Promise<void> {
  try {
    const supabase = supabaseServer;

    const { error } = await supabase
      .from('users_mfa')
      .update({
        mfa_enabled: false,
        mfa_secret: null,
        disabled_at: new Date().toISOString(),
      })
      .eq('user_id', userId);

    if (error) {
      console.error('Error deshabilitando MFA:', error);
      throw error;
    }
  } catch (error) {
    console.error('Error en disableMFA:', error);
    throw error;
  }
}

/**
 * Obtiene el estado de MFA de un usuario
 */
export async function getMFAStatus(userId: string): Promise<{
  mfa_enabled: boolean;
  has_secret: boolean;
}> {
  try {
    const supabase = supabaseServer;

    const { data, error } = await supabase
      .from('users_mfa')
      .select('mfa_enabled, mfa_secret')
      .eq('user_id', userId)
      .maybeSingle();

    if (error && error.code !== 'PGRST116') { // PGRST116 = no rows returned
      console.error('Error obteniendo estado MFA:', error);
      return { mfa_enabled: false, has_secret: false };
    }

    return {
      mfa_enabled: data?.mfa_enabled || false,
      has_secret: !!data?.mfa_secret,
    };
  } catch (error) {
    console.error('Error en getMFAStatus:', error);
    return { mfa_enabled: false, has_secret: false };
  }
}

