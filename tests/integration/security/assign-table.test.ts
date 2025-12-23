/**
 * Tests de seguridad para /api/assign-table y /api/assign-table/confirm
 * P0-001: Validación de autenticación y autorización
 */

import { POST as assignTablePOST } from '@/app/api/assign-table/route';
import { POST as confirmPOST } from '@/app/api/assign-table/confirm/route';
import { NextRequest } from 'next/server';
import {
  createAuthenticatedRequest,
  createUnauthenticatedRequest,
  TEST_USERS,
  TEST_RESTAURANTS,
  expectUnauthorized,
  expectForbidden,
  expectSuccess,
} from '../../helpers/security';
import { seedMockData, resetMockData } from '../../mocks/supabaseMock';

// Mock de Supabase
jest.mock('@/lib/supabase/server', () => ({
  createSupabaseServerClient: jest.fn(),
}));

jest.mock('@/lib/supabaseServer', () => ({
  supabaseServer: {
    from: jest.fn(),
  },
}));

describe('Security: P0-001 - Assign Table', () => {
  beforeEach(() => {
    resetMockData();
    jest.clearAllMocks();
  });

  describe('POST /api/assign-table', () => {
    it('debe retornar 401 si no hay autenticación', async () => {
      const req = createUnauthenticatedRequest('http://localhost/api/assign-table', {
        method: 'POST',
        body: {
          restaurant_id: TEST_RESTAURANTS.restaurantA.id,
          table_number: '1',
          group_size: 2,
        },
      });

      const response = await assignTablePOST(req);
      const data = await response.json();

      expectUnauthorized(response, response.status, data);
    });

    it('debe retornar 401 si usuario no tiene acceso al restaurante', async () => {
      // Mock: usuario autenticado pero sin acceso al restaurante
      const { createSupabaseServerClient } = require('@/lib/supabase/server');
      createSupabaseServerClient.mockResolvedValue({
        auth: {
          getUser: jest.fn().mockResolvedValue({
            data: { user: { id: TEST_USERS.unauthorized.id, email: TEST_USERS.unauthorized.email } },
            error: null,
          }),
        },
        from: jest.fn().mockReturnValue({
          select: jest.fn().mockReturnValue({
            eq: jest.fn().mockReturnValue({
              eq: jest.fn().mockReturnValue({
                maybeSingle: jest.fn().mockResolvedValue({ data: null, error: null }),
              }),
            }),
          }),
        }),
      });

      const req = createAuthenticatedRequest(
        'http://localhost/api/assign-table',
        TEST_USERS.unauthorized,
        TEST_RESTAURANTS.restaurantA,
        {
          method: 'POST',
          body: {
            restaurant_id: TEST_RESTAURANTS.restaurantA.id,
            table_number: '1',
            group_size: 2,
          },
        }
      );

      const response = await assignTablePOST(req);
      const data = await response.json();

      expectUnauthorized(response, response.status, data);
    });

    it('debe retornar 403 si usuario es staff (no puede asignar mesas)', async () => {
      const { createSupabaseServerClient } = require('@/lib/supabase/server');
      createSupabaseServerClient.mockResolvedValue({
        auth: {
          getUser: jest.fn().mockResolvedValue({
            data: { user: { id: TEST_USERS.staff.id, email: TEST_USERS.staff.email } },
            error: null,
          }),
        },
        from: jest.fn().mockReturnValue({
          select: jest.fn().mockReturnValue({
            eq: jest.fn().mockReturnValue({
              eq: jest.fn().mockReturnValue({
                maybeSingle: jest.fn().mockResolvedValue({
                  data: {
                    role: 'staff',
                    restaurant_id: TEST_RESTAURANTS.restaurantA.id,
                  },
                  error: null,
                }),
              }),
            }),
          }),
        }),
      });

      const req = createAuthenticatedRequest(
        'http://localhost/api/assign-table',
        TEST_USERS.staff,
        TEST_RESTAURANTS.restaurantA,
        {
          method: 'POST',
          body: {
            restaurant_id: TEST_RESTAURANTS.restaurantA.id,
            table_number: '1',
            group_size: 2,
          },
        }
      );

      const response = await assignTablePOST(req);
      const data = await response.json();

      expectForbidden(response, response.status, data);
      expect(data.message).toContain('Solo owners y managers');
    });

    it('debe retornar 200 si usuario es owner', async () => {
      const { createSupabaseServerClient } = require('@/lib/supabase/server');
      const { supabaseServer } = require('@/lib/supabaseServer');

      createSupabaseServerClient.mockResolvedValue({
        auth: {
          getUser: jest.fn().mockResolvedValue({
            data: { user: { id: TEST_USERS.owner.id, email: TEST_USERS.owner.email } },
            error: null,
          }),
        },
        from: jest.fn().mockReturnValue({
          select: jest.fn().mockReturnValue({
            eq: jest.fn().mockReturnValue({
              eq: jest.fn().mockReturnValue({
                maybeSingle: jest.fn().mockResolvedValue({
                  data: {
                    role: 'owner',
                    restaurant_id: TEST_RESTAURANTS.restaurantA.id,
                  },
                  error: null,
                }),
              }),
            }),
          }),
        }),
      });

      // Mock mesero_state y assignments_config
      supabaseServer.from.mockImplementation((table: string) => {
        if (table === 'mesero_state') {
          return {
            select: jest.fn().mockReturnValue({
              eq: jest.fn().mockResolvedValue({
                data: [
                  {
                    waiter_id: 'waiter-1',
                    waiter_name: 'Mesero 1',
                    current_tables: 2,
                    current_customers: 8,
                    avg_service_time_minutes: 15,
                    zone: 'sala',
                  },
                ],
                error: null,
              }),
            }),
          };
        }
        if (table === 'assignments_config') {
          return {
            select: jest.fn().mockReturnValue({
              eq: jest.fn().mockReturnValue({
                single: jest.fn().mockResolvedValue({
                  data: {
                    max_tables_per_waiter: 8,
                    max_customers_per_waiter: 40,
                    critical_load_threshold: 0.85,
                    warning_load_threshold: 0.7,
                  },
                  error: null,
                }),
              }),
            }),
          };
        }
        if (table === 'table_assignments_log') {
          return {
            insert: jest.fn().mockReturnValue({
              select: jest.fn().mockReturnValue({
                single: jest.fn().mockResolvedValue({
                  data: { id: 'log-1' },
                  error: null,
                }),
              }),
            }),
          };
        }
        return {
          select: jest.fn().mockResolvedValue({ data: [], error: null }),
        };
      });

      const req = createAuthenticatedRequest(
        'http://localhost/api/assign-table',
        TEST_USERS.owner,
        TEST_RESTAURANTS.restaurantA,
        {
          method: 'POST',
          body: {
            restaurant_id: TEST_RESTAURANTS.restaurantA.id,
            table_number: '1',
            group_size: 2,
          },
        }
      );

      const response = await assignTablePOST(req);
      const data = await response.json();

      expectSuccess(response, response.status, data);
      expect(data.ok).toBe(true);
      expect(data.suggestion).toBeDefined();
    });
  });

  describe('POST /api/assign-table/confirm', () => {
    it('debe retornar 401 si no hay autenticación', async () => {
      const req = createUnauthenticatedRequest('http://localhost/api/assign-table/confirm', {
        method: 'POST',
        body: {
          log_id: 'log-1',
          accept: true,
        },
      });

      const response = await confirmPOST(req);
      const data = await response.json();

      expectUnauthorized(response, response.status, data);
    });

    it('debe retornar 403 si usuario es staff', async () => {
      const { createSupabaseServerClient } = require('@/lib/supabase/server');
      const { supabaseServer } = require('@/lib/supabaseServer');

      createSupabaseServerClient.mockResolvedValue({
        auth: {
          getUser: jest.fn().mockResolvedValue({
            data: { user: { id: TEST_USERS.staff.id, email: TEST_USERS.staff.email } },
            error: null,
          }),
        },
        from: jest.fn().mockReturnValue({
          select: jest.fn().mockReturnValue({
            eq: jest.fn().mockReturnValue({
              eq: jest.fn().mockReturnValue({
                maybeSingle: jest.fn().mockResolvedValue({
                  data: {
                    role: 'staff',
                    restaurant_id: TEST_RESTAURANTS.restaurantA.id,
                  },
                  error: null,
                }),
              }),
            }),
          }),
        }),
      });

      supabaseServer.from.mockReturnValue({
        select: jest.fn().mockReturnValue({
          eq: jest.fn().mockReturnValue({
            maybeSingle: jest.fn().mockResolvedValue({
              data: { restaurant_id: TEST_RESTAURANTS.restaurantA.id },
              error: null,
            }),
          }),
        }),
      });

      const req = createAuthenticatedRequest(
        'http://localhost/api/assign-table/confirm',
        TEST_USERS.staff,
        TEST_RESTAURANTS.restaurantA,
        {
          method: 'POST',
          body: {
            log_id: 'log-1',
            accept: true,
          },
        }
      );

      const response = await confirmPOST(req);
      const data = await response.json();

      expectForbidden(response, response.status, data);
      expect(data.message).toContain('Solo owners y managers');
    });
  });
});



