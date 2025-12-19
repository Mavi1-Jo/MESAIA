/**
 * Inicialización del sistema de logging
 * 
 * Este archivo debe ser importado al inicio de la aplicación para
 * configurar el manejo de errores no atrapados y promesas rechazadas.
 * 
 * Importar en el punto de entrada de la aplicación o en next.config.ts
 */

import appLogger from './logger';

/**
 * Configura el manejo de errores globales
 * 
 * IMPORTANTE: Llamar esta función al inicio de la aplicación
 */
export function initGlobalErrorHandlers() {
  // El logger de Winston ya tiene configurados los handlers,
  // pero podemos agregar lógica adicional aquí si es necesario

  // Manejar excepciones no capturadas (ya manejado por Winston)
  process.on('uncaughtException', (error) => {
    appLogger.error('Excepción no capturada', {
      error: error.message,
      stack: error.stack,
      name: error.name,
    });
    
    // En producción, es mejor dejar que el proceso termine
    // para evitar estados inconsistentes
    if (process.env.NODE_ENV === 'production') {
      process.exit(1);
    }
  });

  // Manejar promesas rechazadas (ya manejado por Winston)
  process.on('unhandledRejection', (reason, promise) => {
    appLogger.error('Promesa rechazada no manejada', {
      reason: reason instanceof Error ? reason.message : String(reason),
      stack: reason instanceof Error ? reason.stack : undefined,
      promise: promise.toString(),
    });
  });

  // Log de inicialización
  appLogger.info('Sistema de logging inicializado', {
    environment: process.env.NODE_ENV || 'development',
    node_version: process.version,
  });
}

// Auto-inicializar si este módulo se importa
if (typeof window === 'undefined') {
  // Solo en el servidor
  initGlobalErrorHandlers();
}

export default initGlobalErrorHandlers;

