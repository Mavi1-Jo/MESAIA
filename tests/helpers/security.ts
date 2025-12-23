/**
 * Test Harness para pruebas de seguridad
 * Helpers para autenticación y autorización en tests
 */

import { NextRequest } from 'next/server';
import { createSupabaseServerClient } from '@/lib/supabase/server';

export type TestUser = {
  id: string;
  email: string;
  role: 'owner' | 'manager' | 'staff';
};

export type TestRestaurant = {
  id: string;
  name: string;
  slug: string;
};

/**
 * Crea un request con cookies de autenticación simuladas
 */
export function createAuthenticatedRequest(
  url: string,
  user: TestUser,
  restaurant: TestRestaurant,
  init?: { method?: string; headers?: HeadersInit; body?: any }
): NextRequest {
  const headers = new Headers(init?.headers || {});
  
  // Simular cookies de sesión de Supabase
  // En tests reales, esto se mockearía en el mock de Supabase
  headers.set('Cookie', `sb-access-token=mock-token-${user.id}; sb-refresh-token=mock-refresh-${user.id}`);
  
  let body: BodyInit | undefined;
  if (init?.body) {
    body = JSON.stringify(init.body);
    headers.set('content-type', 'application/json');
  }
  
  return new NextRequest(url, {
    method: init?.method || 'GET',
    headers,
    body,
  });
}

/**
 * Crea un request sin autenticación
 */
export function createUnauthenticatedRequest(
  url: string,
  init?: { method?: string; headers?: HeadersInit; body?: any }
): NextRequest {
  const headers = new Headers(init?.headers || {});
  
  let body: BodyInit | undefined;
  if (init?.body) {
    body = JSON.stringify(init.body);
    headers.set('content-type', 'application/json');
  }
  
  return new NextRequest(url, {
    method: init?.method || 'GET',
    headers,
    body,
  });
}

/**
 * Fixtures de usuarios de prueba
 */
export const TEST_USERS = {
  owner: {
    id: 'user-owner-1',
    email: 'owner@test.com',
    role: 'owner' as const,
  },
  manager: {
    id: 'user-manager-1',
    email: 'manager@test.com',
    role: 'manager' as const,
  },
  staff: {
    id: 'user-staff-1',
    email: 'staff@test.com',
    role: 'staff' as const,
  },
  unauthorized: {
    id: 'user-unauth-1',
    email: 'unauth@test.com',
    role: 'owner' as const, // Tiene rol pero no acceso al restaurante
  },
};

/**
 * Fixtures de restaurantes de prueba
 */
export const TEST_RESTAURANTS = {
  restaurantA: {
    id: 'restaurant-a-uuid',
    name: 'Restaurante A',
    slug: 'restaurante-a',
  },
  restaurantB: {
    id: 'restaurant-b-uuid',
    name: 'Restaurante B',
    slug: 'restaurante-b',
  },
};

/**
 * Helper para verificar respuesta de error de autenticación
 */
export function expectUnauthorized(response: any, status: number, body: any) {
  expect(status).toBe(401);
  expect(body.error).toBe('Unauthorized');
  expect(body.message).toBeDefined();
}

/**
 * Helper para verificar respuesta de error de permisos
 */
export function expectForbidden(response: any, status: number, body: any) {
  expect(status).toBe(403);
  expect(body.error).toBe('Forbidden');
  expect(body.message).toBeDefined();
}

/**
 * Helper para verificar respuesta exitosa
 */
export function expectSuccess(response: any, status: number, body: any) {
  expect(status).toBe(200);
  expect(body.ok !== false).toBe(true); // ok puede ser true o undefined, pero no false
}



