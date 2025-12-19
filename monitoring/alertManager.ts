/**
 * Alert Manager Centralizado
 * 
 * Gestiona todas las alertas del sistema:
 * - Crea alertas con diferentes severidades
 * - Envía emails automáticos para alertas críticas
 * - Registra alertas en la base de datos (system_alerts)
 * - Integra con el sistema de logging
 */

import { supabaseServer } from '@/lib/supabaseServer';
import appLogger from '@/lib/logger';
import { sendAlertEmail } from './emailAlerts';

/**
 * Tipos de alerta
 */
export type AlertType =
  | 'error_500'
  | 'payment_failure'
  | 'rate_limit'
  | 'sql_injection'
  | 'anomaly_detected'
  | 'health_check_failed'
  | 'database_error'
  | 'api_timeout'
  | 'ia_model_error'
  | 'qr_system_error'
  | 'stock_alert'
  | 'security_breach'
  | string; // Permitir tipos personalizados

/**
 * Niveles de severidad
 */
export type AlertSeverity = 'info' | 'warn' | 'error' | 'critical';

/**
 * Interfaz para crear una alerta
 */
export interface CreateAlertParams {
  type: AlertType;
  severity: AlertSeverity;
  message: string;
  detail?: Record<string, any>;
  restaurant_id?: string | null;
  user_id?: string | null;
  metadata?: Record<string, any>;
}

/**
 * Configuración de alertas
 */
const ALERT_CONFIG = {
  // Severidad mínima para enviar email automático
  MIN_SEVERITY_FOR_EMAIL: (process.env.ALERT_MIN_SEVERITY || 'error') as AlertSeverity,
  
  // Severidades ordenadas por importancia
  SEVERITY_ORDER: {
    info: 0,
    warn: 1,
    error: 2,
    critical: 3,
  },
};

/**
 * Verifica si una severidad es suficiente para enviar email
 */
function shouldSendEmail(severity: AlertSeverity): boolean {
  const severityOrder = ALERT_CONFIG.SEVERITY_ORDER[severity];
  const minSeverityOrder = ALERT_CONFIG.SEVERITY_ORDER[ALERT_CONFIG.MIN_SEVERITY_FOR_EMAIL];
  return severityOrder >= minSeverityOrder;
}

/**
 * Crea una alerta en el sistema
 * 
 * @param params - Parámetros de la alerta
 * @returns ID de la alerta creada o null si falla
 */
export async function createAlert(params: CreateAlertParams): Promise<string | null> {
  try {
    const supabase = supabaseServer;

    // Insertar alerta en la base de datos
    const { data, error } = await supabase
      .from('system_alerts')
      .insert({
        type: params.type,
        severity: params.severity,
        message: params.message,
        detail: params.detail || {},
        restaurant_id: params.restaurant_id || null,
        user_id: params.user_id || null,
        metadata: params.metadata || {},
        resolved: false,
      })
      .select('id')
      .single();

    if (error) {
      appLogger.error('Error creando alerta en base de datos', {
        error: error.message,
        type: params.type,
        severity: params.severity,
      });
      return null;
    }

    const alertId = data.id;

    // Log local
    appLogger[params.severity === 'critical' || params.severity === 'error' ? 'error' : 'warn'](
      `Alerta creada: ${params.type} - ${params.message}`,
      {
        alert_id: alertId,
        type: params.type,
        severity: params.severity,
        restaurant_id: params.restaurant_id,
        user_id: params.user_id,
        detail: params.detail,
      }
    );

    // Enviar email si la severidad es suficiente
    if (shouldSendEmail(params.severity)) {
      await sendCriticalAlert(params);
    } else {
      // Solo registrar para alertas menores
      await sendWarningAlert(params);
    }

    return alertId;
  } catch (error) {
    appLogger.error('Excepción al crear alerta', {
      error: error instanceof Error ? error.message : 'Unknown error',
      type: params.type,
      severity: params.severity,
    });
    return null;
  }
}

/**
 * Envía una alerta crítica por email
 * 
 * @param params - Parámetros de la alerta
 */
export async function sendCriticalAlert(params: CreateAlertParams): Promise<void> {
  try {
    const subject = `Alerta ${params.severity.toUpperCase()}: ${params.type}`;
    
    let message = `${params.message}\n\n`;
    message += `Tipo: ${params.type}\n`;
    message += `Severidad: ${params.severity}\n`;
    
    if (params.restaurant_id) {
      message += `Restaurante ID: ${params.restaurant_id}\n`;
    }
    
    if (params.user_id) {
      message += `Usuario ID: ${params.user_id}\n`;
    }
    
    if (params.detail && Object.keys(params.detail).length > 0) {
      message += `\nDetalles:\n${JSON.stringify(params.detail, null, 2)}\n`;
    }

    const htmlMessage = `
      <h2>Alerta ${params.severity.toUpperCase()}</h2>
      <p><strong>Tipo:</strong> ${params.type}</p>
      <p><strong>Mensaje:</strong> ${params.message}</p>
      ${params.restaurant_id ? `<p><strong>Restaurante ID:</strong> ${params.restaurant_id}</p>` : ''}
      ${params.user_id ? `<p><strong>Usuario ID:</strong> ${params.user_id}</p>` : ''}
      ${params.detail && Object.keys(params.detail).length > 0 
        ? `<pre>${JSON.stringify(params.detail, null, 2)}</pre>` 
        : ''}
    `;

    await sendAlertEmail(subject, message, htmlMessage, params.severity);
  } catch (error) {
    appLogger.error('Error enviando alerta crítica por email', {
      error: error instanceof Error ? error.message : 'Unknown error',
      type: params.type,
    });
  }
}

/**
 * Registra una alerta de advertencia (solo logging, sin email)
 * 
 * @param params - Parámetros de la alerta
 */
export async function sendWarningAlert(params: CreateAlertParams): Promise<void> {
  appLogger.warn(`Alerta de advertencia: ${params.type}`, {
    message: params.message,
    severity: params.severity,
    restaurant_id: params.restaurant_id,
    user_id: params.user_id,
    detail: params.detail,
  });
}

/**
 * Registra una alerta en la base de datos
 * 
 * @param params - Parámetros de la alerta
 * @returns ID de la alerta o null si falla
 */
export async function logAlertInDatabase(params: CreateAlertParams): Promise<string | null> {
  try {
    const supabase = supabaseServer;

    const { data, error } = await supabase
      .from('system_alerts')
      .insert({
        type: params.type,
        severity: params.severity,
        message: params.message,
        detail: params.detail || {},
        restaurant_id: params.restaurant_id || null,
        user_id: params.user_id || null,
        metadata: params.metadata || {},
        resolved: false,
      })
      .select('id')
      .single();

    if (error) {
      appLogger.error('Error registrando alerta en base de datos', {
        error: error.message,
        type: params.type,
      });
      return null;
    }

    return data.id;
  } catch (error) {
    appLogger.error('Excepción al registrar alerta en base de datos', {
      error: error instanceof Error ? error.message : 'Unknown error',
      type: params.type,
    });
    return null;
  }
}

/**
 * Marca una alerta como resuelta
 * 
 * @param alertId - ID de la alerta
 * @param resolvedBy - ID del usuario que resuelve (opcional)
 */
export async function resolveAlert(alertId: string, resolvedBy?: string): Promise<boolean> {
  try {
    const supabase = supabaseServer;

    const { error } = await supabase
      .from('system_alerts')
      .update({
        resolved: true,
        resolved_at: new Date().toISOString(),
        resolved_by: resolvedBy || null,
      })
      .eq('id', alertId);

    if (error) {
      appLogger.error('Error resolviendo alerta', {
        error: error.message,
        alert_id: alertId,
      });
      return false;
    }

    appLogger.info('Alerta resuelta', {
      alert_id: alertId,
      resolved_by: resolvedBy,
    });

    return true;
  } catch (error) {
    appLogger.error('Excepción al resolver alerta', {
      error: error instanceof Error ? error.message : 'Unknown error',
      alert_id: alertId,
    });
    return false;
  }
}

/**
 * Obtiene alertas no resueltas
 * 
 * @param options - Opciones de filtrado
 */
export async function getUnresolvedAlerts(options?: {
  severity?: AlertSeverity;
  type?: AlertType;
  restaurant_id?: string;
  limit?: number;
}): Promise<any[]> {
  try {
    const supabase = supabaseServer;

    let query = supabase
      .from('system_alerts')
      .select('*')
      .eq('resolved', false)
      .order('created_at', { ascending: false });

    if (options?.severity) {
      query = query.eq('severity', options.severity);
    }

    if (options?.type) {
      query = query.eq('type', options.type);
    }

    if (options?.restaurant_id) {
      query = query.eq('restaurant_id', options.restaurant_id);
    }

    if (options?.limit) {
      query = query.limit(options.limit);
    }

    const { data, error } = await query;

    if (error) {
      appLogger.error('Error obteniendo alertas no resueltas', {
        error: error.message,
      });
      return [];
    }

    return data || [];
  } catch (error) {
    appLogger.error('Excepción al obtener alertas no resueltas', {
      error: error instanceof Error ? error.message : 'Unknown error',
    });
    return [];
  }
}

export default {
  createAlert,
  sendCriticalAlert,
  sendWarningAlert,
  logAlertInDatabase,
  resolveAlert,
  getUnresolvedAlerts,
};

