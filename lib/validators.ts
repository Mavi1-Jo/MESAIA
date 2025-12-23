/**
 * Esquemas de validación con Zod para todos los endpoints
 * Proporciona validación estricta de tipos y sanitización
 */

import { z } from 'zod';

/**
 * Esquemas para endpoints públicos
 */

// Validación de token de mesa
export const tokenValidationSchema = z.object({
  token: z.string().uuid('Token debe ser un UUID válido'),
});

// Validación de creación de pedido
export const createPedidoSchema = z.object({
  mesaId: z.union([z.number().int().positive(), z.string().transform((val) => parseInt(val, 10))]).refine((val) => val > 0, 'mesaId debe ser un número positivo'),
  restaurantId: z.string().uuid('restaurantId debe ser un UUID válido'),
  items: z.array(
    z.object({
      producto_id: z.union([z.string().uuid(), z.number().int().positive()]).optional(),
      menu_item_id: z.union([z.string().uuid(), z.number().int().positive()]).optional(),
      quantity: z.number().int().positive('quantity debe ser un número positivo'),
      unit_price_clp: z.number().nonnegative('unit_price_clp debe ser un número no negativo').optional(),
      notes: z.string().max(500, 'notes no puede exceder 500 caracteres').optional(),
    }).refine(
      (item) => item.producto_id || item.menu_item_id,
      'Cada item debe tener producto_id o menu_item_id'
    )
  ).min(1, 'Debe haber al menos un item'),
  token: z.string().uuid('Token debe ser un UUID válido').optional(),
});

// Validación de creación de reserva
export const createReservaSchema = z.object({
  mesa_id: z.union([z.number().int().positive(), z.string().transform((val) => parseInt(val, 10))]).refine((val) => val > 0, 'mesa_id debe ser un número positivo'),
  nombre_cliente: z.string().min(1, 'nombre_cliente es requerido').max(200, 'nombre_cliente no puede exceder 200 caracteres'),
  hora_llegada: z.string().datetime('hora_llegada debe ser una fecha ISO 8601 válida'),
  monto_reserva: z.number().positive('monto_reserva debe ser mayor a 0').optional(),
});

// Validación de parámetros de menú
export const menuParamsSchema = z.object({
  restaurant_id: z.string().uuid('restaurant_id debe ser un UUID válido'),
  table_id: z.string().uuid('table_id debe ser un UUID válido').optional(),
});

/**
 * Esquemas para endpoints administrativos
 */

// Validación de generación de menú IA
export const generarMenuIASchema = z.object({
  modo: z.enum(['todos', 'solo_vacios'], {
    message: 'modo debe ser "todos" o "solo_vacios"',
  }),
});

// Validación de creación de pago
export const createPagoSchema = z.object({
  pedido_id: z.union([z.number().int().positive(), z.string().transform((val) => parseInt(val, 10))]).refine((val) => val > 0, 'pedido_id debe ser un número positivo'),
});

/**
 * Función helper para validar y parsear datos con Zod
 * @param schema - Esquema de Zod
 * @param data - Datos a validar
 * @returns Objeto parseado y validado
 * @throws Error si la validación falla
 */
export function validateWithZod<T>(schema: z.ZodSchema<T>, data: unknown): T {
  try {
    return schema.parse(data);
  } catch (error) {
    if (error instanceof z.ZodError) {
      const issues = (error as z.ZodError).issues ?? (error as any).errors ?? [];
      const errors = issues.map((e: any) => ({ 
        path: (e.path ?? []).join('.'), 
        message: e.message 
      }));
      throw new Error(`Validación fallida: ${JSON.stringify(errors)}`);
    }
    throw error;
  }
}

/**
 * Función helper para validar query parameters
 * @param schema - Esquema de Zod
 * @param searchParams - URLSearchParams o objeto
 * @returns Objeto parseado y validado
 */
export function validateQueryParams<T>(schema: z.ZodSchema<T>, searchParams: URLSearchParams | Record<string, string | string[] | undefined>): T {
  let params: Record<string, string | undefined> = {};

  if (searchParams instanceof URLSearchParams) {
    for (const [key, value] of searchParams.entries()) {
      params[key] = value;
    }
  } else {
    for (const [key, value] of Object.entries(searchParams)) {
      params[key] = Array.isArray(value) ? value[0] : value;
    }
  }

  return validateWithZod(schema, params);
}

