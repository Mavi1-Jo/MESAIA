/**
 * Tests E2E de seguridad para /api/pagos/crear y /api/pagos/parcial/crear
 * P0-004: Validación de autenticación y autorización de restaurante
 * 
 * @security
 */

import { test, expect } from '@playwright/test';
import { login } from './helpers/auth';
import { apiPost } from './helpers/api';

const TEST_USERS = {
  owner: {
    email: process.env.TEST_OWNER_EMAIL || 'test-owner@mesaia.test',
    password: process.env.TEST_OWNER_PASSWORD || 'TestPassword123!',
  },
};

const TEST_RESTAURANT_ID = process.env.TEST_RESTAURANT_ID || '00000000-0000-0000-0000-000000000001';

test.describe('Security: P0-004 - Pagos API', () => {
  test.describe('POST /api/pagos/crear', () => {
    test('Caso 1: debe retornar 401 si no hay sesión', async ({ page }) => {
      const response = await apiPost(page, '/api/pagos/crear', {
        pedido_id: 'test-pedido-id',
      });

      expect(response.status).toBe(401);
      expect(response.data.error).toBeDefined();
    });

    test('Caso 2: debe retornar 401 si pedido no pertenece al restaurante del usuario', async ({ page }) => {
      await login(page, TEST_USERS.owner.email, TEST_USERS.owner.password);

      // Intentar crear pago para un pedido de otro restaurante
      const response = await apiPost(page, '/api/pagos/crear', {
        pedido_id: '00000000-0000-0000-0000-000000009999', // Pedido de otro restaurante
      });

      expect([401, 404]).toContain(response.status);
      if (response.status === 401) {
        expect(response.data.error).toBeDefined();
      }
    });
  });

  test.describe('POST /api/pagos/parcial/crear', () => {
    test('Caso 1: debe retornar 401 si no hay sesión', async ({ page }) => {
      const response = await apiPost(page, '/api/pagos/parcial/crear', {
        pedido_id: 'test-pedido-id',
        monto: 10000,
      });

      expect(response.status).toBe(401);
      expect(response.data.error).toBeDefined();
    });

    test('Caso 2: debe retornar 401 si pedido no pertenece al restaurante del usuario', async ({ page }) => {
      await login(page, TEST_USERS.owner.email, TEST_USERS.owner.password);

      const response = await apiPost(page, '/api/pagos/parcial/crear', {
        pedido_id: '00000000-0000-0000-0000-000000009999', // Pedido de otro restaurante
        monto: 10000,
      });

      expect([401, 404]).toContain(response.status);
      if (response.status === 401) {
        expect(response.data.error).toBeDefined();
      }
    });
  });
});



