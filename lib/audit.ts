/**
 * Módulo de Auditoría para Supabase
 * 
 * Permite registrar eventos de auditoría en tiempo real en la tabla audit_logs
 * de Supabase. Todos los eventos se registran con información contextual
 * y se sanitizan automáticamente para evitar exponer información sensible.
 */

import { createClient } from '@supabase/supabase-js';
import appLogger from './logger';

// Cliente de Supabase para auditoría (usa service role para garantizar escritura)
let auditClient: ReturnType<typeof createClient> | null = null;

/**
 * Obtiene o crea el cliente de Supabase para auditoría
 */
function getAuditClient() {
  if (auditClient) {
    return auditClient;
  }

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!supabaseUrl) {
    appLogger.warn('NEXT_PUBLIC_SUPABASE_URL no configurada, auditoría deshabilitada');
    return null;
  }

  // Intentar usar service role key si está disponible (más confiable)
  if (serviceRoleKey) {
    auditClient = createClient(supabaseUrl, serviceRoleKey, {
      auth: {
        autoRefreshToken: false,
        persistSession: false,
      },
    });
  } else {
    // Fallback a anon key (menos confiable, pero funciona)
    const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    if (!anonKey) {
      appLogger.warn('No hay claves de Supabase configuradas, auditoría deshabilitada');
      return null;
    }
    auditClient = createClient(supabaseUrl, anonKey);
  }

  return auditClient;
}

/**
 * Niveles de severidad para eventos de auditoría
 */
export type AuditSeverity = 'low' | 'medium' | 'high' | 'critical';

/**
 * Tipos de acciones comunes
 */
export type AuditAction =
  | 'login'
  | 'logout'
  | 'login_failed'
  | 'access_denied'
  | 'create_order'
  | 'update_order'
  | 'cancel_order'
  | 'create_payment'
  | 'update_payment'
  | 'create_reservation'
  | 'update_reservation'
  | 'cancel_reservation'
  | 'update_menu_item'
  | 'update_stock'
  | 'update_table'
  | 'admin_action'
  | 'api_access'
  | 'error'
  | 'security_alert'
  | string; // Permitir acciones personalizadas

/**
 * Interfaz para eventos de auditoría
 */
export interface AuditEvent {
  user_id?: string | null;
  restaurant_id?: string | null;
  action: AuditAction;
  details?: Record<string, any>;
  severity?: AuditSeverity;
  ip_address?: string | null;
  user_agent?: string | null;
  metadata?: Record<string, any>;
}

/**
 * Sanitiza los detalles del evento para evitar exponer información sensible
 */
function sanitizeAuditDetails(details: any): any {
  if (!details || typeof details !== 'object') {
    return details;
  }

  const SENSITIVE_KEYS = [
    'password',
    'token',
    'api_key',
    'secret',
    'authorization',
    'cookie',
    'service_role_key',
    'admin_api_key',
    'flow_secret_key',
    'access_token',
    'refresh_token',
    'private_key',
  ];

  if (Array.isArray(details)) {
    return details.map(item => sanitizeAuditDetails(item));
  }

  const sanitized: any = {};
  for (const [key, value] of Object.entries(details)) {
    const lowerKey = key.toLowerCase();
    
    if (SENSITIVE_KEYS.some(sk => lowerKey.includes(sk.toLowerCase()))) {
      sanitized[key] = '[REDACTED]';
    } else if (typeof value === 'object' && value !== null) {
      sanitized[key] = sanitizeAuditDetails(value);
    } else {
      sanitized[key] = value;
    }
  }

  return sanitized;
}

/**
 * Registra un evento de auditoría en Supabase
 * 
 * @param user_id - ID del usuario (opcional)
 * @param action - Acción realizada
 * @param details - Detalles del evento (se sanitizan automáticamente)
 * @param severity - Nivel de severidad (default: 'medium')
 * @param additionalData - Datos adicionales (restaurant_id, ip_address, etc.)
 * 
 * @returns Promise<boolean> - true si se registró exitosamente
 */
export async function logAudit(
  user_id: string | null | undefined,
  action: AuditAction,
  details?: Record<string, any>,
  severity: AuditSeverity = 'medium',
  additionalData?: {
    restaurant_id?: string | null;
    ip_address?: string | null;
    user_agent?: string | null;
    metadata?: Record<string, any>;
  }
): Promise<boolean> {
  try {
    const client = getAuditClient();
    if (!client) {
      // Si no hay cliente, al menos loguear localmente
      appLogger.warn('Auditoría deshabilitada: cliente de Supabase no disponible', {
        action,
        user_id,
        severity,
      });
      return false;
    }

    // Sanitizar detalles
    const sanitizedDetails = details ? sanitizeAuditDetails(details) : null;

    // Preparar el evento
    const auditEvent: AuditEvent = {
      user_id: user_id || null,
      restaurant_id: additionalData?.restaurant_id || null,
      action,
      details: sanitizedDetails,
      severity,
      ip_address: additionalData?.ip_address || null,
      user_agent: additionalData?.user_agent || null,
      metadata: additionalData?.metadata ? sanitizeAuditDetails(additionalData.metadata) : null,
    };

    // Intentar insertar en Supabase
    const { error } = await (client
      .from('audit_logs') as any)
      .insert({
        user_id: auditEvent.user_id,
        restaurant_id: auditEvent.restaurant_id,
        action: auditEvent.action,
        details: auditEvent.details || {},
        severity: auditEvent.severity,
        ip_address: auditEvent.ip_address,
        user_agent: auditEvent.user_agent,
        metadata: auditEvent.metadata || {},
        created_at: new Date().toISOString(),
      });

    if (error) {
      appLogger.error('Error registrando evento de auditoría en Supabase', {
        error: error.message,
        action,
        user_id,
      });
      return false;
    }

    // También loguear localmente para trazabilidad
    appLogger.info(`Audit: ${action}`, {
      user_id,
      restaurant_id: auditEvent.restaurant_id,
      severity,
      details: sanitizedDetails,
    });

    return true;
  } catch (error) {
    appLogger.error('Excepción al registrar evento de auditoría', {
      error: error instanceof Error ? error.message : 'Unknown error',
      action,
      user_id,
    });
    return false;
  }
}

/**
 * Helper para obtener IP y User-Agent desde headers de Next.js
 */
export function getRequestMetadata(headers: Headers): {
  ip_address: string | null;
  user_agent: string | null;
} {
  // Obtener IP
  const xForwardedFor = headers.get('x-forwarded-for');
  const ip = xForwardedFor
    ? xForwardedFor.split(',')[0].trim()
    : headers.get('x-real-ip') || null;

  // Obtener User-Agent
  const userAgent = headers.get('user-agent') || null;

  return {
    ip_address: ip,
    user_agent: userAgent,
  };
}

/**
 * Helper para registrar acceso a endpoints
 */
export async function logApiAccess(
  user_id: string | null | undefined,
  endpoint: string,
  method: string,
  statusCode: number,
  headers: Headers,
  additionalData?: {
    restaurant_id?: string | null;
    duration_ms?: number;
    error?: string;
  }
): Promise<void> {
  const { ip_address, user_agent } = getRequestMetadata(headers);
  
  // Determinar severidad basada en el código de estado
  let severity: AuditSeverity = 'low';
  if (statusCode >= 500) {
    severity = 'critical';
  } else if (statusCode >= 400) {
    severity = 'high';
  } else if (statusCode >= 300) {
    severity = 'medium';
  }

  await logAudit(
    user_id,
    'api_access',
    {
      endpoint,
      method,
      status_code: statusCode,
      duration_ms: additionalData?.duration_ms,
      error: additionalData?.error,
    },
    severity,
    {
      restaurant_id: additionalData?.restaurant_id,
      ip_address,
      user_agent,
    }
  );
}

/**
 * Helper para registrar acceso denegado
 */
export async function logAccessDenied(
  user_id: string | null | undefined,
  resource: string,
  reason: string,
  headers: Headers,
  additionalData?: {
    restaurant_id?: string | null;
  }
): Promise<void> {
  const { ip_address, user_agent } = getRequestMetadata(headers);

  await logAudit(
    user_id,
    'access_denied',
    {
      resource,
      reason,
    },
    'high',
    {
      restaurant_id: additionalData?.restaurant_id,
      ip_address,
      user_agent,
    }
  );
}

export default {
  logAudit,
  logApiAccess,
  logAccessDenied,
  getRequestMetadata,
};

