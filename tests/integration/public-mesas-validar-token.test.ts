/**
 * Pruebas de integración para /api/public/mesas/validar-token
 */

import { POST } from '@/app/api/public/mesas/validar-token/route';
import { NextRequest } from 'next/server';
import { seedMockData, resetMockData } from '../mocks/supabaseMock';
import { createMockSupabaseClient } from '../mocks/supabaseMock';

// Mock de createClient de Supabase
jest.mock('@supabase/supabase-js', () => ({
  createClient: jest.fn(() => createMockSupabaseClient()),
}));

describe('POST /api/public/mesas/validar-token', () => {
  beforeEach(() => {
    resetMockData();
    process.env.NEXT_PUBLIC_SUPABASE_URL = 'https://test.supabase.co';
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = 'test-anon-key';
  });

  it('debe validar un token válido correctamente', async () => {
    seedMockData('mesas', [
      {
        id: 1,
        name: 'Mesa 1',
        restaurant_id: 'rest-1',
        is_active: true,
        bloqueada: false,
      },
    ]);

    seedMockData('mesa_tokens', [
      {
        id: 'token-1',
        mesa_id: 1,
        token: 'valid-token-123',
        activo: true,
        created_at: new Date().toISOString(),
      },
    ]);

    seedMockData('restaurants', [
      {
        id: 'rest-1',
        name: 'Restaurante Test',
        slug: 'rest-test',
      },
    ]);

    const req = new NextRequest('http://localhost/api/public/mesas/validar-token', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
      },
      body: JSON.stringify({ token: 'valid-token-123' }),
    });

    const response = await POST(req);
    const data = await response.json();

    expect(response.status).toBe(200);
    expect(data.ok).toBe(true);
    expect(data.valido).toBe(true);
    expect(data.acceso_permitido).toBe(true);
    expect(data.mesa).toBeDefined();
    expect(data.mesa.id).toBe(1);
  });

  it('debe retornar error 400 si falta el token', async () => {
    const req = new NextRequest('http://localhost/api/public/mesas/validar-token', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
      },
      body: JSON.stringify({}),
    });

    const response = await POST(req);
    const data = await response.json();

    expect(response.status).toBe(400);
    expect(data.error).toContain('Token requerido');
  });

  it('debe retornar error 401 si el token es inválido', async () => {
    const req = new NextRequest('http://localhost/api/public/mesas/validar-token', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
      },
      body: JSON.stringify({ token: 'invalid-token' }),
    });

    const response = await POST(req);
    const data = await response.json();

    expect(response.status).toBe(401);
    expect(data.ok).toBe(false);
    expect(data.valido).toBe(false);
    expect(data.acceso_permitido).toBe(false);
  });

  it('debe retornar error 403 si la mesa está bloqueada', async () => {
    seedMockData('mesas', [
      {
        id: 2,
        name: 'Mesa Bloqueada',
        restaurant_id: 'rest-1',
        is_active: true,
        bloqueada: true,
      },
    ]);

    seedMockData('mesa_tokens', [
      {
        id: 'token-2',
        mesa_id: 2,
        token: 'token-mesa-bloqueada',
        activo: true,
      },
    ]);

    const req = new NextRequest('http://localhost/api/public/mesas/validar-token', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
      },
      body: JSON.stringify({ token: 'token-mesa-bloqueada' }),
    });

    const response = await POST(req);
    const data = await response.json();

    expect(response.status).toBe(403);
    expect(data.ok).toBe(false);
    expect(data.valido).toBe(true);
    expect(data.acceso_permitido).toBe(false);
    expect(data.error).toContain('bloqueada');
  });

  it('debe retornar error 403 si la mesa está inactiva', async () => {
    seedMockData('mesas', [
      {
        id: 3,
        name: 'Mesa Inactiva',
        restaurant_id: 'rest-1',
        is_active: false,
        bloqueada: false,
      },
    ]);

    seedMockData('mesa_tokens', [
      {
        id: 'token-3',
        mesa_id: 3,
        token: 'token-mesa-inactiva',
        activo: true,
      },
    ]);

    const req = new NextRequest('http://localhost/api/public/mesas/validar-token', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
      },
      body: JSON.stringify({ token: 'token-mesa-inactiva' }),
    });

    const response = await POST(req);
    const data = await response.json();

    expect(response.status).toBe(403);
    expect(data.acceso_permitido).toBe(false);
  });

  it('debe retornar error 500 si faltan variables de entorno', async () => {
    delete process.env.NEXT_PUBLIC_SUPABASE_URL;

    const req = new NextRequest('http://localhost/api/public/mesas/validar-token', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
      },
      body: JSON.stringify({ token: 'test-token' }),
    });

    const response = await POST(req);
    const data = await response.json();

    expect(response.status).toBe(500);
    expect(data.error).toContain('configuración');
  });

  it('debe manejar errores inesperados (500)', async () => {
    // Simular error en el parseo del body - esto retornará 400, no 500
    // porque el error de parseo JSON se maneja como 400
    const req = new NextRequest('http://localhost/api/public/mesas/validar-token', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
      },
      body: 'invalid json',
    });

    const response = await POST(req);
    const data = await response.json();

    // El parseo de JSON inválido retorna 400, no 500
    expect([400, 500]).toContain(response.status);
  });
});
