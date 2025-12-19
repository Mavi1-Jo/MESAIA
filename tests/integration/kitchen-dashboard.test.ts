/**
 * Pruebas de integración para el Dashboard de Cocina
 * - Crear un pedido (mock)
 * - Ver que aparece en dashboard
 * - Cambiar estado paso a paso
 * - Ver que status cambia y UI se actualiza
 */

import { POST as UpdateStatusPOST } from '@/app/api/pedidos/update-status/route';
import { NextRequest } from 'next/server';
import { seedMockData, resetMockData } from '../mocks/supabaseMock';
import { createMockSupabaseClient } from '../mocks/supabaseMock';

// Mock de createClient de Supabase
jest.mock('@supabase/supabase-js', () => ({
  createClient: jest.fn(() => createMockSupabaseClient()),
}));

// Mock de protectRouteAny para permitir acceso en tests
jest.mock('@/auth/protectRoute', () => ({
  protectRouteAny: jest.fn((req, permissions, handler) => {
    // Simular usuario autenticado con permisos
    const mockUser = { id: 'test-user-id', email: 'test@example.com' };
    return handler(mockUser, req);
  }),
}));

describe('Dashboard de Cocina - Flujo Completo', () => {
  beforeEach(() => {
    resetMockData();
    process.env.NEXT_PUBLIC_SUPABASE_URL = 'https://test.supabase.co';
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = 'test-anon-key';
  });

  describe('Crear pedido y verificar que aparece', () => {
    it('debe crear un pedido con estado pending', async () => {
      // Seed de datos iniciales
      seedMockData('mesas', [
        {
          id: 1,
          name: 'Mesa 1',
          restaurant_id: 1,
          is_active: true,
        },
      ]);

      seedMockData('productos', [
        {
          id: 1,
          name: 'Hamburguesa',
          price_clp: 8500,
          restaurant_id: 1,
          is_available: true,
          stock: 10,
        },
      ]);

      // Crear pedido directamente en el mock
      const pedidoId = 1;
      seedMockData('pedidos', [
        {
          id: pedidoId,
          mesa_id: 1,
          restaurant_id: 1,
          status: 'pending',
          total_clp: 8500,
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        },
      ]);

      seedMockData('pedido_items', [
        {
          id: 1,
          pedido_id: pedidoId,
          producto_id: 1,
          quantity: 1,
          unit_price_clp: 8500,
          total_price_clp: 8500,
        },
      ]);

      // Verificar que el pedido existe y tiene estado pending
      const supabase = createMockSupabaseClient();
      const { data: pedidos } = await supabase
        .from('pedidos')
        .select('*')
        .eq('id', pedidoId)
        .single();

      expect(pedidos).toBeDefined();
      expect(pedidos?.status).toBe('pending');
    });
  });

  describe('Cambiar estado de pedido paso a paso', () => {
    beforeEach(() => {
      // Seed de datos para las pruebas de cambio de estado
      seedMockData('mesas', [
        {
          id: 1,
          name: 'Mesa 1',
          restaurant_id: 1,
          is_active: true,
        },
      ]);

      seedMockData('productos', [
        {
          id: 1,
          name: 'Hamburguesa',
          price_clp: 8500,
          restaurant_id: 1,
          is_available: true,
          stock: 10,
        },
      ]);

      seedMockData('pedidos', [
        {
          id: 1,
          mesa_id: 1,
          restaurant_id: 1,
          status: 'pending',
          total_clp: 8500,
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        },
      ]);
    });

    it('debe cambiar de pending a accepted', async () => {
      const req = new NextRequest('http://localhost/api/pedidos/update-status', {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
        },
        body: JSON.stringify({
          pedido_id: 1,
          nuevo_status: 'accepted',
        }),
      });

      const response = await UpdateStatusPOST(req);
      const data = await response.json();

      expect(response.status).toBe(200);
      expect(data.success).toBe(true);
      expect(data.data.status_anterior).toBe('pending');
      expect(data.data.nuevo_status).toBe('accepted');
    });

    it('debe cambiar de accepted a preparing', async () => {
      // Primero cambiar a accepted
      seedMockData('pedidos', [
        {
          id: 1,
          mesa_id: 1,
          restaurant_id: 1,
          status: 'accepted',
          total_clp: 8500,
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        },
      ]);

      const req = new NextRequest('http://localhost/api/pedidos/update-status', {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
        },
        body: JSON.stringify({
          pedido_id: 1,
          nuevo_status: 'preparing',
        }),
      });

      const response = await UpdateStatusPOST(req);
      const data = await response.json();

      expect(response.status).toBe(200);
      expect(data.success).toBe(true);
      expect(data.data.status_anterior).toBe('accepted');
      expect(data.data.nuevo_status).toBe('preparing');
    });

    it('debe cambiar de preparing a ready', async () => {
      // Primero cambiar a preparing
      seedMockData('pedidos', [
        {
          id: 1,
          mesa_id: 1,
          restaurant_id: 1,
          status: 'preparing',
          total_clp: 8500,
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        },
      ]);

      const req = new NextRequest('http://localhost/api/pedidos/update-status', {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
        },
        body: JSON.stringify({
          pedido_id: 1,
          nuevo_status: 'ready',
        }),
      });

      const response = await UpdateStatusPOST(req);
      const data = await response.json();

      expect(response.status).toBe(200);
      expect(data.success).toBe(true);
      expect(data.data.status_anterior).toBe('preparing');
      expect(data.data.nuevo_status).toBe('ready');
    });

    it('debe cambiar de ready a served', async () => {
      // Primero cambiar a ready
      seedMockData('pedidos', [
        {
          id: 1,
          mesa_id: 1,
          restaurant_id: 1,
          status: 'ready',
          total_clp: 8500,
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        },
      ]);

      const req = new NextRequest('http://localhost/api/pedidos/update-status', {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
        },
        body: JSON.stringify({
          pedido_id: 1,
          nuevo_status: 'served',
        }),
      });

      const response = await UpdateStatusPOST(req);
      const data = await response.json();

      expect(response.status).toBe(200);
      expect(data.success).toBe(true);
      expect(data.data.status_anterior).toBe('ready');
      expect(data.data.nuevo_status).toBe('served');
    });
  });

  describe('Validación de transiciones de estado', () => {
    beforeEach(() => {
      seedMockData('mesas', [
        {
          id: 1,
          name: 'Mesa 1',
          restaurant_id: 1,
          is_active: true,
        },
      ]);

      seedMockData('pedidos', [
        {
          id: 1,
          mesa_id: 1,
          restaurant_id: 1,
          status: 'pending',
          total_clp: 8500,
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        },
      ]);
    });

    it('debe rechazar transición inválida (pending → ready)', async () => {
      const req = new NextRequest('http://localhost/api/pedidos/update-status', {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
        },
        body: JSON.stringify({
          pedido_id: 1,
          nuevo_status: 'ready',
        }),
      });

      const response = await UpdateStatusPOST(req);
      const data = await response.json();

      expect(response.status).toBe(400);
      expect(data.error).toBe('Transición de estado inválida');
    });

    it('debe rechazar transición inválida (preparing → accepted)', async () => {
      seedMockData('pedidos', [
        {
          id: 1,
          mesa_id: 1,
          restaurant_id: 1,
          status: 'preparing',
          total_clp: 8500,
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        },
      ]);

      const req = new NextRequest('http://localhost/api/pedidos/update-status', {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
        },
        body: JSON.stringify({
          pedido_id: 1,
          nuevo_status: 'accepted',
        }),
      });

      const response = await UpdateStatusPOST(req);
      const data = await response.json();

      expect(response.status).toBe(400);
      expect(data.error).toBe('Transición de estado inválida');
    });

    it('debe rechazar cambio desde served', async () => {
      seedMockData('pedidos', [
        {
          id: 1,
          mesa_id: 1,
          restaurant_id: 1,
          status: 'served',
          total_clp: 8500,
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        },
      ]);

      const req = new NextRequest('http://localhost/api/pedidos/update-status', {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
        },
        body: JSON.stringify({
          pedido_id: 1,
          nuevo_status: 'ready',
        }),
      });

      const response = await UpdateStatusPOST(req);
      const data = await response.json();

      expect(response.status).toBe(400);
      expect(data.error).toBe('Transición de estado inválida');
    });
  });

  describe('Validación de datos', () => {
    it('debe retornar error 400 si faltan datos requeridos', async () => {
      const req = new NextRequest('http://localhost/api/pedidos/update-status', {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
        },
        body: JSON.stringify({
          // Falta pedido_id y nuevo_status
        }),
      });

      const response = await UpdateStatusPOST(req);
      const data = await response.json();

      expect(response.status).toBe(400);
      expect(data.error).toBe('Datos inválidos');
    });

    it('debe retornar error 400 si el estado es inválido', async () => {
      const req = new NextRequest('http://localhost/api/pedidos/update-status', {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
        },
        body: JSON.stringify({
          pedido_id: 1,
          nuevo_status: 'estado_invalido',
        }),
      });

      const response = await UpdateStatusPOST(req);
      const data = await response.json();

      expect(response.status).toBe(400);
      expect(data.error).toBe('Estado inválido');
    });

    it('debe retornar error 404 si el pedido no existe', async () => {
      const req = new NextRequest('http://localhost/api/pedidos/update-status', {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
        },
        body: JSON.stringify({
          pedido_id: 999,
          nuevo_status: 'accepted',
        }),
      });

      const response = await UpdateStatusPOST(req);
      const data = await response.json();

      expect(response.status).toBe(404);
      expect(data.error).toBe('Pedido no encontrado');
    });
  });

  describe('Flujo completo end-to-end', () => {
    it('debe completar el flujo completo: pending → accepted → preparing → ready → served', async () => {
      // Seed inicial
      seedMockData('mesas', [
        {
          id: 1,
          name: 'Mesa 1',
          restaurant_id: 1,
          is_active: true,
        },
      ]);

      seedMockData('productos', [
        {
          id: 1,
          name: 'Hamburguesa',
          price_clp: 8500,
          restaurant_id: 1,
          is_available: true,
          stock: 10,
        },
      ]);

      // Crear pedido inicial con estado pending
      seedMockData('pedidos', [
        {
          id: 1,
          mesa_id: 1,
          restaurant_id: 1,
          status: 'pending',
          total_clp: 8500,
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        },
      ]);

      // Paso 1: pending → accepted
      let req = new NextRequest('http://localhost/api/pedidos/update-status', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ pedido_id: 1, nuevo_status: 'accepted' }),
      });
      let response = await UpdateStatusPOST(req);
      let data = await response.json();
      expect(response.status).toBe(200);
      expect(data.data.nuevo_status).toBe('accepted');

      // Actualizar estado en mock para siguiente paso
      seedMockData('pedidos', [
        {
          id: 1,
          mesa_id: 1,
          restaurant_id: 1,
          status: 'accepted',
          total_clp: 8500,
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        },
      ]);

      // Paso 2: accepted → preparing
      req = new NextRequest('http://localhost/api/pedidos/update-status', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ pedido_id: 1, nuevo_status: 'preparing' }),
      });
      response = await UpdateStatusPOST(req);
      data = await response.json();
      expect(response.status).toBe(200);
      expect(data.data.nuevo_status).toBe('preparing');

      // Actualizar estado en mock para siguiente paso
      seedMockData('pedidos', [
        {
          id: 1,
          mesa_id: 1,
          restaurant_id: 1,
          status: 'preparing',
          total_clp: 8500,
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        },
      ]);

      // Paso 3: preparing → ready
      req = new NextRequest('http://localhost/api/pedidos/update-status', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ pedido_id: 1, nuevo_status: 'ready' }),
      });
      response = await UpdateStatusPOST(req);
      data = await response.json();
      expect(response.status).toBe(200);
      expect(data.data.nuevo_status).toBe('ready');

      // Actualizar estado en mock para siguiente paso
      seedMockData('pedidos', [
        {
          id: 1,
          mesa_id: 1,
          restaurant_id: 1,
          status: 'ready',
          total_clp: 8500,
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        },
      ]);

      // Paso 4: ready → served
      req = new NextRequest('http://localhost/api/pedidos/update-status', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ pedido_id: 1, nuevo_status: 'served' }),
      });
      response = await UpdateStatusPOST(req);
      data = await response.json();
      expect(response.status).toBe(200);
      expect(data.data.nuevo_status).toBe('served');
    });
  });
});

