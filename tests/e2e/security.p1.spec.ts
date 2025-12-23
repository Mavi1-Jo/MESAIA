/**
 * Tests E2E de seguridad para P1
 * P1-001: update-status valida restaurant
 * P1-002: registrar_pos harden restaurant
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
const OTHER_RESTAURANT_ID = '00000000-0000-0000-0000-000000000999';

test.describe('Security: P1 - Validaciones de Restaurante', () => {
  test.describe('P1-001: POST /api/pedidos/update-status', () => {
    test('debe retornar 401 si pedido no pertenece al restaurante del usuario', async ({ page }) => {
      await login(page, TEST_USERS.owner.email, TEST_USERS.owner.password);

      // Intentar actualizar estado de pedido de otro restaurante
      const response = await apiPost(page, '/api/pedidos/update-status', {
        pedido_id: '00000000-0000-0000-0000-000000009999', // Pedido de otro restaurante
        nuevo_status: 'ready',
      });

      expect([401, 404]).toContain(response.status);
      if (response.status === 401) {
        expect(response.data.error).toBeDefined();
      }
    });
  });

  test.describe('P1-002: POST /api/pagos/registrar_pos', () => {
    test('debe retornar 403 si pedido no pertenece al restaurante del usuario', async ({ page }) => {
      await login(page, TEST_USERS.owner.email, TEST_USERS.owner.password);

      // Intentar registrar pago POS para pedido de otro restaurante
      const response = await apiPost(page, '/api/pagos/registrar_pos', {
        mesaId: 'test-mesa-id',
        pedidoId: '00000000-0000-0000-0000-000000009999', // Pedido de otro restaurante
        monto: 10000,
        voucherData: {},
      });

      expect([403, 404]).toContain(response.status);
      if (response.status === 403) {
        expect(response.data.error).toBeDefined();
      }
    });
  });
});



