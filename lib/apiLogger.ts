/**
 * Helper para instrumentar endpoints de Next.js con logging y auditoría
 * 
 * Uso:
 * ```typescript
 * export async function GET(req: NextRequest) {
 *   return withLogging(req, async () => {
 *     // Tu código aquí
 *     return NextResponse.json({ data: 'result' });
 *   });
 * }
 * ```
 */

import { NextRequest, NextResponse } from 'next/server';
import appLogger from './logger';
import { logApiAccess, logAccessDenied, getRequestMetadata } from './audit';
import { getClientIP } from './security';
import { createAlert } from '@/monitoring/alertManager';
import { detectError500Spike, analyzeRequest } from '@/monitoring/anomalyDetector';

/**
 * Contexto de la request para logging
 */
interface RequestContext {
  method: string;
  path: string;
  ip: string;
  user_id?: string | null;
  restaurant_id?: string | null;
  startTime: number;
}

/**
 * Wrapper para instrumentar endpoints con logging y auditoría
 * 
 * @param req - Request de Next.js
 * @param handler - Función handler del endpoint
 * @param options - Opciones adicionales
 */
export async function withLogging<T>(
  req: NextRequest,
  handler: (context: RequestContext) => Promise<NextResponse<T>>,
  options?: {
    requireAuth?: boolean;
    getUserContext?: (req: NextRequest) => Promise<{ user_id?: string | null; restaurant_id?: string | null } | null>;
    logLevel?: 'info' | 'debug';
  }
): Promise<NextResponse<T>> {
  const startTime = Date.now();
  const method = req.method;
  const path = req.nextUrl.pathname;
  const ip = getClientIP(req.headers);
  
  // Analizar request para detectar anomalías (SQL injection, etc.)
  try {
    const body = await req.clone().json().catch(() => null);
    const query = Object.fromEntries(req.nextUrl.searchParams);
    await analyzeRequest(method, path, body, query, undefined, undefined);
  } catch (err) {
    // Ignorar errores de análisis (no crítico)
  }
  
  // Obtener contexto de usuario si está disponible
  let user_id: string | null | undefined = null;
  let restaurant_id: string | null | undefined = null;

  if (options?.getUserContext) {
    try {
      const userContext = await options.getUserContext(req);
      if (userContext) {
        user_id = userContext.user_id;
        restaurant_id = userContext.restaurant_id;
      }
    } catch (error) {
      appLogger.warn('Error obteniendo contexto de usuario para logging', {
        error: error instanceof Error ? error.message : 'Unknown',
        path,
        method,
      });
    }
  }

  const context: RequestContext = {
    method,
    path,
    ip,
    user_id,
    restaurant_id,
    startTime,
  };

  // Log de inicio de request
  appLogger.http(`${method} ${path}`, {
    ip,
    user_id,
    restaurant_id,
    query: Object.fromEntries(req.nextUrl.searchParams),
  });

  try {
    // Ejecutar el handler
    const response = await handler(context);
    
    const duration = Date.now() - startTime;
    const statusCode = response.status;

    // Log de éxito
    if (statusCode >= 200 && statusCode < 300) {
      appLogger.info(`${method} ${path} - ${statusCode}`, {
        ip,
        user_id,
        restaurant_id,
        duration_ms: duration,
        status_code: statusCode,
      });
    } else if (statusCode >= 400 && statusCode < 500) {
      appLogger.warn(`${method} ${path} - ${statusCode}`, {
        ip,
        user_id,
        restaurant_id,
        duration_ms: duration,
        status_code: statusCode,
      });
    } else {
      appLogger.error(`${method} ${path} - ${statusCode}`, {
        ip,
        user_id,
        restaurant_id,
        duration_ms: duration,
        status_code: statusCode,
      });
    }

    // Auditoría en Supabase
    await logApiAccess(
      user_id,
      path,
      method,
      statusCode,
      req.headers,
      {
        restaurant_id,
        duration_ms: duration,
      }
    );

    return response;
  } catch (error) {
    const duration = Date.now() - startTime;
    
    // Log de error
    appLogger.error(`${method} ${path} - Error no manejado`, {
      ip,
      user_id,
      restaurant_id,
      duration_ms: duration,
      error: error instanceof Error ? error.message : 'Unknown error',
      stack: process.env.NODE_ENV === 'development' && error instanceof Error ? error.stack : undefined,
    });

    // Detectar spike de errores 500
    await detectError500Spike(path, restaurant_id || undefined);

    // Crear alerta para error 500
    await createAlert({
      type: 'error_500',
      severity: 'error',
      message: `Error 500 en ${method} ${path}`,
      detail: {
        method,
        path,
        error: error instanceof Error ? error.message : 'Unknown error',
        duration_ms: duration,
        ip,
      },
      restaurant_id: restaurant_id || null,
      user_id: user_id || null,
    });

    // Auditoría del error
    await logApiAccess(
      user_id,
      path,
      method,
      500,
      req.headers,
      {
        restaurant_id,
        duration_ms: duration,
        error: error instanceof Error ? error.message : 'Unknown error',
      }
    );

    // Si es un error de acceso denegado, registrarlo específicamente
    if (error instanceof Error && error.message.includes('access denied')) {
      await logAccessDenied(
        user_id,
        path,
        error.message,
        req.headers,
        { restaurant_id }
      );
    }

    // Retornar respuesta de error
    return NextResponse.json(
      {
        error: 'Error interno del servidor',
        message: process.env.NODE_ENV === 'development' && error instanceof Error
          ? error.message
          : undefined,
      },
      { status: 500 }
    ) as NextResponse<T>;
  }
}

/**
 * Helper para extraer user_id desde Supabase Auth (si está disponible)
 */
export async function getUserFromRequest(req: NextRequest): Promise<{ user_id?: string | null; restaurant_id?: string | null } | null> {
  try {
    // Intentar obtener usuario desde cookies de Supabase
    const cookieStore = req.cookies;
    const accessToken = cookieStore.get('sb-access-token')?.value;
    
    if (!accessToken) {
      return null;
    }

    // Si tienes un helper de auth, úsalo aquí
    // Por ahora retornamos null y el usuario puede implementar su propia lógica
    return null;
  } catch (error) {
    return null;
  }
}

export default withLogging;

