/**
 * Sistema de logging avanzado con Winston
 * 
 * Características:
 * - Rotación diaria de archivos
 * - Niveles: error, warn, info, http, debug
 * - Formato JSON con metadata
 * - Filtrado automático de información sensible
 * - Consola en desarrollo, archivos en producción
 */

import winston from 'winston';
import DailyRotateFile from 'winston-daily-rotate-file';
import path from 'path';
import fs from 'fs';

// Asegurar que el directorio logs existe
const logsDir = path.join(process.cwd(), 'logs');
if (!fs.existsSync(logsDir)) {
  fs.mkdirSync(logsDir, { recursive: true });
}

// Claves sensibles que deben ser filtradas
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
  'apiKey',
  'secretKey',
  'authToken',
  'bearer',
  'x-api-key',
];

/**
 * Filtra información sensible de los metadatos
 */
function sanitizeMetadata(metadata: any): any {
  if (!metadata || typeof metadata !== 'object') {
    return metadata;
  }

  if (Array.isArray(metadata)) {
    return metadata.map(item => sanitizeMetadata(item));
  }

  const sanitized: any = {};
  for (const [key, value] of Object.entries(metadata)) {
    const lowerKey = key.toLowerCase();
    
    // Si la clave contiene alguna palabra sensible, redactar
    if (SENSITIVE_KEYS.some(sk => lowerKey.includes(sk.toLowerCase()))) {
      sanitized[key] = '[REDACTED]';
    } else if (typeof value === 'object' && value !== null) {
      // Recursivamente sanitizar objetos anidados
      sanitized[key] = sanitizeMetadata(value);
    } else {
      sanitized[key] = value;
    }
  }

  return sanitized;
}

/**
 * Formato personalizado para los logs
 */
const logFormat = winston.format.combine(
  winston.format.timestamp({ format: 'YYYY-MM-DD HH:mm:ss.SSS' }),
  winston.format.errors({ stack: true }),
  winston.format.splat(),
  winston.format.json(),
  winston.format((info) => {
    // Sanitizar metadata antes de escribir
    if (info.metadata) {
      info.metadata = sanitizeMetadata(info.metadata);
    }
    // Sanitizar el mensaje completo si es un objeto
    if (typeof info.message === 'object') {
      info.message = sanitizeMetadata(info.message);
    }
    return info;
  })()
);

/**
 * Formato para consola (más legible en desarrollo)
 */
const consoleFormat = winston.format.combine(
  winston.format.colorize(),
  winston.format.timestamp({ format: 'YYYY-MM-DD HH:mm:ss' }),
  winston.format.printf(({ timestamp, level, message, ...metadata }) => {
    const metaStr = Object.keys(metadata).length > 0 
      ? JSON.stringify(sanitizeMetadata(metadata), null, 2)
      : '';
    return `${timestamp} [${level}]: ${message} ${metaStr}`;
  })
);

// Transport para archivos de error (solo errores)
const errorFileTransport = new DailyRotateFile({
  filename: path.join(logsDir, 'error-%DATE%.log'),
  datePattern: 'YYYY-MM-DD',
  level: 'error',
  maxSize: '20m',
  maxFiles: '30d', // Mantener 30 días de logs de error
  format: logFormat,
});

// Transport para archivos combinados (todos los niveles)
const combinedFileTransport = new DailyRotateFile({
  filename: path.join(logsDir, 'combined-%DATE%.log'),
  datePattern: 'YYYY-MM-DD',
  maxSize: '20m',
  maxFiles: '14d', // Mantener 14 días de logs combinados
  format: logFormat,
});

// Transport para HTTP (requests)
const httpFileTransport = new DailyRotateFile({
  filename: path.join(logsDir, 'http-%DATE%.log'),
  datePattern: 'YYYY-MM-DD',
  level: 'http',
  maxSize: '20m',
  maxFiles: '7d', // Mantener 7 días de logs HTTP
  format: logFormat,
});

// Crear el logger
const logger = winston.createLogger({
  level: process.env.NODE_ENV === 'production' ? 'info' : 'debug',
  format: logFormat,
  defaultMeta: {
    service: 'mesaia',
    environment: process.env.NODE_ENV || 'development',
  },
  transports: [
    errorFileTransport,
    combinedFileTransport,
    httpFileTransport,
  ],
  // Manejar excepciones no capturadas
  exceptionHandlers: [
    new DailyRotateFile({
      filename: path.join(logsDir, 'exceptions-%DATE%.log'),
      datePattern: 'YYYY-MM-DD',
      maxSize: '20m',
      maxFiles: '30d',
      format: logFormat,
    }),
  ],
  // Manejar rechazos de promesas
  rejectionHandlers: [
    new DailyRotateFile({
      filename: path.join(logsDir, 'rejections-%DATE%.log'),
      datePattern: 'YYYY-MM-DD',
      maxSize: '20m',
      maxFiles: '30d',
      format: logFormat,
    }),
  ],
});

// En desarrollo, también mostrar en consola
if (process.env.NODE_ENV !== 'production') {
  logger.add(
    new winston.transports.Console({
      format: consoleFormat,
      level: 'debug',
    })
  );
}

// En producción, solo errores y warnings en consola
if (process.env.NODE_ENV === 'production') {
  logger.add(
    new winston.transports.Console({
      format: consoleFormat,
      level: 'warn',
    })
  );
}

/**
 * Interfaz para el logger
 */
export interface Logger {
  error: (message: string, metadata?: any) => void;
  warn: (message: string, metadata?: any) => void;
  info: (message: string, metadata?: any) => void;
  http: (message: string, metadata?: any) => void;
  debug: (message: string, metadata?: any) => void;
}

/**
 * Logger exportado con métodos tipados
 */
export const appLogger: Logger = {
  error: (message: string, metadata?: any) => {
    logger.error(message, { metadata: sanitizeMetadata(metadata) });
  },
  warn: (message: string, metadata?: any) => {
    logger.warn(message, { metadata: sanitizeMetadata(metadata) });
  },
  info: (message: string, metadata?: any) => {
    logger.info(message, { metadata: sanitizeMetadata(metadata) });
  },
  http: (message: string, metadata?: any) => {
    logger.http(message, { metadata: sanitizeMetadata(metadata) });
  },
  debug: (message: string, metadata?: any) => {
    logger.debug(message, { metadata: sanitizeMetadata(metadata) });
  },
};

// Inicializar handlers de errores globales
if (typeof process !== 'undefined') {
  // Solo en Node.js (servidor)
  process.on('uncaughtException', (error) => {
    logger.error('Excepción no capturada', {
      error: error.message,
      stack: error.stack,
      name: error.name,
    });
    
    // En producción, terminar el proceso para evitar estados inconsistentes
    if (process.env.NODE_ENV === 'production') {
      process.exit(1);
    }
  });

  process.on('unhandledRejection', (reason, promise) => {
    logger.error('Promesa rechazada no manejada', {
      reason: reason instanceof Error ? reason.message : String(reason),
      stack: reason instanceof Error ? reason.stack : undefined,
      promise: promise.toString(),
    });
  });
}

export default appLogger;

