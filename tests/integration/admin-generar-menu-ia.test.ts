/**
 * Pruebas de integración para /api/admin/generar-menu-ia
 */

import { POST } from '@/app/api/admin/generar-menu-ia/route';
import { NextRequest } from 'next/server';
import { seedMockData, resetMockData } from '../mocks/supabaseMock';
import { createMockSupabaseClient } from '../mocks/supabaseMock';

// Mock del módulo supabaseClient
jest.mock('@/lib/supabaseClient', () => ({
  supabaseServer: () => createMockSupabaseClient(),
}));

// Mock de iaMenu
jest.mock('@/lib/iaMenu', () => ({
  generarTextoMenuIA: jest.fn((producto) => ({
    descripcion_ia: `Descripción IA para ${producto.nombre}`,
    tags_ia: 'popular,recomendado',
    upsell_ia: 'Perfecto para compartir',
  })),
}));

describe('POST /api/admin/generar-menu-ia', () => {
  beforeEach(() => {
    resetMockData();
    process.env.ADMIN_API_KEY = 'test-admin-api-key';
  });

  it('debe generar contenido IA para todos los productos', async () => {
    seedMockData('productos', [
      {
        id: 'prod-1',
        name: 'Hamburguesa',
        description: 'Deliciosa hamburguesa',
        price_clp: 8500,
        restaurant_id: 'rest-1',
        is_available: true,
      },
      {
        id: 'prod-2',
        name: 'Papas Fritas',
        description: 'Papas crujientes',
        price_clp: 3000,
        restaurant_id: 'rest-1',
        is_available: true,
      },
    ]);

    const req = new NextRequest('http://localhost/api/admin/generar-menu-ia', {
      method: 'POST',
      headers: {
        'x-api-key': 'test-admin-api-key',
        'content-type': 'application/json',
      },
      body: JSON.stringify({ modo: 'todos' }),
    });

    const response = await POST(req);
    const data = await response.json();

    expect(response.status).toBe(200);
    expect(data.procesados).toBe(2);
    expect(data.actualizados.length).toBe(2);
    expect(data.errores.length).toBe(0);
  });

  it('debe procesar solo productos sin descripción IA cuando modo es solo_vacios', async () => {
    seedMockData('productos', [
      {
        id: 'prod-3',
        name: 'Producto sin IA',
        description: 'Sin descripción IA',
        price_clp: 5000,
        restaurant_id: 'rest-1',
        is_available: true,
        descripcion_ia: null,
      },
      {
        id: 'prod-4',
        name: 'Producto con IA',
        description: 'Con descripción IA',
        price_clp: 6000,
        restaurant_id: 'rest-1',
        is_available: true,
        descripcion_ia: 'Ya tiene descripción',
      },
    ]);

    const req = new NextRequest('http://localhost/api/admin/generar-menu-ia', {
      method: 'POST',
      headers: {
        'x-api-key': 'test-admin-api-key',
        'content-type': 'application/json',
      },
      body: JSON.stringify({ modo: 'solo_vacios' }),
    });

    const response = await POST(req);
    const data = await response.json();

    expect(response.status).toBe(200);
    expect(data.procesados).toBe(1);
    expect(data.actualizados.length).toBe(1);
  });

  it('debe retornar error 400 si falta el campo modo', async () => {
    const req = new NextRequest('http://localhost/api/admin/generar-menu-ia', {
      method: 'POST',
      headers: {
        'x-api-key': 'test-admin-api-key',
        'content-type': 'application/json',
      },
      body: JSON.stringify({}),
    });

    const response = await POST(req);
    const data = await response.json();

    expect(response.status).toBe(400);
    expect(data.error).toBe('Bad Request');
  });

  it('debe retornar error 400 si el modo es inválido', async () => {
    const req = new NextRequest('http://localhost/api/admin/generar-menu-ia', {
      method: 'POST',
      headers: {
        'x-api-key': 'test-admin-api-key',
        'content-type': 'application/json',
      },
      body: JSON.stringify({ modo: 'modo_invalido' }),
    });

    const response = await POST(req);
    const data = await response.json();

    expect(response.status).toBe(400);
    expect(data.error).toBe('Bad Request');
  });

  it('debe retornar error 400 si el body no es JSON válido', async () => {
    const req = new NextRequest('http://localhost/api/admin/generar-menu-ia', {
      method: 'POST',
      headers: {
        'x-api-key': 'test-admin-api-key',
        'content-type': 'application/json',
      },
      body: 'invalid json',
    });

    const response = await POST(req);
    const data = await response.json();

    expect(response.status).toBe(400);
    expect(data.error).toBe('Bad Request');
  });

  it('debe retornar mensaje cuando no hay productos para procesar', async () => {
    const req = new NextRequest('http://localhost/api/admin/generar-menu-ia', {
      method: 'POST',
      headers: {
        'x-api-key': 'test-admin-api-key',
        'content-type': 'application/json',
      },
      body: JSON.stringify({ modo: 'todos' }),
    });

    const response = await POST(req);
    const data = await response.json();

    expect(response.status).toBe(200);
    expect(data.procesados).toBe(0);
    expect(data.mensaje).toContain('No hay productos');
  });

  it('debe manejar errores inesperados (500)', async () => {
    // Simular error en la base de datos
    jest.spyOn(require('../mocks/supabaseMock'), 'createMockSupabaseClient').mockImplementation(() => {
      const client = createMockSupabaseClient();
      client.from = jest.fn(() => {
        throw new Error('Error de base de datos');
      });
      return client;
    });

    const req = new NextRequest('http://localhost/api/admin/generar-menu-ia', {
      method: 'POST',
      headers: {
        'x-api-key': 'test-admin-api-key',
        'content-type': 'application/json',
      },
      body: JSON.stringify({ modo: 'todos' }),
    });

    const response = await POST(req);
    const data = await response.json();

    expect(response.status).toBe(500);
    expect(data.error).toBe('Internal Server Error');
  });
});
