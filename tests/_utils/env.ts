// tests/_utils/env.ts
// Utilidades para manejar variables de entorno en tests

/**
 * Obtiene una variable de entorno de test
 * Si no existe, lanza error claro (sin imprimir secretos)
 */
export function getTestEnvVar(name: string): string {
  const value = process.env[name];
  if (!value) {
    throw new Error(
      `Variable de entorno requerida para tests: ${name}. Configúrala en .env.test o .env.local`
    );
  }
  return value;
}

/**
 * Valida que las variables de entorno requeridas estén configuradas
 */
export function validateTestEnv(requiredVars: string[]): {
  valid: boolean;
  missing: string[];
} {
  const missing: string[] = [];

  for (const varName of requiredVars) {
    if (!process.env[varName]) {
      missing.push(varName);
    }
  }

  return {
    valid: missing.length === 0,
    missing,
  };
}


