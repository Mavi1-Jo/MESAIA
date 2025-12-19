/**
 * Pruebas de integración para /api/public/pedidos/[pedidoId]/estado
 */

import { GET } from '@/app/api/public/pedidos/[pedidoId]/estado/route';
import { NextRequest } from 'next/server';
import { seedMockData, resetMockData } from '../mocks/supabaseMock';
import { createMockSupabaseClient } from '../mocks/supabaseMock';

// Mock de createClient de Supabase
jest.mock('@supabase/supabase-js', () => ({
  createClient: jest.fn(() => createMockSupabaseClient()),
}));

describe('GET /api/public/pedidos/[pedidoId]/estado', () => {
  beforeEach(() => {
    resetMockData();
    process.env.NEXT_PUBLIC_SUPABASE_URL = 'https://test.supabase.co';
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = 'test-anon-key';
  });

  it('debe retornar el estado de un pedido correctamente', async () => {
    seedMockData('pedidos', [
      {
        id: 'ped-1',
        restaurant_id: 'rest-1',
        mesa_id: 1,
        status: 'preparing',
        subtotal_clp: 10000,
        discount_clp: 0,
        total_clp: 10000,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      },
    ]);

    seedMockData('pedido_items', [
      {
        id: 'item-1',
        pedido_id: 'ped-1',
        producto_id: 'prod-1',
        quantity: 2,
        unit_price_clp: 5000,
        total_price_clp: 10000,
      },
    ]);

    seedMockData('mesas', [
      {
        id: 1,
        name: 'Mesa 1',
      },
    ]);

    seedMockData('restaurants', [
      {
        id: 'rest-1',
        name: 'Restaurante Test',
        slug: 'rest-test',
      },
    ]);

    seedMockData('productos', [
      {
        id: 'prod-1',
        name: 'Hamburguesa',
      },
    ]);

    const req = new NextRequest('http://localhost/api/public/pedidos/ped-1/estado');

    const response = await GET(req, { params: { pedidoId: 'ped-1' } });
    const data = await response.json();

    expect(response.status).toBe(200);
    expect(data.pedido).toBeDefined();
    expect(data.pedido.id).toBe('ped-1');
    expect(data.pedido.status).toBe('preparing');
    expect(data.pedido.status_label).toBe('En preparación');
    expect(data.items).toBeDefined();
    expect(data.items.length).toBeGreaterThan(0);
  });

  it('debe retornar error 400 si falta el pedidoId', async () => {
    const req = new NextRequest('http://localhost/api/public/pedidos/estado');

    const response = await GET(req, { params: { pedidoId: '' } });
    const data = await response.json();

    expect(response.status).toBe(400);
    expect(data.error).toContain('ID de pedido requerido');
  });

  it('debe retornar error 404 si el pedido no existe', async () => {
    const req = new NextRequest('http://localhost/api/public/pedidos/ped-inexistente/estado');

    const response = await GET(req, { params: { pedidoId: 'ped-inexistente' } });
    const data = await response.json();

    expect(response.status).toBe(404);
    expect(data.error).toContain('no encontrado');
  });

  it('debe incluir información de la mesa y restaurante', async () => {
    seedMockData('pedidos', [
      {
        id: 'ped-2',
        restaurant_id: 'rest-2',
        mesa_id: 2,
        status: 'ready',
        subtotal_clp: 15000,
        discount_clp: 0,
        total_clp: 15000,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      },
    ]);

    seedMockData('pedido_items', []);

    seedMockData('mesas', [
      {
        id: 2,
        name: 'Mesa 2',
      },
    ]);

    seedMockData('restaurants', [
      {
        id: 'rest-2',
        name: 'Restaurante 2',
        slug: 'rest-2',
      },
    ]);

    const req = new NextRequest('http://localhost/api/public/pedidos/ped-2/estado');

    const response = await GET(req, { params: { pedidoId: 'ped-2' } });
    const data = await response.json();

    expect(response.status).toBe(200);
    expect(data.mesa).toBeDefined();
    expect(data.mesa.id).toBe(2);
    expect(data.restaurant).toBeDefined();
    expect(data.restaurant.id).toBe('rest-2');
  });

  it('debe mapear correctamente los estados a etiquetas', async () => {
    const estados = ['draft', 'pending', 'confirmed', 'preparing', 'ready', 'served', 'completed', 'cancelled'];
    const estadosMap: Record<string, string> = {
      draft: 'Borrador',
      pending: 'Pendiente',
      confirmed: 'Confirmado',
      preparing: 'En preparación',
      ready: 'Listo',
      served: 'Servido',
      completed: 'Completado',
      cancelled: 'Cancelado',
    };

    for (const estado of estados) {
      seedMockData('pedidos', [
        {
          id: `ped-${estado}`,
          restaurant_id: 'rest-1',
          mesa_id: 1,
          status: estado,
          subtotal_clp: 10000,
          discount_clp: 0,
          total_clp: 10000,
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        },
      ]);

      seedMockData('pedido_items', []);

      const req = new NextRequest(`http://localhost/api/public/pedidos/ped-${estado}/estado`);

      const response = await GET(req, { params: { pedidoId: `ped-${estado}` } });
      const data = await response.json();

      expect(response.status).toBe(200);
      expect(data.pedido.status_label).toBe(estadosMap[estado]);
    }
  });

  it('debe retornar error 500 si faltan variables de entorno', async () => {
    delete process.env.NEXT_PUBLIC_SUPABASE_URL;

    const req = new NextRequest('http://localhost/api/public/pedidos/ped-1/estado');

    const response = await GET(req, { params: { pedidoId: 'ped-1' } });
    const data = await response.json();

    expect(response.status).toBe(500);
    expect(data.error).toContain('configuración');
  });

  it('debe manejar errores inesperados (500)', async () => {
    // Simular error en la base de datos
    jest.spyOn(require('@supabase/supabase-js'), 'createClient').mockImplementation(() => {
      throw new Error('Error inesperado');
    });

    const req = new NextRequest('http://localhost/api/public/pedidos/ped-1/estado');

    const response = await GET(req, { params: { pedidoId: 'ped-1' } });
    const data = await response.json();

    expect(response.status).toBe(500);
  });
});
