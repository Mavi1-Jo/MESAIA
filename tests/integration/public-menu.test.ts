/**
 * Pruebas de integración para /api/public/menu
 */

import { GET } from '@/app/api/public/menu/route';
import { NextRequest } from 'next/server';
import { seedMockData, resetMockData } from '../mocks/supabaseMock';
import { createMockSupabaseClient } from '../mocks/supabaseMock';

// Mock de createClient de Supabase
jest.mock('@supabase/supabase-js', () => ({
  createClient: jest.fn(() => createMockSupabaseClient()),
}));

describe('GET /api/public/menu', () => {
  beforeEach(() => {
    resetMockData();
    process.env.NEXT_PUBLIC_SUPABASE_URL = 'https://test.supabase.co';
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = 'test-anon-key';
  });

  it('debe retornar el menú completo de un restaurante', async () => {
    seedMockData('restaurants', [
      {
        id: 'rest-1',
        name: 'Restaurante Test',
        slug: 'rest-test',
        is_active: true,
      },
    ]);

    seedMockData('menu_categories', [
      {
        id: 'cat-1',
        name: 'Entradas',
        description: 'Platos para empezar',
        position: 1,
        restaurant_id: 'rest-1',
        is_active: true,
      },
      {
        id: 'cat-2',
        name: 'Platos Principales',
        description: 'Platos principales',
        position: 2,
        restaurant_id: 'rest-1',
        is_active: true,
      },
    ]);

    seedMockData('productos', [
      {
        id: 'prod-1',
        name: 'Hamburguesa',
        description: 'Deliciosa hamburguesa',
        price_clp: 8500,
        restaurant_id: 'rest-1',
        category_id: 'cat-2',
        is_available: true,
        stock: 10,
      },
      {
        id: 'prod-2',
        name: 'Papas Fritas',
        description: 'Papas crujientes',
        price_clp: 3000,
        restaurant_id: 'rest-1',
        category_id: 'cat-1',
        is_available: true,
        stock: 20,
      },
    ]);

    const req = new NextRequest('http://localhost/api/public/menu?restaurant_id=rest-1');

    const response = await GET(req);
    const data = await response.json();

    expect(response.status).toBe(200);
    expect(data.restaurant).toBeDefined();
    expect(data.restaurant.id).toBe('rest-1');
    expect(data.categories).toBeDefined();
    expect(data.categories.length).toBeGreaterThan(0);
    expect(data.total_items).toBeGreaterThan(0);
  });

  it('debe retornar error 400 si falta restaurant_id', async () => {
    const req = new NextRequest('http://localhost/api/public/menu');

    const response = await GET(req);
    const data = await response.json();

    expect(response.status).toBe(400);
    expect(data.error).toContain('restaurant_id');
  });

  it('debe retornar error 404 si el restaurante no existe', async () => {
    const req = new NextRequest('http://localhost/api/public/menu?restaurant_id=rest-inexistente');

    const response = await GET(req);
    const data = await response.json();

    expect(response.status).toBe(404);
    expect(data.error).toContain('no encontrado');
  });

  it('debe retornar error 404 si el restaurante está inactivo', async () => {
    seedMockData('restaurants', [
      {
        id: 'rest-2',
        name: 'Restaurante Inactivo',
        slug: 'rest-inactivo',
        is_active: false,
      },
    ]);

    const req = new NextRequest('http://localhost/api/public/menu?restaurant_id=rest-2');

    const response = await GET(req);
    const data = await response.json();

    expect(response.status).toBe(404);
  });

  it('debe filtrar productos sin stock', async () => {
    seedMockData('restaurants', [
      {
        id: 'rest-3',
        name: 'Restaurante Test',
        slug: 'rest-test',
        is_active: true,
      },
    ]);

    seedMockData('menu_categories', [
      {
        id: 'cat-3',
        name: 'Platos',
        position: 1,
        restaurant_id: 'rest-3',
        is_active: true,
      },
    ]);

    seedMockData('productos', [
      {
        id: 'prod-3',
        name: 'Producto con Stock',
        price_clp: 5000,
        restaurant_id: 'rest-3',
        category_id: 'cat-3',
        is_available: true,
        stock: 5,
      },
      {
        id: 'prod-4',
        name: 'Producto sin Stock',
        price_clp: 6000,
        restaurant_id: 'rest-3',
        category_id: 'cat-3',
        is_available: true,
        stock: 0,
      },
    ]);

    const req = new NextRequest('http://localhost/api/public/menu?restaurant_id=rest-3');

    const response = await GET(req);
    const data = await response.json();

    expect(response.status).toBe(200);
    const allItems = data.categories.flatMap((cat: any) => cat.items);
    const productoConStock = allItems.find((item: any) => item.name === 'Producto con Stock');
    const productoSinStock = allItems.find((item: any) => item.name === 'Producto sin Stock');

    expect(productoConStock).toBeDefined();
    expect(productoSinStock).toBeUndefined();
  });

  it('debe retornar error 500 si faltan variables de entorno', async () => {
    delete process.env.NEXT_PUBLIC_SUPABASE_URL;

    const req = new NextRequest('http://localhost/api/public/menu?restaurant_id=rest-1');

    const response = await GET(req);
    const data = await response.json();

    expect(response.status).toBe(500);
    expect(data.error).toContain('configuración');
  });

  it('debe manejar errores inesperados (500)', async () => {
    // Simular error en la base de datos
    jest.spyOn(require('@supabase/supabase-js'), 'createClient').mockImplementation(() => {
      throw new Error('Error inesperado');
    });

    const req = new NextRequest('http://localhost/api/public/menu?restaurant_id=rest-1');

    const response = await GET(req);
    const data = await response.json();

    expect(response.status).toBe(500);
  });
});
