/**
 * Pruebas unitarias para lib/stock.js
 */

import {
  checkStockForItems,
  buildStockUpdatePayload,
  isOutOfStock,
  isLowStock,
} from '@/lib/stock';

describe('stock', () => {
  describe('checkStockForItems', () => {
    it('debe validar stock suficiente correctamente', () => {
      const products = [
        { id: 1, name: 'Hamburguesa', stock: 10 },
        { id: 2, name: 'Papas', stock: 20 },
      ];

      const itemsPedido = [
        { producto_id: 1, quantity: 3 },
        { producto_id: 2, quantity: 5 },
      ];

      const resultado = checkStockForItems(products, itemsPedido);

      expect(resultado.ok).toBe(true);
    });

    it('debe detectar stock insuficiente', () => {
      const products = [
        { id: 1, name: 'Hamburguesa', stock: 2 },
        { id: 2, name: 'Papas', stock: 20 },
      ];

      const itemsPedido = [
        { producto_id: 1, quantity: 5 },
        { producto_id: 2, quantity: 5 },
      ];

      const resultado = checkStockForItems(products, itemsPedido);

      expect(resultado.ok).toBe(false);
      expect(resultado.productosSinStock).toBeDefined();
      expect(resultado.productosSinStock.length).toBeGreaterThan(0);
    });

    it('debe manejar productos sin control de stock (stock null)', () => {
      const products = [
        { id: 1, name: 'Hamburguesa', stock: null },
        { id: 2, name: 'Papas', stock: 20 },
      ];

      const itemsPedido = [
        { producto_id: 1, quantity: 100 },
        { producto_id: 2, quantity: 5 },
      ];

      const resultado = checkStockForItems(products, itemsPedido);

      expect(resultado.ok).toBe(true);
    });

    it('debe retornar error si un producto no existe', () => {
      const products = [
        { id: 1, name: 'Hamburguesa', stock: 10 },
      ];

      const itemsPedido = [
        { producto_id: 1, quantity: 3 },
        { producto_id: 999, quantity: 5 },
      ];

      const resultado = checkStockForItems(products, itemsPedido);

      expect(resultado.ok).toBe(false);
      expect(resultado.reason).toContain('no encontrado');
    });
  });

  describe('buildStockUpdatePayload', () => {
    it('debe construir payload correctamente', () => {
      const itemsPedido = [
        { producto_id: 1, quantity: 2 },
        { producto_id: 2, quantity: 3 },
      ];

      const payload = buildStockUpdatePayload(itemsPedido);

      expect(payload).toHaveLength(2);
      expect(payload[0]).toEqual({ producto_id: 1, cantidad: 2 });
      expect(payload[1]).toEqual({ producto_id: 2, cantidad: 3 });
    });

    it('debe usar quantity 1 por defecto si no se especifica', () => {
      const itemsPedido = [
        { producto_id: 1 },
      ];

      const payload = buildStockUpdatePayload(itemsPedido);

      expect(payload[0].cantidad).toBe(1);
    });
  });

  describe('isOutOfStock', () => {
    it('debe retornar true cuando stock es 0', () => {
      const product = { id: 1, name: 'Hamburguesa', stock: 0 };
      expect(isOutOfStock(product)).toBe(true);
    });

    it('debe retornar true cuando stock es negativo', () => {
      const product = { id: 1, name: 'Hamburguesa', stock: -5 };
      expect(isOutOfStock(product)).toBe(true);
    });

    it('debe retornar false cuando stock es mayor a 0', () => {
      const product = { id: 1, name: 'Hamburguesa', stock: 10 };
      expect(isOutOfStock(product)).toBe(false);
    });

    it('debe retornar false cuando stock es null (sin control)', () => {
      const product = { id: 1, name: 'Hamburguesa', stock: null };
      expect(isOutOfStock(product)).toBe(false);
    });

    it('debe retornar false cuando stock es undefined', () => {
      const product = { id: 1, name: 'Hamburguesa' };
      expect(isOutOfStock(product)).toBe(false);
    });
  });

  describe('isLowStock', () => {
    it('debe retornar true cuando stock está en nivel mínimo', () => {
      const product = { id: 1, name: 'Hamburguesa', stock: 5, stock_minimo: 5 };
      expect(isLowStock(product)).toBe(true);
    });

    it('debe retornar true cuando stock está por debajo del mínimo', () => {
      const product = { id: 1, name: 'Hamburguesa', stock: 3, stock_minimo: 5 };
      expect(isLowStock(product)).toBe(true);
    });

    it('debe retornar false cuando stock está por encima del mínimo', () => {
      const product = { id: 1, name: 'Hamburguesa', stock: 10, stock_minimo: 5 };
      expect(isLowStock(product)).toBe(false);
    });

    it('debe retornar false cuando stock es 0 (agotado, no bajo)', () => {
      const product = { id: 1, name: 'Hamburguesa', stock: 0, stock_minimo: 5 };
      expect(isLowStock(product)).toBe(false);
    });

    it('debe retornar false cuando stock_minimo es 0 o null', () => {
      const product1 = { id: 1, name: 'Hamburguesa', stock: 3, stock_minimo: 0 };
      const product2 = { id: 2, name: 'Papas', stock: 3, stock_minimo: null };

      expect(isLowStock(product1)).toBe(false);
      expect(isLowStock(product2)).toBe(false);
    });

    it('debe retornar false cuando stock es null (sin control)', () => {
      const product = { id: 1, name: 'Hamburguesa', stock: null, stock_minimo: 5 };
      expect(isLowStock(product)).toBe(false);
    });
  });
});

