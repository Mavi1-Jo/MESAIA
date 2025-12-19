/**
 * Pruebas unitarias para lib/conciliacion.js
 */

import {
  generarConciliacion,
  obtenerConciliacionDelDia,
} from '@/lib/conciliacion';
import { createMockSupabaseClient, seedMockData, resetMockData } from '../mocks/supabaseMock';

// Mock del módulo supabaseClient
jest.mock('@/lib/supabaseClient', () => ({
  supabaseServer: () => createMockSupabaseClient(),
}));

describe('conciliacion', () => {
  beforeEach(() => {
    resetMockData();
  });

  describe('generarConciliacion', () => {
    it('debe generar una conciliación correctamente', async () => {
      const fecha = '2024-01-15';
      const fechaInicio = `${fecha}T00:00:00.000Z`;
      const fechaFin = `${fecha}T23:59:59.999Z`;

      seedMockData('pedidos', [
        {
          id: 'ped-1',
          restaurant_id: 'rest-1',
          mesa_id: 1,
          total_clp: 10000,
          status: 'pagado',
          created_at: fechaInicio,
        },
        {
          id: 'ped-2',
          restaurant_id: 'rest-1',
          mesa_id: 2,
          total_clp: 15000,
          status: 'cerrado',
          created_at: fechaInicio,
        },
      ]);

      seedMockData('pagos', [
        {
          id: 'pago-1',
          restaurant_id: 'rest-1',
          mesa_id: 1,
          monto: 10000,
          metodo: 'flow',
          fecha: fechaInicio,
        },
        {
          id: 'pago-2',
          restaurant_id: 'rest-1',
          mesa_id: 2,
          monto: 15000,
          metodo: 'pos_fisico',
          fecha: fechaInicio,
        },
      ]);

      const supabase = createMockSupabaseClient();
      const conciliacion = await generarConciliacion(supabase, 'rest-1', fecha);

      expect(conciliacion).toBeDefined();
      expect(conciliacion.restaurant_id).toBe('rest-1');
      expect(conciliacion.fecha).toBe(fecha);
      expect(conciliacion.total_pedidos).toBe(25000);
      expect(conciliacion.total_pagos).toBe(25000);
    });

    it('debe detectar diferencias entre pedidos y pagos', async () => {
      const fecha = '2024-01-16';
      const fechaInicio = `${fecha}T00:00:00.000Z`;

      seedMockData('pedidos', [
        {
          id: 'ped-3',
          restaurant_id: 'rest-2',
          mesa_id: 3,
          total_clp: 20000,
          status: 'pending',
          created_at: fechaInicio,
        },
      ]);

      seedMockData('pagos', [
        {
          id: 'pago-3',
          restaurant_id: 'rest-2',
          mesa_id: 3,
          monto: 10000,
          metodo: 'flow',
          fecha: fechaInicio,
        },
      ]);

      const supabase = createMockSupabaseClient();
      const conciliacion = await generarConciliacion(supabase, 'rest-2', fecha);

      expect(conciliacion.diferencia).toBe(10000);
      expect(conciliacion.alertas).toBeDefined();
      expect(conciliacion.alertas.length).toBeGreaterThan(0);
    });

    it('debe actualizar conciliación existente', async () => {
      const fecha = '2024-01-17';
      const fechaInicio = `${fecha}T00:00:00.000Z`;

      seedMockData('conciliacion_diaria', [
        {
          id: 'conc-1',
          restaurant_id: 'rest-3',
          fecha: fecha,
          total_pedidos: 10000,
          total_pagos: 10000,
          diferencia: 0,
          created_at: fechaInicio,
        },
      ]);

      seedMockData('pedidos', [
        {
          id: 'ped-4',
          restaurant_id: 'rest-3',
          mesa_id: 4,
          total_clp: 20000,
          status: 'pagado',
          created_at: fechaInicio,
        },
      ]);

      seedMockData('pagos', [
        {
          id: 'pago-4',
          restaurant_id: 'rest-3',
          mesa_id: 4,
          monto: 20000,
          metodo: 'flow',
          fecha: fechaInicio,
        },
      ]);

      const supabase = createMockSupabaseClient();
      const conciliacion = await generarConciliacion(supabase, 'rest-3', fecha);

      expect(conciliacion.total_pedidos).toBe(20000);
    });
  });

  describe('obtenerConciliacionDelDia', () => {
    it('debe obtener conciliación del día si existe', async () => {
      const fecha = '2024-01-18';

      seedMockData('conciliacion_diaria', [
        {
          id: 'conc-2',
          restaurant_id: 'rest-4',
          fecha: fecha,
          total_pedidos: 30000,
          total_pagos: 30000,
          diferencia: 0,
        },
      ]);

      const supabase = createMockSupabaseClient();
      const conciliacion = await obtenerConciliacionDelDia(supabase, 'rest-4', fecha);

      expect(conciliacion).toBeDefined();
      expect(conciliacion?.fecha).toBe(fecha);
    });

    it('debe retornar null si no existe conciliación', async () => {
      const supabase = createMockSupabaseClient();
      const conciliacion = await obtenerConciliacionDelDia(supabase, 'rest-999', '2024-01-19');

      expect(conciliacion).toBeNull();
    });
  });
});

