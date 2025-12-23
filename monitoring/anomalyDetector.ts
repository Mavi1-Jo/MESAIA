/**
 * Detector de Anomalías
 * 
 * Detecta patrones anómalos en el sistema usando:
 * - Ventanas deslizantes (sliding window)
 * - Conteo y thresholds configurables
 * - Aprendizaje temporal básico
 * 
 * Detecta:
 * - Aumento súbito de errores 500
 * - Fallos repetidos en pagos
 * - Usuario haciendo +20 peticiones en 1 minuto
 * - Cambios anormales en respuesta del modelo IA
 * - Intentos de SQL Injection o payloads sospechosos
 */

import { supabaseServer } from '@/lib/supabaseServer';
import appLogger from '@/lib/logger';
import { createAlert, AlertType } from './alertManager';

/**
 * Configuración de thresholds para detección de anomalías
 */
const ANOMALY_THRESHOLDS = {
  // Errores 500: más de 10 en 5 minutos
  ERROR_500_WINDOW_MS: 5 * 60 * 1000, // 5 minutos
  ERROR_500_THRESHOLD: 10,

  // Fallos de pago: más de 5 en 10 minutos
  PAYMENT_FAILURE_WINDOW_MS: 10 * 60 * 1000, // 10 minutos
  PAYMENT_FAILURE_THRESHOLD: 5,

  // Rate limiting: más de 20 peticiones por usuario en 1 minuto
  RATE_LIMIT_WINDOW_MS: 60 * 1000, // 1 minuto
  RATE_LIMIT_THRESHOLD: 20,

  // Cambios anormales en IA: respuesta muy corta o muy larga
  IA_RESPONSE_MIN_LENGTH: 10,
  IA_RESPONSE_MAX_LENGTH: 5000,
  IA_ERROR_RATE_THRESHOLD: 0.3, // 30% de errores

  // SQL Injection: patrones sospechosos
  SQL_INJECTION_PATTERNS: [
    /(\b(SELECT|INSERT|UPDATE|DELETE|DROP|CREATE|ALTER|EXEC|UNION)\b)/i,
    /('|(\\')|(;)|(--)|(\/\*)|(\*\/)|(\+)|(\%))/i,
    /(\bOR\b.*=.*=)/i,
    /(\bAND\b.*=.*=)/i,
    /(\bUNION\b.*\bSELECT\b)/i,
  ],
};

/**
 * Estructura para almacenar eventos en ventana deslizante
 */
interface WindowEvent {
  timestamp: number;
  type: string;
  metadata?: Record<string, any>;
}

/**
 * Almacenamiento temporal de eventos (en memoria)
 * En producción, esto podría moverse a Redis o similar
 */
const eventWindows: Map<string, WindowEvent[]> = new Map();

/**
 * Limpia eventos antiguos de una ventana
 */
function cleanOldEvents(windowKey: string, windowMs: number): void {
  const events = eventWindows.get(windowKey) || [];
  const now = Date.now();
  const cutoff = now - windowMs;
  
  const filtered = events.filter(event => event.timestamp > cutoff);
  eventWindows.set(windowKey, filtered);
}

/**
 * Agrega un evento a una ventana
 */
function addEvent(windowKey: string, event: WindowEvent): void {
  const events = eventWindows.get(windowKey) || [];
  events.push(event);
  eventWindows.set(windowKey, events);
}

/**
 * Obtiene el conteo de eventos en una ventana
 */
function getEventCount(windowKey: string, windowMs: number, eventType?: string): number {
  cleanOldEvents(windowKey, windowMs);
  const events = eventWindows.get(windowKey) || [];
  
  if (eventType) {
    return events.filter(e => e.type === eventType).length;
  }
  
  return events.length;
}

/**
 * Detecta aumento súbito de errores 500
 */
export async function detectError500Spike(
  endpoint?: string,
  restaurant_id?: string
): Promise<boolean> {
  try {
    const windowKey = `error_500_${endpoint || 'global'}`;
    const now = Date.now();

    // Agregar evento actual
    addEvent(windowKey, {
      timestamp: now,
      type: 'error_500',
      metadata: { endpoint, restaurant_id },
    });

    // Verificar threshold
    const count = getEventCount(windowKey, ANOMALY_THRESHOLDS.ERROR_500_WINDOW_MS);
    
    if (count >= ANOMALY_THRESHOLDS.ERROR_500_THRESHOLD) {
      await createAlert({
        type: 'error_500',
        severity: 'critical',
        message: `Aumento súbito de errores 500: ${count} errores en los últimos 5 minutos`,
        detail: {
          endpoint: endpoint || 'global',
          count,
          window_minutes: 5,
          threshold: ANOMALY_THRESHOLDS.ERROR_500_THRESHOLD,
        },
        restaurant_id: restaurant_id || null,
      });

      appLogger.error('Anomalía detectada: aumento de errores 500', {
        endpoint,
        count,
        restaurant_id,
      });

      return true;
    }

    return false;
  } catch (error) {
    appLogger.error('Error detectando spike de errores 500', {
      error: error instanceof Error ? error.message : 'Unknown error',
    });
    return false;
  }
}

/**
 * Detecta fallos repetidos en pagos
 */
export async function detectPaymentFailures(
  restaurant_id?: string,
  user_id?: string
): Promise<boolean> {
  try {
    const windowKey = `payment_failure_${restaurant_id || 'global'}_${user_id || 'global'}`;
    const now = Date.now();

    // Agregar evento actual
    addEvent(windowKey, {
      timestamp: now,
      type: 'payment_failure',
      metadata: { restaurant_id, user_id },
    });

    // Verificar threshold
    const count = getEventCount(windowKey, ANOMALY_THRESHOLDS.PAYMENT_FAILURE_WINDOW_MS);
    
    if (count >= ANOMALY_THRESHOLDS.PAYMENT_FAILURE_THRESHOLD) {
      await createAlert({
        type: 'payment_failure',
        severity: 'error',
        message: `Múltiples fallos de pago detectados: ${count} fallos en los últimos 10 minutos`,
        detail: {
          restaurant_id,
          user_id,
          count,
          window_minutes: 10,
          threshold: ANOMALY_THRESHOLDS.PAYMENT_FAILURE_THRESHOLD,
        },
        restaurant_id: restaurant_id || null,
        user_id: user_id || null,
      });

      appLogger.warn('Anomalía detectada: múltiples fallos de pago', {
        restaurant_id,
        user_id,
        count,
      });

      return true;
    }

    return false;
  } catch (error) {
    appLogger.error('Error detectando fallos de pago', {
      error: error instanceof Error ? error.message : 'Unknown error',
    });
    return false;
  }
}

/**
 * Detecta rate limiting (usuario haciendo demasiadas peticiones)
 */
export async function detectRateLimit(
  user_id: string,
  endpoint?: string,
  restaurant_id?: string
): Promise<boolean> {
  try {
    const windowKey = `rate_limit_${user_id}_${endpoint || 'global'}`;
    const now = Date.now();

    // Agregar evento actual
    addEvent(windowKey, {
      timestamp: now,
      type: 'request',
      metadata: { user_id, endpoint, restaurant_id },
    });

    // Verificar threshold
    const count = getEventCount(windowKey, ANOMALY_THRESHOLDS.RATE_LIMIT_WINDOW_MS);
    
    if (count >= ANOMALY_THRESHOLDS.RATE_LIMIT_THRESHOLD) {
      await createAlert({
        type: 'rate_limit',
        severity: 'warn',
        message: `Usuario excedió límite de peticiones: ${count} peticiones en 1 minuto`,
        detail: {
          user_id,
          endpoint,
          count,
          window_seconds: 60,
          threshold: ANOMALY_THRESHOLDS.RATE_LIMIT_THRESHOLD,
        },
        restaurant_id: restaurant_id || null,
        user_id,
      });

      appLogger.warn('Anomalía detectada: rate limit excedido', {
        user_id,
        endpoint,
        count,
      });

      return true;
    }

    return false;
  } catch (error) {
    appLogger.error('Error detectando rate limit', {
      error: error instanceof Error ? error.message : 'Unknown error',
    });
    return false;
  }
}

/**
 * Detecta cambios anormales en respuesta del modelo IA
 */
export async function detectIAResponseAnomaly(
  response: string,
  error?: boolean,
  restaurant_id?: string
): Promise<boolean> {
  try {
    // Verificar longitud anormal
    if (response.length < ANOMALY_THRESHOLDS.IA_RESPONSE_MIN_LENGTH) {
      await createAlert({
        type: 'ia_model_error',
        severity: 'warn',
        message: `Respuesta de IA muy corta: ${response.length} caracteres`,
        detail: {
          response_length: response.length,
          min_expected: ANOMALY_THRESHOLDS.IA_RESPONSE_MIN_LENGTH,
          response_preview: response.substring(0, 100),
        },
        restaurant_id: restaurant_id || null,
      });
      return true;
    }

    if (response.length > ANOMALY_THRESHOLDS.IA_RESPONSE_MAX_LENGTH) {
      await createAlert({
        type: 'ia_model_error',
        severity: 'warn',
        message: `Respuesta de IA muy larga: ${response.length} caracteres`,
        detail: {
          response_length: response.length,
          max_expected: ANOMALY_THRESHOLDS.IA_RESPONSE_MAX_LENGTH,
        },
        restaurant_id: restaurant_id || null,
      });
      return true;
    }

    // Verificar tasa de errores (usando ventana deslizante)
    if (error) {
      const windowKey = `ia_errors_${restaurant_id || 'global'}`;
      addEvent(windowKey, {
        timestamp: Date.now(),
        type: 'ia_error',
        metadata: { restaurant_id },
      });

      const errorCount = getEventCount(windowKey, 5 * 60 * 1000, 'ia_error');
      const totalCount = getEventCount(windowKey, 5 * 60 * 1000);
      
      if (totalCount > 0) {
        const errorRate = errorCount / totalCount;
        
        if (errorRate >= ANOMALY_THRESHOLDS.IA_ERROR_RATE_THRESHOLD) {
          await createAlert({
            type: 'ia_model_error',
            severity: 'error',
            message: `Tasa de errores de IA anormalmente alta: ${(errorRate * 100).toFixed(1)}%`,
            detail: {
              error_rate: errorRate,
              error_count: errorCount,
              total_count: totalCount,
              threshold: ANOMALY_THRESHOLDS.IA_ERROR_RATE_THRESHOLD,
            },
            restaurant_id: restaurant_id || null,
          });
          return true;
        }
      }
    }

    return false;
  } catch (error) {
    appLogger.error('Error detectando anomalía en respuesta de IA', {
      error: error instanceof Error ? error.message : 'Unknown error',
    });
    return false;
  }
}

/**
 * Detecta intentos de SQL Injection o payloads sospechosos
 */
export async function detectSQLInjection(
  input: string,
  endpoint?: string,
  user_id?: string,
  restaurant_id?: string
): Promise<boolean> {
  try {
    // Verificar patrones sospechosos
    for (const pattern of ANOMALY_THRESHOLDS.SQL_INJECTION_PATTERNS) {
      if (pattern.test(input)) {
        await createAlert({
          type: 'sql_injection',
          severity: 'critical',
          message: `Intento de SQL Injection detectado en ${endpoint || 'endpoint desconocido'}`,
          detail: {
            endpoint,
            user_id,
            pattern_matched: pattern.toString(),
            input_preview: input.substring(0, 200), // Solo primeros 200 caracteres
            input_length: input.length,
          },
          restaurant_id: restaurant_id || null,
          user_id: user_id || null,
        });

        appLogger.error('Anomalía detectada: intento de SQL Injection', {
          endpoint,
          user_id,
          pattern: pattern.toString(),
        });

        return true;
      }
    }

    return false;
  } catch (error) {
    appLogger.error('Error detectando SQL Injection', {
      error: error instanceof Error ? error.message : 'Unknown error',
    });
    return false;
  }
}

/**
 * Analiza un request completo para detectar anomalías
 */
export async function analyzeRequest(
  method: string,
  path: string,
  body?: any,
  query?: any,
  user_id?: string,
  restaurant_id?: string
): Promise<{
  hasAnomaly: boolean;
  detectedAnomalies: string[];
}> {
  const detectedAnomalies: string[] = [];

  try {
    // Convertir body y query a string para análisis
    const bodyStr = body ? JSON.stringify(body) : '';
    const queryStr = query ? JSON.stringify(query) : '';
    const fullInput = `${bodyStr} ${queryStr}`;

    // Detectar SQL Injection
    if (await detectSQLInjection(fullInput, path, user_id, restaurant_id)) {
      detectedAnomalies.push('sql_injection');
    }

    // Detectar rate limiting
    if (user_id && await detectRateLimit(user_id, path, restaurant_id)) {
      detectedAnomalies.push('rate_limit');
    }

    return {
      hasAnomaly: detectedAnomalies.length > 0,
      detectedAnomalies,
    };
  } catch (error) {
    appLogger.error('Error analizando request para anomalías', {
      error: error instanceof Error ? error.message : 'Unknown error',
    });
    return {
      hasAnomaly: false,
      detectedAnomalies: [],
    };
  }
}

export default {
  detectError500Spike,
  detectPaymentFailures,
  detectRateLimit,
  detectIAResponseAnomaly,
  detectSQLInjection,
  analyzeRequest,
};

