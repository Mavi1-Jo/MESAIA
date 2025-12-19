/**
 * Pruebas unitarias para lib/mesas.js
 */

import {
  generarTokenMesa,
  obtenerTokenActivo,
  validarToken,
  refrescarToken,
  obtenerMesaCompleta,
} from '@/lib/mesas';
import { createMockSupabaseClient, seedMockData, resetMockData } from '../mocks/supabaseMock';

// Mock del módulo supabaseClient
jest.mock('@/lib/supabaseClient', () => ({
  supabaseServer: () => createMockSupabaseClient(),
}));

describe('mesas', () => {
  beforeEach(() => {
    resetMockData();
  });

  describe('generarTokenMesa', () => {
    it('debe generar un token para una mesa existente y activa', async () => {
      seedMockData('mesas', [
        {
          id: 1,
          restaurant_id: 'rest-1',
          name: 'Mesa 1',
          is_active: true,
        },
      ]);

      const resultado = await generarTokenMesa(1);

      expect(resultado.ok).toBe(true);
      expect(resultado.token).toBeDefined();
      expect(resultado.mesa.id).toBe(1);
    });

    it('debe lanzar error si la mesa no existe', async () => {
      await expect(generarTokenMesa(999)).rejects.toThrow('Mesa no encontrada');
    });

    it('debe lanzar error si la mesa está inactiva', async () => {
      seedMockData('mesas', [
        {
          id: 2,
          restaurant_id: 'rest-1',
          name: 'Mesa 2',
          is_active: false,
        },
      ]);

      await expect(generarTokenMesa(2)).rejects.toThrow('inactiva');
    });

    it('debe desactivar tokens anteriores al generar uno nuevo', async () => {
      seedMockData('mesas', [
        {
          id: 3,
          restaurant_id: 'rest-1',
          name: 'Mesa 3',
          is_active: true,
        },
      ]);

      seedMockData('mesa_tokens', [
        {
          id: 'token-1',
          mesa_id: 3,
          token: 'old-token',
          activo: true,
        },
      ]);

      await generarTokenMesa(3);

      // Verificar que el token anterior fue desactivado
      const tokens = require('../mocks/supabaseMock').getMockData('mesa_tokens');
      const oldToken = tokens.find((t: any) => t.token === 'old-token');
      expect(oldToken?.activo).toBe(false);
    });
  });

  describe('obtenerTokenActivo', () => {
    it('debe retornar el token activo de una mesa', async () => {
      seedMockData('mesas', [
        {
          id: 4,
          restaurant_id: 'rest-1',
          name: 'Mesa 4',
          is_active: true,
        },
      ]);

      seedMockData('mesa_tokens', [
        {
          id: 'token-2',
          mesa_id: 4,
          token: 'active-token',
          activo: true,
          creado_at: new Date().toISOString(),
        },
      ]);

      const token = await obtenerTokenActivo(4);

      expect(token).toBeDefined();
      expect(token?.token).toBe('active-token');
    });

    it('debe retornar null si no hay token activo', async () => {
      seedMockData('mesas', [
        {
          id: 5,
          restaurant_id: 'rest-1',
          name: 'Mesa 5',
          is_active: true,
        },
      ]);

      const token = await obtenerTokenActivo(5);

      expect(token).toBeNull();
    });
  });

  describe('validarToken', () => {
    it('debe validar un token activo correctamente', async () => {
      seedMockData('mesas', [
        {
          id: 6,
          restaurant_id: 'rest-1',
          name: 'Mesa 6',
          is_active: true,
        },
      ]);

      seedMockData('mesa_tokens', [
        {
          id: 'token-3',
          mesa_id: 6,
          token: 'valid-token',
          activo: true,
        },
      ]);

      const resultado = await validarToken('valid-token', '192.168.1.1', 'test-agent');

      expect(resultado.ok).toBe(true);
      expect(resultado.valido).toBe(true);
      expect(resultado.mesa).toBeDefined();
    });

    it('debe rechazar un token inválido', async () => {
      const resultado = await validarToken('invalid-token');

      expect(resultado.ok).toBe(false);
      expect(resultado.valido).toBe(false);
      expect(resultado.error).toContain('inválido');
    });

    it('debe rechazar token de mesa inactiva', async () => {
      seedMockData('mesas', [
        {
          id: 7,
          restaurant_id: 'rest-1',
          name: 'Mesa 7',
          is_active: false,
        },
      ]);

      seedMockData('mesa_tokens', [
        {
          id: 'token-4',
          mesa_id: 7,
          token: 'inactive-mesa-token',
          activo: true,
        },
      ]);

      const resultado = await validarToken('inactive-mesa-token');

      expect(resultado.ok).toBe(false);
      expect(resultado.valido).toBe(false);
    });
  });

  describe('refrescarToken', () => {
    it('debe refrescar el token de una mesa', async () => {
      seedMockData('mesas', [
        {
          id: 8,
          restaurant_id: 'rest-1',
          name: 'Mesa 8',
          is_active: true,
        },
      ]);

      const resultado = await refrescarToken(8);

      expect(resultado.ok).toBe(true);
      expect(resultado.token).toBeDefined();
    });
  });

  describe('obtenerMesaCompleta', () => {
    it('debe retornar información completa de una mesa', async () => {
      seedMockData('restaurants', [
        {
          id: 'rest-1',
          name: 'Restaurante Test',
          slug: 'rest-test',
        },
      ]);

      seedMockData('mesas', [
        {
          id: 9,
          restaurant_id: 'rest-1',
          name: 'Mesa 9',
          is_active: true,
        },
      ]);

      seedMockData('mesa_tokens', [
        {
          id: 'token-5',
          mesa_id: 9,
          token: 'complete-token',
          activo: true,
        },
      ]);

      const resultado = await obtenerMesaCompleta(9);

      expect(resultado.mesa).toBeDefined();
      expect(resultado.mesa.id).toBe(9);
      expect(resultado.tokenActivo).toBeDefined();
    });

    it('debe lanzar error si la mesa no existe', async () => {
      await expect(obtenerMesaCompleta(999)).rejects.toThrow('Mesa no encontrada');
    });
  });
});

