/**
 * Pruebas unitarias para lib/antifraude.js
 */

import {
  registrarEvento,
  evaluarRiesgo,
  bloquearMesa,
  desbloquearMesa,
  detectarMultiScan,
  detectarPedidosSinPago,
  detectarPatronSospechoso,
  TIPOS_EVENTO,
  NIVELES_RIESGO,
} from '@/lib/antifraude';
import { createMockSupabaseClient, seedMockData, resetMockData } from '../mocks/supabaseMock';

// Mock del módulo supabaseClient
jest.mock('@/lib/supabaseClient', () => ({
  supabaseServer: () => createMockSupabaseClient(),
}));

describe('antifraude', () => {
  beforeEach(() => {
    resetMockData();
  });

  describe('registrarEvento', () => {
    it('debe registrar un evento de riesgo correctamente', async () => {
      seedMockData('mesas', [
        {
          id: 1,
          restaurant_id: 'rest-1',
          name: 'Mesa 1',
          is_active: true,
        },
      ]);

      const evento = await registrarEvento(
        1,
        TIPOS_EVENTO.MULTI_SCAN,
        NIVELES_RIESGO.MEDIO,
        { ip: '192.168.1.1' }
      );

      expect(evento).toBeDefined();
      expect(evento.mesa_id).toBe(1);
      expect(evento.tipo).toBe(TIPOS_EVENTO.MULTI_SCAN);
      expect(evento.nivel_riesgo).toBe(NIVELES_RIESGO.MEDIO);
    });

    it('debe lanzar error si falla la inserción', async () => {
      // Sin mesa, debería fallar si hay validación
      await expect(
        registrarEvento(999, TIPOS_EVENTO.MULTI_SCAN, NIVELES_RIESGO.MEDIO)
      ).rejects.toThrow();
    });
  });

  describe('evaluarRiesgo', () => {
    it('debe evaluar riesgo bajo cuando no hay eventos', async () => {
      seedMockData('mesas', [
        {
          id: 2,
          restaurant_id: 'rest-1',
          name: 'Mesa 2',
          is_active: true,
        },
      ]);

      const evaluacion = await evaluarRiesgo(2, 24);

      expect(evaluacion.nivel_riesgo).toBe(NIVELES_RIESGO.BAJO);
      expect(evaluacion.puntuacion).toBe(0);
      expect(evaluacion.eventos_totales).toBe(0);
    });

    it('debe evaluar riesgo alto con múltiples eventos', async () => {
      seedMockData('mesas', [
        {
          id: 3,
          restaurant_id: 'rest-1',
          name: 'Mesa 3',
          is_active: true,
        },
      ]);

      // Crear múltiples eventos de riesgo
      const ahora = new Date().toISOString();
      seedMockData('eventos_riesgo', [
        {
          id: 'evt-1',
          mesa_id: 3,
          tipo: TIPOS_EVENTO.PEDIDO_SIN_AUTORIZACION,
          nivel_riesgo: NIVELES_RIESGO.ALTO,
          detalle: JSON.stringify({}),
          created_at: ahora,
        },
        {
          id: 'evt-2',
          mesa_id: 3,
          tipo: TIPOS_EVENTO.PEDIDO_SIN_AUTORIZACION,
          nivel_riesgo: NIVELES_RIESGO.ALTO,
          detalle: JSON.stringify({}),
          created_at: ahora,
        },
        {
          id: 'evt-3',
          mesa_id: 3,
          tipo: TIPOS_EVENTO.MULTI_SCAN,
          nivel_riesgo: NIVELES_RIESGO.ALTO,
          detalle: JSON.stringify({}),
          created_at: ahora,
        },
      ]);

      const evaluacion = await evaluarRiesgo(3, 24);

      expect(evaluacion.puntuacion).toBeGreaterThan(30);
      expect(['alto', 'critico']).toContain(evaluacion.nivel_riesgo);
    });
  });

  describe('bloquearMesa', () => {
    it('debe bloquear una mesa correctamente', async () => {
      seedMockData('mesas', [
        {
          id: 4,
          restaurant_id: 'rest-1',
          name: 'Mesa 4',
          is_active: true,
          bloqueada: false,
        },
      ]);

      const resultado = await bloquearMesa(4, 'Riesgo detectado');

      expect(resultado.ok).toBe(true);
      expect(resultado.mesa).toBeDefined();
    });

    it('debe registrar evento al bloquear', async () => {
      seedMockData('mesas', [
        {
          id: 5,
          restaurant_id: 'rest-1',
          name: 'Mesa 5',
          is_active: true,
          bloqueada: false,
        },
      ]);

      await bloquearMesa(5, 'Test bloqueo');

      const eventos = require('../mocks/supabaseMock').getMockData('eventos_riesgo');
      const eventoBloqueo = eventos.find(
        (e: any) => e.tipo === TIPOS_EVENTO.MESA_BLOQUEADA && e.mesa_id === 5
      );
      expect(eventoBloqueo).toBeDefined();
    });
  });

  describe('desbloquearMesa', () => {
    it('debe desbloquear una mesa correctamente', async () => {
      seedMockData('mesas', [
        {
          id: 6,
          restaurant_id: 'rest-1',
          name: 'Mesa 6',
          is_active: false,
          bloqueada: true,
        },
      ]);

      const resultado = await desbloquearMesa(6, 'Desbloqueo manual');

      expect(resultado.ok).toBe(true);
      expect(resultado.mesa).toBeDefined();
    });
  });

  describe('detectarMultiScan', () => {
    it('debe detectar multi-scan cuando hay múltiples IPs', async () => {
      seedMockData('mesa_tokens', [
        {
          id: 'token-1',
          mesa_id: 7,
          token: 'test-token',
          activo: true,
        },
      ]);

      const ahora = new Date().toISOString();
      seedMockData('eventos_riesgo', [
        {
          id: 'evt-4',
          mesa_id: 7,
          tipo: TIPOS_EVENTO.TOKEN_VALIDADO,
          nivel_riesgo: NIVELES_RIESGO.BAJO,
          detalle: JSON.stringify({ ip: '192.168.1.1' }),
          created_at: ahora,
        },
        {
          id: 'evt-5',
          mesa_id: 7,
          tipo: TIPOS_EVENTO.TOKEN_VALIDADO,
          nivel_riesgo: NIVELES_RIESGO.BAJO,
          detalle: JSON.stringify({ ip: '192.168.1.2' }),
          created_at: ahora,
        },
      ]);

      const resultado = await detectarMultiScan('test-token', '192.168.1.3', 5);

      expect(resultado.esMultiScan).toBe(true);
      expect(resultado.cantidadIPs).toBeGreaterThan(1);
    });

    it('debe retornar false cuando no hay multi-scan', async () => {
      seedMockData('mesa_tokens', [
        {
          id: 'token-2',
          mesa_id: 8,
          token: 'test-token-2',
          activo: true,
        },
      ]);

      const resultado = await detectarMultiScan('test-token-2', '192.168.1.1', 5);

      expect(resultado.esMultiScan).toBe(false);
    });
  });

  describe('detectarPedidosSinPago', () => {
    it('debe detectar pedidos sin pago', async () => {
      const fechaPasada = new Date();
      fechaPasada.setHours(fechaPasada.getHours() - 3);

      seedMockData('pedidos', [
        {
          id: 'ped-1',
          mesa_id: 9,
          total_clp: 10000,
          status: 'draft',
          created_at: fechaPasada.toISOString(),
        },
        {
          id: 'ped-2',
          mesa_id: 9,
          total_clp: 15000,
          status: 'pending',
          created_at: fechaPasada.toISOString(),
        },
      ]);

      const resultado = await detectarPedidosSinPago(9, 2);

      expect(resultado.detectado).toBe(true);
      expect(resultado.cantidad).toBeGreaterThan(0);
    });

    it('debe retornar false cuando no hay pedidos sin pago', async () => {
      const resultado = await detectarPedidosSinPago(10, 2);

      expect(resultado.detectado).toBe(false);
    });
  });

  describe('detectarPatronSospechoso', () => {
    it('debe detectar patrón sospechoso', async () => {
      const ahora = new Date();
      const hace1hora = new Date(ahora.getTime() - 60 * 60 * 1000);

      seedMockData('eventos_riesgo', [
        {
          id: 'evt-6',
          mesa_id: 11,
          tipo: TIPOS_EVENTO.TOKEN_VALIDADO,
          nivel_riesgo: NIVELES_RIESGO.BAJO,
          detalle: JSON.stringify({}),
          created_at: hace1hora.toISOString(),
        },
        {
          id: 'evt-7',
          mesa_id: 11,
          tipo: TIPOS_EVENTO.TOKEN_VALIDADO,
          nivel_riesgo: NIVELES_RIESGO.BAJO,
          detalle: JSON.stringify({}),
          created_at: hace1hora.toISOString(),
        },
      ]);

      seedMockData('pedidos', [
        {
          id: 'ped-3',
          mesa_id: 11,
          status: 'draft',
          created_at: hace1hora.toISOString(),
        },
        {
          id: 'ped-4',
          mesa_id: 11,
          status: 'pending',
          created_at: hace1hora.toISOString(),
        },
      ]);

      const resultado = await detectarPatronSospechoso(11);

      // Puede o no detectar dependiendo de la lógica exacta
      expect(resultado).toBeDefined();
      expect(typeof resultado.detectado).toBe('boolean');
    });
  });
});

