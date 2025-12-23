/**
 * Helper para validar y gestionar la autenticación de rutas administrativas
 * Verifica que ADMIN_API_KEY esté configurada correctamente
 */

/**
 * Valida que la API key de administración esté configurada
 * @returns true si está configurada, false en caso contrario
 */
export function isAdminApiKeyConfigured(): boolean {
  return !!process.env.ADMIN_API_KEY;
}

/**
 * Obtiene la API key de administración
 * @returns La API key o undefined si no está configurada
 */
export function getAdminApiKey(): string | undefined {
  return process.env.ADMIN_API_KEY;
}

/**
 * Valida que todas las variables de entorno necesarias estén configuradas
 * @returns Objeto con el estado de cada variable
 */
export function validateAdminEnvVars() {
  const adminApiKey = process.env.ADMIN_API_KEY;
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  const supabaseServiceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  return {
    ADMIN_API_KEY: {
      configured: !!adminApiKey,
      length: adminApiKey?.length || 0,
      message: adminApiKey 
        ? "Configurada correctamente" 
        : "⚠️ ADMIN_API_KEY no está configurada en .env.local"
    },
    NEXT_PUBLIC_SUPABASE_URL: {
      configured: !!supabaseUrl,
      message: supabaseUrl 
        ? "Configurada correctamente" 
        : "⚠️ NEXT_PUBLIC_SUPABASE_URL no está configurada"
    },
    NEXT_PUBLIC_SUPABASE_ANON_KEY: {
      configured: !!supabaseAnonKey,
      message: supabaseAnonKey 
        ? "Configurada correctamente" 
        : "⚠️ NEXT_PUBLIC_SUPABASE_ANON_KEY no está configurada"
    },
    SUPABASE_SERVICE_ROLE_KEY: {
      configured: !!supabaseServiceRoleKey,
      message: supabaseServiceRoleKey 
        ? "Configurada correctamente" 
        : "⚠️ SUPABASE_SERVICE_ROLE_KEY no está configurada (opcional pero recomendado)"
    }
    
  };
}

// /lib/adminAuth.ts
export async function checkServiceAuth(request: Request) {
  // You can use a shared secret header 'x-admin-key' or similar
  const adminKey = request.headers.get("x-api-key");
  if (!adminKey || adminKey !== process.env.ADMIN_API_KEY) {
    throw new Error("unauthorized");
  }
  return true;
}

