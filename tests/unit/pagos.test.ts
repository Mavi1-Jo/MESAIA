/**
 * Pruebas unitarias para lib/pagos.js
 */

import {
  calcularPendiente,
  calcularPorcentajePagado,
  aplicarPago,
  calcularPropina,
  validarMontoParcial,
} from '@/lib/pagos';

describe('pagos', () => {
  describe('calcularPendiente', () => {
    it('debe calcular correctamente el monto pendiente sin propina', () => {
      expect(calcularPendiente(10000, 5000)).toBe(5000);
      expect(calcularPendiente(10000, 10000)).toBe(0);
      expect(calcularPendiente(10000, 0)).toBe(10000);
    });

    it('debe incluir propina en el cálculo', () => {
      expect(calcularPendiente(10000, 5000, 1000)).toBe(6000);
      expect(calcularPendiente(10000, 10000, 1000)).toBe(1000);
    });

    it('no debe retornar valores negativos', () => {
      expect(calcularPendiente(10000, 15000)).toBe(0);
      expect(calcularPendiente(10000, 12000, 1000)).toBe(0);
    });
  });

  describe('calcularPorcentajePagado', () => {
    it('debe calcular correctamente el porcentaje sin propina', () => {
      expect(calcularPorcentajePagado(10000, 5000)).toBe(50);
      expect(calcularPorcentajePagado(10000, 10000)).toBe(100);
      expect(calcularPorcentajePagado(10000, 0)).toBe(0);
    });

    it('debe incluir propina en el cálculo', () => {
      expect(calcularPorcentajePagado(10000, 5000, 1000)).toBeCloseTo(45.45, 1);
      expect(calcularPorcentajePagado(10000, 10000, 1000)).toBeCloseTo(90.91, 1);
    });

    it('debe retornar 0 cuando el total es 0', () => {
      expect(calcularPorcentajePagado(0, 0)).toBe(0);
    });

    it('no debe exceder 100%', () => {
      expect(calcularPorcentajePagado(10000, 15000)).toBe(100);
    });
  });

  describe('aplicarPago', () => {
    it('debe aplicar un pago correctamente', () => {
      const pedido = {
        total_original: 10000,
        total_pagado: 0,
        saldos: [],
      };

      const resultado = aplicarPago(pedido, 5000, 500, 'flow-123', 'Juan');

      expect(resultado.total_pagado).toBe(5500);
      expect(resultado.saldos).toHaveLength(1);
      expect(resultado.saldos[0].monto).toBe(5000);
      expect(resultado.saldos[0].propina).toBe(500);
      expect(resultado.saldos[0].persona).toBe('Juan');
      expect(resultado.esta_completamente_pagado).toBe(false);
    });

    it('debe marcar como completamente pagado cuando se alcanza el total', () => {
      const pedido = {
        total_original: 10000,
        total_pagado: 0,
        saldos: [],
      };

      const resultado = aplicarPago(pedido, 10000, 0, 'flow-123');

      expect(resultado.esta_completamente_pagado).toBe(true);
      expect(resultado.pendiente).toBe(0);
    });

    it('debe usar total_clp si total_original no existe', () => {
      const pedido = {
        total_clp: 10000,
        total_pagado: 0,
        saldos: [],
      };

      const resultado = aplicarPago(pedido, 5000, 0, 'flow-123');

      expect(resultado.total_pagado).toBe(5000);
    });

    it('debe acumular múltiples pagos', () => {
      const pedido = {
        total_original: 10000,
        total_pagado: 3000,
        saldos: [
          { persona: 'Juan', monto: 3000, propina: 0, flow_id: 'flow-1', fecha: '2024-01-01' },
        ],
      };

      const resultado = aplicarPago(pedido, 5000, 500, 'flow-2', 'María');

      expect(resultado.total_pagado).toBe(8500);
      expect(resultado.saldos).toHaveLength(2);
    });
  });

  describe('calcularPropina', () => {
    it('debe calcular propina correctamente', () => {
      expect(calcularPropina(10000, 10)).toBe(1000);
      expect(calcularPropina(10000, 15)).toBe(1500);
      expect(calcularPropina(10000, 20)).toBe(2000);
    });

    it('debe redondear correctamente', () => {
      expect(calcularPropina(10001, 10)).toBe(1000);
      expect(calcularPropina(10005, 10)).toBe(1001);
    });
  });

  describe('validarMontoParcial', () => {
    it('debe validar montos válidos', () => {
      expect(validarMontoParcial(5000, 10000)).toEqual({ valido: true, error: null });
      expect(validarMontoParcial(10000, 10000)).toEqual({ valido: true, error: null });
    });

    it('debe rechazar montos menores o iguales a 0', () => {
      const resultado1 = validarMontoParcial(0, 10000);
      expect(resultado1.valido).toBe(false);
      expect(resultado1.error).toContain('mayor a 0');

      const resultado2 = validarMontoParcial(-1000, 10000);
      expect(resultado2.valido).toBe(false);
    });

    it('debe rechazar montos mayores al pendiente', () => {
      const resultado = validarMontoParcial(15000, 10000);
      expect(resultado.valido).toBe(false);
      expect(resultado.error).toContain('mayor al pendiente');
    });
  });
});

