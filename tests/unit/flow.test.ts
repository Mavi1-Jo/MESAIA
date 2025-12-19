/**
 * Pruebas unitarias para lib/flow.js
 */

import {
  createOrder,
  createPartialOrder,
  createReservationOrder,
  verifySignature,
} from '@/lib/flow';

// Mock de fetch global
global.fetch = jest.fn();

describe('flow', () => {
  const originalEnv = process.env;

  beforeEach(() => {
    jest.resetModules();
    process.env = { ...originalEnv };
    process.env.FLOW_API_KEY = 'test-api-key';
    process.env.FLOW_SECRET_KEY = 'test-secret-key';
    process.env.FLOW_COMMERCE_ID = 'test-commerce-id';
    (global.fetch as jest.Mock).mockClear();
  });

  afterEach(() => {
    process.env = originalEnv;
  });

  describe('createOrder', () => {
    it('debe crear una orden de pago correctamente', async () => {
      const mockResponse = {
        code: 1,
        token: 'test-token',
        flowOrder: '12345',
        url: 'https://flow.cl/pay/test-token',
      };

      (global.fetch as jest.Mock).mockResolvedValueOnce({
        ok: true,
        json: async () => mockResponse,
      });

      const resultado = await createOrder(
        1,
        10000,
        'test@example.com',
        'https://return.url',
        'https://confirmation.url'
      );

      expect(resultado.token).toBe('test-token');
      expect(resultado.flowOrder).toBe('12345');
      expect(resultado.url).toBe('https://flow.cl/pay/test-token');
      expect(global.fetch).toHaveBeenCalledTimes(1);
    });

    it('debe lanzar error si faltan credenciales', async () => {
      delete process.env.FLOW_API_KEY;

      await expect(
        createOrder(1, 10000, 'test@example.com', 'https://return.url', 'https://confirmation.url')
      ).rejects.toThrow('Faltan las credenciales');
    });

    it('debe lanzar error si el monto es inválido', async () => {
      await expect(
        createOrder(1, 0, 'test@example.com', 'https://return.url', 'https://confirmation.url')
      ).rejects.toThrow('mayor a 0');
    });

    it('debe lanzar error si Flow rechaza la orden', async () => {
      (global.fetch as jest.Mock).mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          code: 0,
          message: 'Error en Flow',
        }),
      });

      await expect(
        createOrder(1, 10000, 'test@example.com', 'https://return.url', 'https://confirmation.url')
      ).rejects.toThrow('Flow rechazó');
    });
  });

  describe('createPartialOrder', () => {
    it('debe crear una orden de pago parcial con propina', async () => {
      const mockResponse = {
        code: 1,
        token: 'partial-token',
        flowOrder: '67890',
        url: 'https://flow.cl/pay/partial-token',
      };

      (global.fetch as jest.Mock).mockResolvedValueOnce({
        ok: true,
        json: async () => mockResponse,
      });

      const resultado = await createPartialOrder(
        1,
        8000,
        1000,
        'test@example.com',
        'https://return.url',
        'https://confirmation.url',
        'Juan'
      );

      expect(resultado.token).toBe('partial-token');
      expect(global.fetch).toHaveBeenCalledTimes(1);
    });
  });

  describe('createReservationOrder', () => {
    it('debe crear una orden de reserva', async () => {
      const mockResponse = {
        code: 1,
        token: 'reservation-token',
        flowOrder: '11111',
        url: 'https://flow.cl/pay/reservation-token',
      };

      (global.fetch as jest.Mock).mockResolvedValueOnce({
        ok: true,
        json: async () => mockResponse,
      });

      const resultado = await createReservationOrder(
        'reserva-1',
        5000,
        'Juan Pérez',
        'test@example.com',
        'https://return.url',
        'https://confirmation.url'
      );

      expect(resultado.token).toBe('reservation-token');
    });

    it('debe lanzar error si falta el nombre del cliente', async () => {
      await expect(
        createReservationOrder(
          'reserva-1',
          5000,
          '',
          'test@example.com',
          'https://return.url',
          'https://confirmation.url'
        )
      ).rejects.toThrow('nombre del cliente');
    });
  });

  describe('verifySignature', () => {
    it('debe verificar una firma válida', () => {
      const params = {
        token: 'test-token',
        status: 'paid',
        amount: 10000,
      };

      // Generar firma manualmente para la prueba
      // En un caso real, esto se haría con la misma lógica que signParams
      const secret = process.env.FLOW_SECRET_KEY!;
      const sortedKeys = Object.keys(params).sort();
      const toSign = sortedKeys.map((key) => `${key}${params[key]}`).join('');
      const crypto = require('crypto');
      const signature = crypto.createHmac('sha256', secret).update(toSign).digest('hex');

      const paramsConFirma = { ...params, s: signature };

      const resultado = verifySignature(paramsConFirma);

      expect(resultado).toBe(true);
    });

    it('debe rechazar una firma inválida', () => {
      const params = {
        token: 'test-token',
        status: 'paid',
        amount: 10000,
        s: 'firma-invalida',
      };

      const resultado = verifySignature(params);

      expect(resultado).toBe(false);
    });

    it('debe retornar false si falta la firma', () => {
      const params = {
        token: 'test-token',
        status: 'paid',
        amount: 10000,
      };

      const resultado = verifySignature(params);

      expect(resultado).toBe(false);
    });
  });
});

