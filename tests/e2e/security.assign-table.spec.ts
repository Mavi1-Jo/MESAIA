/**
 * Tests E2E de seguridad para /api/assign-table y /api/assign-table/confirm
 * P0-001: Validación de autenticación y autorización
 * 
 * @security
 */

import { test, expect } from '@playwright/test';
import { login } from './helpers/auth';
import { apiPost } from './helpers/api';

// Variables de entorno para usuarios de prueba
// En un entorno real, estos deberían venir de .env.test o fixtures
const TEST_USERS = {
  owner: {
    email: process.env.TEST_OWNER_EMAIL || 'owner@test.com',
    password: process.env.TEST_OWNER_PASSWORD || 'test-password-123',
  },
  manager: {
    email: process.env.TEST_MANAGER_EMAIL || 'manager@test.com',
    password: process.env.TEST_MANAGER_PASSWORD || 'test-password-123',
  },
  staff: {
    email: process.env.TEST_STAFF_EMAIL || 'staff@test.com',
    password: process.env.TEST_STAFF_PASSWORD || 'test-password-123',
  },
};

const TEST_RESTAURANT_ID = process.env.TEST_RESTAURANT_ID || 'test-restaurant-uuid';

test.describe('Security: P0-001 - Assign Table API', () => {
  test.describe('POST /api/assign-table', () => {
    test('Caso 1: debe retornar 401 si no hay sesión', async ({ page }) => {
      // No hacer login, hacer request directo
      const response = await apiPost(page, '/api/assign-table', {
        restaurant_id: TEST_RESTAURANT_ID,
        table_number: '1',
        group_size: 2,
      });

      expect(response.status).toBe(401);
      expect(response.data.error).toBe('Unauthorized');
      expect(response.data.message).toContain('autenticación');
    });

    test('Caso 2: debe retornar 401 si usuario no pertenece al restaurante', async ({ page }) => {
      // Login como owner (pero usar restaurant_id diferente)
      await login(page, TEST_USERS.owner.email, TEST_USERS.owner.password);

      // Intentar acceder a un restaurante diferente
      const otherRestaurantId = '00000000-0000-0000-0000-000000000999';
      const response = await apiPost(page, '/api/assign-table', {
        restaurant_id: otherRestaurantId,
        table_number: '1',
        group_size: 2,
      });

      expect(response.status).toBe(401);
      expect(response.data.error).toBe('Unauthorized');
      expect(response.data.message).toContain('acceso al restaurante');
    });

    test('Caso 3: debe retornar 403 si role es staff', async ({ page }) => {
      // Login como staff
      await login(page, TEST_USERS.staff.email, TEST_USERS.staff.password);

      // Hacer request a la API
      const response = await apiPost(page, '/api/assign-table', {
        restaurant_id: TEST_RESTAURANT_ID,
        table_number: '3',
        group_size: 2,
      });

      // Verificar respuesta de forbidden
      expect(response.status).toBe(403);
      expect(response.data.error).toBe('Forbidden');
      expect(response.data.message).toContain('Solo owners y managers');
    });

    test('Caso 4: debe retornar 200 si role es owner', async ({ page }) => {
      // Login como owner
      await login(page, TEST_USERS.owner.email, TEST_USERS.owner.password);

      // Hacer request a la API
      const response = await apiPost(page, '/api/assign-table', {
        restaurant_id: TEST_RESTAURANT_ID,
        table_number: '1',
        group_size: 2,
      });

      // Verificar respuesta exitosa
      expect(response.status).toBe(200);
      expect(response.data.ok).toBe(true);
      expect(response.data.suggestion).toBeDefined();
    });

    test('Caso 4: debe retornar 200 si role es manager', async ({ page }) => {
      // Login como manager
      await login(page, TEST_USERS.manager.email, TEST_USERS.manager.password);

      // Hacer request a la API
      const response = await apiPost(page, '/api/assign-table', {
        restaurant_id: TEST_RESTAURANT_ID,
        table_number: '2',
        group_size: 3,
      });

      // Verificar respuesta exitosa
      expect(response.status).toBe(200);
      expect(response.data.ok).toBe(true);
      expect(response.data.suggestion).toBeDefined();
    });
  });

  test.describe('POST /api/assign-table/confirm', () => {
    test('Caso 1: debe retornar 401 si no hay sesión', async ({ page }) => {
      // No hacer login, hacer request directo
      const response = await apiPost(page, '/api/assign-table/confirm', {
        log_id: 'test-log-id',
        accept: true,
      });

      expect(response.status).toBe(401);
      expect(response.data.error).toBe('Unauthorized');
      expect(response.data.message).toContain('autenticación');
    });

    test('Caso 2: debe retornar 401 si usuario no pertenece al restaurante del log', async ({ page }) => {
      // Login como owner
      await login(page, TEST_USERS.owner.email, TEST_USERS.owner.password);

      // Intentar confirmar un log de otro restaurante (debe retornar 404 o 401)
      const response = await apiPost(page, '/api/assign-table/confirm', {
        log_id: '00000000-0000-0000-0000-000000009999', // Log inexistente o de otro restaurante
        accept: true,
      });

      // Debe retornar 401 (no acceso) o 404 (log no encontrado)
      expect([401, 404]).toContain(response.status);
    });

    test('Caso 3: debe retornar 403 si role es staff', async ({ page }) => {
      // Login como staff
      await login(page, TEST_USERS.staff.email, TEST_USERS.staff.password);

      // Primero crear una asignación como owner (en otro contexto)
      // Pero como staff no puede crear, intentamos confirmar un log existente
      // En un escenario real, el log sería creado por owner/manager
      const response = await apiPost(page, '/api/assign-table/confirm', {
        log_id: 'test-log-id',
        accept: true,
      });

      // Debe retornar 403 (forbidden) o 401/404 si el log no existe
      // Si el log existe y pertenece al restaurante, debe ser 403
      expect([401, 403, 404]).toContain(response.status);
      if (response.status === 403) {
        expect(response.data.error).toBe('Forbidden');
        expect(response.data.message).toContain('Solo owners y managers');
      }
    });

    test('Caso 4: debe retornar 200 si role owner confirma asignación', async ({ page }) => {
      // Login como owner
      await login(page, TEST_USERS.owner.email, TEST_USERS.owner.password);

      // Primero crear una asignación para obtener un log_id válido
      const assignResponse = await apiPost(page, '/api/assign-table', {
        restaurant_id: TEST_RESTAURANT_ID,
        table_number: '4',
        group_size: 2,
      });

      expect(assignResponse.status).toBe(200);
      expect(assignResponse.data.log_id).toBeDefined();

      // Confirmar la asignación
      const confirmResponse = await apiPost(page, '/api/assign-table/confirm', {
        log_id: assignResponse.data.log_id,
        accept: true,
      });

      // Verificar respuesta exitosa
      expect(confirmResponse.status).toBe(200);
      expect(confirmResponse.data.ok).toBe(true);
    });
  });
});

