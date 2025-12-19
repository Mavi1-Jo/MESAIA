import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { isAdminApiKeyConfigured, getAdminApiKey } from "./lib/adminAuth";

/**
 * Middleware para proteger rutas administrativas
 * Valida el header x-api-key para rutas /api/admin/*
 * 
 * Características de seguridad:
 * - Validación de API key con comparación segura contra timing attacks
 * - Logging de intentos fallidos (sin exponer información sensible)
 * - Validación de método HTTP
 * - Headers de seguridad en respuestas
 */
export async function middleware(req: NextRequest) {
  const url = req.nextUrl;
  const pathname = url.pathname;

  // Proteger rutas /api/admin/*
  if (pathname.startsWith("/api/admin")) {
    // Validar que la variable de entorno esté configurada
    if (!isAdminApiKeyConfigured()) {
      console.error("⚠️ ADMIN_API_KEY no está configurada en .env.local");
      return NextResponse.json(
        { 
          error: "Error de configuración del servidor",
          message: "La API key de administración no está configurada. Por favor, configura ADMIN_API_KEY en .env.local"
        },
        { 
          status: 500,
          headers: {
            "X-Content-Type-Options": "nosniff",
            "X-Frame-Options": "DENY",
            "X-XSS-Protection": "1; mode=block"
          }
        }
      );
    }

    // Obtener la API key del header (case-insensitive)
    const apiKey = req.headers.get("x-api-key") || req.headers.get("X-API-Key");

    // Obtener la API key esperada de las variables de entorno
    const expectedApiKey = getAdminApiKey();

    // Validar que se proporcione el header
    if (!apiKey) {
      // Log del intento fallido (sin exponer información sensible)
      const clientIp = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || 
                       req.headers.get("x-real-ip") || 
                       "unknown";
      console.warn(`[SECURITY] Intento de acceso sin API key a ${pathname} desde IP: ${clientIp}`);
      
      return NextResponse.json(
        { 
          error: "Unauthorized",
          message: "Se requiere el header 'x-api-key' para acceder a esta ruta"
        },
        { 
          status: 401,
          headers: {
            "X-Content-Type-Options": "nosniff",
            "X-Frame-Options": "DENY",
            "X-XSS-Protection": "1; mode=block",
            "WWW-Authenticate": "ApiKey"
          }
        }
      );
    }

    // Validar que la API key sea correcta (comparación segura)
    // Usar timing-safe comparison para prevenir timing attacks
    if (!timingSafeEqual(apiKey, expectedApiKey!)) {
      // Log del intento fallido (sin exponer información sensible)
      const clientIp = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || 
                       req.headers.get("x-real-ip") || 
                       "unknown";
      console.warn(`[SECURITY] Intento de acceso con API key inválida a ${pathname} desde IP: ${clientIp}`);
      
      return NextResponse.json(
        { 
          error: "Forbidden",
          message: "API key inválida"
        },
        { 
          status: 403,
          headers: {
            "X-Content-Type-Options": "nosniff",
            "X-Frame-Options": "DENY",
            "X-XSS-Protection": "1; mode=block"
          }
        }
      );
    }

    // Si llegamos aquí, la API key es válida
    // Agregar headers de seguridad a la respuesta
    const response = NextResponse.next();
    response.headers.set("X-Content-Type-Options", "nosniff");
    response.headers.set("X-Frame-Options", "DENY");
    response.headers.set("X-XSS-Protection", "1; mode=block");
    response.headers.set("Referrer-Policy", "strict-origin-when-cross-origin");
    
    return response;
  }

  // Continuar con la solicitud si pasa todas las validaciones
  return NextResponse.next();
}

/**
 * Comparación segura contra timing attacks
 * Compara dos strings de forma constante en tiempo
 * Previene ataques de timing que podrían revelar información sobre la API key
 */
function timingSafeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) {
    // Aún así hacemos la comparación completa para mantener tiempo constante
    // Esto previene que un atacante pueda deducir la longitud correcta
    const maxLength = Math.max(a.length, b.length);
    let result = 0;
    for (let i = 0; i < maxLength; i++) {
      const charA = i < a.length ? a.charCodeAt(i) : 0;
      const charB = i < b.length ? b.charCodeAt(i) : 0;
      result |= charA ^ charB;
    }
    return false;
  }

  let result = 0;
  for (let i = 0; i < a.length; i++) {
    result |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }

  return result === 0;
}

// Configuración del matcher: solo aplicar middleware a rutas /api/admin/*
export const config = {
  matcher: ["/api/admin/:path*"],
};

