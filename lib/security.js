/**
 * Utilidades de seguridad para el proyecto
 * Incluye: sanitización, rate limiting, validación, etc.
 */

/**
 * Sanitiza un string removiendo caracteres peligrosos
 * @param {string} input - String a sanitizar
 * @param {Object} options - Opciones de sanitización
 * @returns {string} String sanitizado
 */
export function sanitizeString(input, options = {}) {
  if (typeof input !== 'string') {
    return String(input);
  }

  const {
    allowHTML = false,
    maxLength = 10000,
    trim = true,
  } = options;

  let sanitized = input;

  // Truncar si es muy largo
  if (sanitized.length > maxLength) {
    sanitized = sanitized.substring(0, maxLength);
  }

  // Remover caracteres de control excepto \n, \r, \t
  sanitized = sanitized.replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/g, '');

  if (!allowHTML) {
    // Escapar HTML básico
    sanitized = sanitized
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#x27;')
      .replace(/\//g, '&#x2F;');
  }

  if (trim) {
    sanitized = sanitized.trim();
  }

  return sanitized;
}

/**
 * Sanitiza un objeto recursivamente
 * @param {any} obj - Objeto a sanitizar
 * @param {Object} options - Opciones de sanitización
 * @returns {any} Objeto sanitizado
 */
export function sanitizeObject(obj, options = {}) {
  if (obj === null || obj === undefined) {
    return obj;
  }

  if (typeof obj === 'string') {
    return sanitizeString(obj, options);
  }

  if (typeof obj === 'number' || typeof obj === 'boolean') {
    return obj;
  }

  if (Array.isArray(obj)) {
    return obj.map(item => sanitizeObject(item, options));
  }

  if (typeof obj === 'object') {
    const sanitized = {};
    for (const [key, value] of Object.entries(obj)) {
      // Sanitizar la clave también
      const sanitizedKey = sanitizeString(key, { allowHTML: false, trim: true });
      sanitized[sanitizedKey] = sanitizeObject(value, options);
    }
    return sanitized;
  }

  return obj;
}

/**
 * Valida y sanitiza un email
 * @param {string} email - Email a validar
 * @returns {string|null} Email sanitizado o null si es inválido
 */
export function sanitizeEmail(email) {
  if (typeof email !== 'string') {
    return null;
  }

  const sanitized = email.trim().toLowerCase();
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

  if (!emailRegex.test(sanitized)) {
    return null;
  }

  // Limitar longitud
  if (sanitized.length > 254) {
    return null;
  }

  return sanitized;
}

/**
 * Valida y sanitiza un ID numérico
 * @param {any} id - ID a validar
 * @returns {number|null} ID validado o null si es inválido
 */
export function sanitizeId(id) {
  if (typeof id === 'number') {
    return id > 0 && Number.isInteger(id) ? id : null;
  }

  if (typeof id === 'string') {
    const parsed = parseInt(id, 10);
    return !isNaN(parsed) && parsed > 0 ? parsed : null;
  }

  return null;
}

/**
 * Valida y sanitiza un UUID
 * @param {string} uuid - UUID a validar
 * @returns {string|null} UUID validado o null si es inválido
 */
export function sanitizeUUID(uuid) {
  if (typeof uuid !== 'string') {
    return null;
  }

  const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  const sanitized = uuid.trim();

  return uuidRegex.test(sanitized) ? sanitized : null;
}

/**
 * Rate limiting simple en memoria (para desarrollo)
 * En producción, usar Redis o similar
 */
const rateLimitStore = new Map();

/**
 * Verifica rate limiting para una IP
 * @param {string} identifier - Identificador (IP, user ID, etc.)
 * @param {number} maxRequests - Máximo de requests
 * @param {number} windowMs - Ventana de tiempo en ms
 * @returns {Object} { allowed: boolean, remaining: number, resetAt: Date }
 */
export function checkRateLimit(identifier, maxRequests = 100, windowMs = 60000) {
  const now = Date.now();
  const key = identifier;

  if (!rateLimitStore.has(key)) {
    rateLimitStore.set(key, {
      count: 1,
      resetAt: new Date(now + windowMs),
    });
    return {
      allowed: true,
      remaining: maxRequests - 1,
      resetAt: new Date(now + windowMs),
    };
  }

  const record = rateLimitStore.get(key);

  // Si expiró, resetear
  if (now > record.resetAt.getTime()) {
    record.count = 1;
    record.resetAt = new Date(now + windowMs);
    rateLimitStore.set(key, record);
    return {
      allowed: true,
      remaining: maxRequests - 1,
      resetAt: record.resetAt,
    };
  }

  // Incrementar contador
  record.count += 1;
  rateLimitStore.set(key, record);

  const allowed = record.count <= maxRequests;

  return {
    allowed,
    remaining: Math.max(0, maxRequests - record.count),
    resetAt: record.resetAt,
  };
}

/**
 * Limpia el store de rate limiting (llamar periódicamente)
 */
export function cleanupRateLimitStore() {
  const now = Date.now();
  for (const [key, record] of rateLimitStore.entries()) {
    if (now > record.resetAt.getTime()) {
      rateLimitStore.delete(key);
    }
  }
}

/**
 * Obtiene la IP del cliente desde los headers
 * @param {Headers} headers - Headers de la request
 * @returns {string} IP del cliente
 */
export function getClientIP(headers) {
  // x-forwarded-for puede tener múltiples IPs (proxy chain)
  const xForwardedFor = headers.get('x-forwarded-for');
  if (xForwardedFor) {
    const ips = xForwardedFor.split(',').map(ip => ip.trim());
    return ips[0] || 'unknown';
  }

  const xRealIP = headers.get('x-real-ip');
  if (xRealIP) {
    return xRealIP.trim();
  }

  return 'unknown';
}

/**
 * Log seguro que no expone información sensible
 * @param {string} level - Nivel de log (error, warn, info)
 * @param {string} message - Mensaje
 * @param {Object} context - Contexto adicional (se sanitiza)
 */
export function secureLog(level, message, context = {}) {
  const sanitizedContext = sanitizeObject(context);
  
  // Remover claves sensibles
  const sensitiveKeys = [
    'password',
    'token',
    'api_key',
    'secret',
    'authorization',
    'cookie',
    'service_role_key',
    'admin_api_key',
    'flow_secret_key',
  ];

  const cleanedContext = {};
  for (const [key, value] of Object.entries(sanitizedContext)) {
    const lowerKey = key.toLowerCase();
    if (sensitiveKeys.some(sk => lowerKey.includes(sk))) {
      cleanedContext[key] = '[REDACTED]';
    } else {
      cleanedContext[key] = value;
    }
  }

  const logMessage = {
    timestamp: new Date().toISOString(),
    level,
    message,
    ...cleanedContext,
  };

  if (level === 'error') {
    console.error(JSON.stringify(logMessage));
  } else if (level === 'warn') {
    console.warn(JSON.stringify(logMessage));
  } else {
    console.log(JSON.stringify(logMessage));
  }
}

/**
 * Valida que un string no contenga SQL injection patterns
 * @param {string} input - String a validar
 * @returns {boolean} true si es seguro
 */
export function isSQLSafe(input) {
  if (typeof input !== 'string') {
    return true;
  }

  // Patrones peligrosos de SQL injection
  const dangerousPatterns = [
    /(\b(SELECT|INSERT|UPDATE|DELETE|DROP|CREATE|ALTER|EXEC|EXECUTE|UNION|SCRIPT)\b)/i,
    /(--|#|\/\*|\*\/)/,
    /(\b(OR|AND)\s+\d+\s*=\s*\d+)/i,
    /('|"|;|\\)/,
  ];

  return !dangerousPatterns.some(pattern => pattern.test(input));
}

/**
 * Valida que un string no contenga XSS patterns
 * @param {string} input - String a validar
 * @returns {boolean} true si es seguro
 */
export function isXSSSafe(input) {
  if (typeof input !== 'string') {
    return true;
  }

  // Patrones peligrosos de XSS
  const dangerousPatterns = [
    /<script/i,
    /javascript:/i,
    /on\w+\s*=/i,
    /<iframe/i,
    /<object/i,
    /<embed/i,
    /data:text\/html/i,
  ];

  return !dangerousPatterns.some(pattern => pattern.test(input));
}

