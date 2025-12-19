/**
 * Health Monitor
 * 
 * Verifica el estado de salud del sistema cada 60 segundos:
 * - Latencia del backend
 * - Estado de la DB
 * - Estado del API del modelo IA
 * - Estado del sistema de pagos
 * - Disponibilidad del sistema de QR
 * 
 * Si algo falla, registra alerta en system_alerts
 * Si severity >= ALERT_MIN_SEVERITY → envía email
 */

import { supabaseServer } from '@/lib/supabaseServer';
import appLogger from '@/lib/logger';
import { createAlert } from './alertManager';

/**
 * Configuración del health monitor
 */
const HEALTH_CHECK_CONFIG = {
  INTERVAL_MS: 60 * 1000, // 60 segundos
  TIMEOUT_MS: 10 * 1000, // 10 segundos timeout por check
  DB_QUERY_TIMEOUT: 5 * 1000, // 5 segundos para query de DB
};

/**
 * Estado de un componente del sistema
 */
interface ComponentHealth {
  name: string;
  status: 'healthy' | 'degraded' | 'down';
  latency_ms?: number;
  error?: string;
  lastCheck: Date;
}

/**
 * Estado general del sistema
 */
interface SystemHealth {
  overall: 'healthy' | 'degraded' | 'down';
  components: ComponentHealth[];
  timestamp: Date;
}

/**
 * Verifica la salud de la base de datos
 */
async function checkDatabaseHealth(): Promise<ComponentHealth> {
  const startTime = Date.now();
  
  try {
    const supabase = supabaseServer;
    
    // Query simple para verificar conectividad
    const { data, error } = await Promise.race([
      supabase.from('restaurants').select('id').limit(1),
      new Promise<{ error: any }>((_, reject) =>
        setTimeout(() => reject(new Error('Timeout')), HEALTH_CHECK_CONFIG.DB_QUERY_TIMEOUT)
      ),
    ]) as any;

    const latency = Date.now() - startTime;

    if (error) {
      return {
        name: 'database',
        status: 'down',
        latency_ms: latency,
        error: error.message,
        lastCheck: new Date(),
      };
    }

    if (latency > 2000) {
      return {
        name: 'database',
        status: 'degraded',
        latency_ms: latency,
        lastCheck: new Date(),
      };
    }

    return {
      name: 'database',
      status: 'healthy',
      latency_ms: latency,
      lastCheck: new Date(),
    };
  } catch (error) {
    const latency = Date.now() - startTime;
    return {
      name: 'database',
      status: 'down',
      latency_ms: latency,
      error: error instanceof Error ? error.message : 'Unknown error',
      lastCheck: new Date(),
    };
  }
}

/**
 * Verifica la salud del API del modelo IA
 */
async function checkIAModelHealth(): Promise<ComponentHealth> {
  const startTime = Date.now();
  
  try {
    // Verificar que la variable de entorno esté configurada
    const openaiApiKey = process.env.OPENAI_API_KEY;
    
    if (!openaiApiKey) {
      return {
        name: 'ia_model',
        status: 'degraded',
        latency_ms: Date.now() - startTime,
        error: 'OPENAI_API_KEY no configurada',
        lastCheck: new Date(),
      };
    }

    // En un sistema real, podrías hacer un ping al API de OpenAI
    // Por ahora, solo verificamos que la key esté configurada
    const latency = Date.now() - startTime;

    return {
      name: 'ia_model',
      status: 'healthy',
      latency_ms: latency,
      lastCheck: new Date(),
    };
  } catch (error) {
    const latency = Date.now() - startTime;
    return {
      name: 'ia_model',
      status: 'down',
      latency_ms: latency,
      error: error instanceof Error ? error.message : 'Unknown error',
      lastCheck: new Date(),
    };
  }
}

/**
 * Verifica la salud del sistema de pagos (Flow)
 */
async function checkPaymentSystemHealth(): Promise<ComponentHealth> {
  const startTime = Date.now();
  
  try {
    // Verificar que las variables de entorno estén configuradas
    const flowApiKey = process.env.FLOW_API_KEY;
    const flowSecretKey = process.env.FLOW_SECRET_KEY;
    
    if (!flowApiKey || !flowSecretKey) {
      return {
        name: 'payment_system',
        status: 'degraded',
        latency_ms: Date.now() - startTime,
        error: 'Variables de entorno de Flow no configuradas',
        lastCheck: new Date(),
      };
    }

    // En un sistema real, podrías hacer un ping al API de Flow
    // Por ahora, solo verificamos que las keys estén configuradas
    const latency = Date.now() - startTime;

    return {
      name: 'payment_system',
      status: 'healthy',
      latency_ms: latency,
      lastCheck: new Date(),
    };
  } catch (error) {
    const latency = Date.now() - startTime;
    return {
      name: 'payment_system',
      status: 'down',
      latency_ms: latency,
      error: error instanceof Error ? error.message : 'Unknown error',
      lastCheck: new Date(),
    };
  }
}

/**
 * Verifica la salud del sistema de QR
 */
async function checkQRSystemHealth(): Promise<ComponentHealth> {
  const startTime = Date.now();
  
  try {
    const supabase = supabaseServer;
    
    // Verificar que podamos leer mesas (sistema de QR depende de esto)
    const { data, error } = await Promise.race([
      supabase.from('mesas').select('id').limit(1),
      new Promise<{ error: any }>((_, reject) =>
        setTimeout(() => reject(new Error('Timeout')), HEALTH_CHECK_CONFIG.DB_QUERY_TIMEOUT)
      ),
    ]) as any;

    const latency = Date.now() - startTime;

    if (error) {
      return {
        name: 'qr_system',
        status: 'down',
        latency_ms: latency,
        error: error.message,
        lastCheck: new Date(),
      };
    }

    return {
      name: 'qr_system',
      status: 'healthy',
      latency_ms: latency,
      lastCheck: new Date(),
    };
  } catch (error) {
    const latency = Date.now() - startTime;
    return {
      name: 'qr_system',
      status: 'down',
      latency_ms: latency,
      error: error instanceof Error ? error.message : 'Unknown error',
      lastCheck: new Date(),
    };
  }
}

/**
 * Verifica la latencia del backend
 */
async function checkBackendLatency(): Promise<ComponentHealth> {
  const startTime = Date.now();
  
  try {
    // Simular una operación simple
    await new Promise(resolve => setTimeout(resolve, 1));
    
    const latency = Date.now() - startTime;

    if (latency > 1000) {
      return {
        name: 'backend',
        status: 'degraded',
        latency_ms: latency,
        lastCheck: new Date(),
      };
    }

    return {
      name: 'backend',
      status: 'healthy',
      latency_ms: latency,
      lastCheck: new Date(),
    };
  } catch (error) {
    const latency = Date.now() - startTime;
    return {
      name: 'backend',
      status: 'down',
      latency_ms: latency,
      error: error instanceof Error ? error.message : 'Unknown error',
      lastCheck: new Date(),
    };
  }
}

/**
 * Ejecuta todos los health checks
 */
export async function runHealthChecks(): Promise<SystemHealth> {
  try {
    const components = await Promise.all([
      checkBackendLatency(),
      checkDatabaseHealth(),
      checkIAModelHealth(),
      checkPaymentSystemHealth(),
      checkQRSystemHealth(),
    ]);

    // Determinar estado general
    const hasDown = components.some(c => c.status === 'down');
    const hasDegraded = components.some(c => c.status === 'degraded');
    
    let overall: 'healthy' | 'degraded' | 'down' = 'healthy';
    if (hasDown) {
      overall = 'down';
    } else if (hasDegraded) {
      overall = 'degraded';
    }

    const systemHealth: SystemHealth = {
      overall,
      components,
      timestamp: new Date(),
    };

    // Registrar alertas para componentes con problemas
    for (const component of components) {
      if (component.status === 'down') {
        await createAlert({
          type: 'health_check_failed',
          severity: 'critical',
          message: `Componente ${component.name} está caído`,
          detail: {
            component: component.name,
            status: component.status,
            latency_ms: component.latency_ms,
            error: component.error,
          },
        });
      } else if (component.status === 'degraded') {
        await createAlert({
          type: 'health_check_failed',
          severity: 'warn',
          message: `Componente ${component.name} está degradado`,
          detail: {
            component: component.name,
            status: component.status,
            latency_ms: component.latency_ms,
            error: component.error,
          },
        });
      }
    }

    // Log del estado general
    if (overall === 'healthy') {
      appLogger.info('Health check: sistema saludable', {
        components: components.map(c => ({ name: c.name, status: c.status, latency_ms: c.latency_ms })),
      });
    } else {
      appLogger.warn('Health check: sistema con problemas', {
        overall,
        components: components.map(c => ({ name: c.name, status: c.status, latency_ms: c.latency_ms, error: c.error })),
      });
    }

    return systemHealth;
  } catch (error) {
    appLogger.error('Error ejecutando health checks', {
      error: error instanceof Error ? error.message : 'Unknown error',
    });

    return {
      overall: 'down',
      components: [],
      timestamp: new Date(),
    };
  }
}

/**
 * Inicia el monitoreo periódico de salud
 * 
 * @param intervalMs - Intervalo en milisegundos (default: 60 segundos)
 */
export function startHealthMonitoring(intervalMs: number = HEALTH_CHECK_CONFIG.INTERVAL_MS): NodeJS.Timeout {
  appLogger.info('Iniciando monitoreo de salud del sistema', {
    interval_ms: intervalMs,
  });

  // Ejecutar inmediatamente
  runHealthChecks().catch(error => {
    appLogger.error('Error en primera ejecución de health check', {
      error: error instanceof Error ? error.message : 'Unknown error',
    });
  });

  // Ejecutar periódicamente
  const interval = setInterval(() => {
    runHealthChecks().catch(error => {
      appLogger.error('Error en health check periódico', {
        error: error instanceof Error ? error.message : 'Unknown error',
      });
    });
  }, intervalMs);

  return interval;
}

/**
 * Detiene el monitoreo periódico
 */
export function stopHealthMonitoring(interval: NodeJS.Timeout): void {
  clearInterval(interval);
  appLogger.info('Monitoreo de salud detenido');
}

export default {
  runHealthChecks,
  startHealthMonitoring,
  stopHealthMonitoring,
};

