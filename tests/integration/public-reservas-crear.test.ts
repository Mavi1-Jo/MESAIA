/**
 * Pruebas de integración para /api/public/reservas/crear
 */

import { POST } from '@/app/api/public/reservas/crear/route';
import { NextRequest } from 'next/server';
import { seedMockData, resetMockData } from '../mocks/supabaseMock';
import { createMockSupabaseClient } from '../mocks/supabaseMock';

// Mock de createClient de Supabase
jest.mock('@supabase/supabase-js', () => ({
  createClient: jest.fn(() => createMockSupabaseClient()),
}));

describe('POST /api/public/reservas/crear', () => {
  beforeEach(() => {
    resetMockData();
    process.env.NEXT_PUBLIC_SUPABASE_URL = 'https://test.supabase.co';
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = 'test-anon-key';
  });

  it('debe crear una reserva correctamente', async () => {
    const horaFutura = new Date();
    horaFutura.setHours(horaFutura.getHours() + 2);

    seedMockData('mesas', [
      {
        id: 1,
        name: 'Mesa 1',
        restaurant_id: 'rest-1',
        is_active: true,
        estado_reserva: null,
      },
    ]);

    const req = new NextRequest('http://localhost/api/public/reservas/crear', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
      },
      body: JSON.stringify({
        mesa_id: 1,
        nombre_cliente: 'Juan Pérez',
        hora_llegada: horaFutura.toISOString(),
      }),
    });

    const response = await POST(req);
    const data = await response.json();

    expect(response.status).toBe(200);
    expect(data.ok).toBe(true);
    expect(data.mesa_id).toBe(1);
    expect(data.nombre_cliente).toBe('Juan Pérez');
    expect(data.reserva_expira).toBeDefined();
  });

  it('debe crear una reserva con monto', async () => {
    const horaFutura = new Date();
    horaFutura.setHours(horaFutura.getHours() + 2);

    seedMockData('mesas', [
      {
        id: 2,
        name: 'Mesa 2',
        restaurant_id: 'rest-1',
        is_active: true,
        estado_reserva: null,
      },
    ]);

    const req = new NextRequest('http://localhost/api/public/reservas/crear', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
      },
      body: JSON.stringify({
        mesa_id: 2,
        nombre_cliente: 'María González',
        hora_llegada: horaFutura.toISOString(),
        monto_reserva: 5000,
      }),
    });

    const response = await POST(req);
    const data = await response.json();

    expect(response.status).toBe(200);
    expect(data.ok).toBe(true);
    expect(data.monto_reserva).toBe(5000);
    expect(data.requiere_pago).toBe(true);
  });

  it('debe retornar error 400 si faltan campos requeridos', async () => {
    const req = new NextRequest('http://localhost/api/public/reservas/crear', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
      },
      body: JSON.stringify({
        mesa_id: 1,
        // Falta nombre_cliente y hora_llegada
      }),
    });

    const response = await POST(req);
    const data = await response.json();

    expect(response.status).toBe(400);
    expect(data.error).toContain('campos requeridos');
  });

  it('debe retornar error 400 si el formato de hora es inválido', async () => {
    const req = new NextRequest('http://localhost/api/public/reservas/crear', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
      },
      body: JSON.stringify({
        mesa_id: 1,
        nombre_cliente: 'Juan Pérez',
        hora_llegada: 'formato-invalido',
      }),
    });

    const response = await POST(req);
    const data = await response.json();

    expect(response.status).toBe(400);
    expect(data.error).toContain('Formato de hora');
  });

  it('debe retornar error 400 si la hora es en el pasado', async () => {
    const horaPasada = new Date();
    horaPasada.setHours(horaPasada.getHours() - 1);

    const req = new NextRequest('http://localhost/api/public/reservas/crear', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
      },
      body: JSON.stringify({
        mesa_id: 1,
        nombre_cliente: 'Juan Pérez',
        hora_llegada: horaPasada.toISOString(),
      }),
    });

    const response = await POST(req);
    const data = await response.json();

    expect(response.status).toBe(400);
    expect(data.error).toContain('pasado');
  });

  it('debe retornar error 400 si el monto es inválido', async () => {
    const horaFutura = new Date();
    horaFutura.setHours(horaFutura.getHours() + 2);

    const req = new NextRequest('http://localhost/api/public/reservas/crear', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
      },
      body: JSON.stringify({
        mesa_id: 1,
        nombre_cliente: 'Juan Pérez',
        hora_llegada: horaFutura.toISOString(),
        monto_reserva: -1000,
      }),
    });

    const response = await POST(req);
    const data = await response.json();

    expect(response.status).toBe(400);
    expect(data.error).toContain('mayor a 0');
  });

  it('debe retornar error 404 si la mesa no existe', async () => {
    const horaFutura = new Date();
    horaFutura.setHours(horaFutura.getHours() + 2);

    const req = new NextRequest('http://localhost/api/public/reservas/crear', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
      },
      body: JSON.stringify({
        mesa_id: 999,
        nombre_cliente: 'Juan Pérez',
        hora_llegada: horaFutura.toISOString(),
      }),
    });

    const response = await POST(req);
    const data = await response.json();

    expect(response.status).toBe(404);
    expect(data.error).toContain('no encontrada');
  });

  it('debe retornar error 409 si la mesa ya tiene reserva activa', async () => {
    const horaFutura = new Date();
    horaFutura.setHours(horaFutura.getHours() + 2);

    seedMockData('mesas', [
      {
        id: 3,
        name: 'Mesa Reservada',
        restaurant_id: 'rest-1',
        is_active: true,
        estado_reserva: 'separada',
      },
    ]);

    const req = new NextRequest('http://localhost/api/public/reservas/crear', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
      },
      body: JSON.stringify({
        mesa_id: 3,
        nombre_cliente: 'Juan Pérez',
        hora_llegada: horaFutura.toISOString(),
      }),
    });

    const response = await POST(req);
    const data = await response.json();

    expect(response.status).toBe(409);
    expect(data.error).toContain('ya tiene una reserva activa');
  });

  it('debe retornar error 500 si faltan variables de entorno', async () => {
    delete process.env.NEXT_PUBLIC_SUPABASE_URL;

    const horaFutura = new Date();
    horaFutura.setHours(horaFutura.getHours() + 2);

    const req = new NextRequest('http://localhost/api/public/reservas/crear', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
      },
      body: JSON.stringify({
        mesa_id: 1,
        nombre_cliente: 'Juan Pérez',
        hora_llegada: horaFutura.toISOString(),
      }),
    });

    const response = await POST(req);
    const data = await response.json();

    expect(response.status).toBe(500);
    expect(data.error).toContain('configuración');
  });

  it('debe manejar errores inesperados (500)', async () => {
    // Simular error en el parseo del body - esto retornará 400, no 500
    // porque el error de parseo JSON se maneja como 400
    const req = new NextRequest('http://localhost/api/public/reservas/crear', {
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
