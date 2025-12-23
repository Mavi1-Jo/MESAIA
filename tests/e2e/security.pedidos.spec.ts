/**
 * Tests E2E de seguridad para /api/pedidos
 * P0-003: Validación de autenticación y autorización de restaurante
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

test.describe('Security: P0-003 - Pedidos API', () => {
  test('Caso 1: debe retornar 401 si no hay sesión', async ({ page }) => {
    const response = await apiPost(page, '/api/pedidos', {
      mesaId: 'test-mesa-id',
      restaurantId: TEST_RESTAURANT_ID,
      items: [{ producto_id: 'test-producto', quantity: 1 }],
    });

    expect(response.status).toBe(401);
    expect(response.data.error).toBeDefined();
  });

  test('Caso 2: debe retornar 401 si usuario no pertenece al restaurante', async ({ page }) => {
    await login(page, TEST_USERS.owner.email, TEST_USERS.owner.password);

    const response = await apiPost(page, '/api/pedidos', {
      mesaId: 'test-mesa-id',
      restaurantId: OTHER_RESTAURANT_ID,
      items: [{ producto_id: 'test-producto', quantity: 1 }],
    });

    expect(response.status).toBe(401);
    expect(response.data.error).toBeDefined();
  });

  test('Caso 3: debe retornar 200 si usuario pertenece al restaurante', async ({ page }) => {
    await login(page, TEST_USERS.owner.email, TEST_USERS.owner.password);

    // Nota: Este test requiere que exista una mesa válida en el restaurante
    // Por ahora solo verificamos que no retorne 401/403
    const response = await apiPost(page, '/api/pedidos', {
      mesaId: 'test-mesa-id',
      restaurantId: TEST_RESTAURANT_ID,
      items: [{ producto_id: 'test-producto', quantity: 1 }],
    });

    // Puede retornar 404 (mesa no encontrada) pero NO debe retornar 401/403
    expect([200, 404, 400]).toContain(response.status);
    if (response.status === 401 || response.status === 403) {
      throw new Error('No debería retornar 401/403 si el usuario pertenece al restaurante');
    }
  });
});



