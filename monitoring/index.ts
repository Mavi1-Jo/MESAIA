/**
 * Módulo principal de monitoreo
 * 
 * Exporta todos los componentes del sistema de monitoreo
 * y proporciona una función de inicialización
 */

import { startHealthMonitoring } from './healthMonitor';
import appLogger from '@/lib/logger';

// Variable para almacenar el intervalo de health monitoring
let healthMonitoringInterval: NodeJS.Timeout | null = null;

/**
 * Inicializa el sistema de monitoreo completo
 * 
 * - Inicia el health monitor periódico (cada 60 segundos)
 * - Configura handlers globales si es necesario
 */
export function initializeMonitoring(): void {
  try {
    appLogger.info('Inicializando sistema de monitoreo...');

    // Iniciar health monitoring
    healthMonitoringInterval = startHealthMonitoring(60 * 1000); // 60 segundos

    appLogger.info('Sistema de monitoreo inicializado correctamente');
  } catch (error) {
    appLogger.error('Error inicializando sistema de monitoreo', {
      error: error instanceof Error ? error.message : 'Unknown error',
    });
  }
}

/**
 * Detiene el sistema de monitoreo
 */
export function stopMonitoring(): void {
  if (healthMonitoringInterval) {
    clearInterval(healthMonitoringInterval);
    healthMonitoringInterval = null;
    appLogger.info('Sistema de monitoreo detenido');
  }
}

// Exportar todos los módulos
export { createAlert, resolveAlert, getUnresolvedAlerts } from './alertManager';
export { sendAlertEmail, isEmailConfigured } from './emailAlerts';
export {
  detectError500Spike,
  detectPaymentFailures,
  detectRateLimit,
  detectIAResponseAnomaly,
  detectSQLInjection,
  analyzeRequest,
} from './anomalyDetector';
export { runHealthChecks, startHealthMonitoring, stopHealthMonitoring } from './healthMonitor';

export default {
  initializeMonitoring,
  stopMonitoring,
};

