/**
 * Tests de seguridad para /api/mesero-state/update
 * P0-002: Validación de autenticación y autorización
 */

import { POST } from '@/app/api/mesero-state/update/route';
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

// Mock de Supabase
jest.mock('@/lib/supabase/server', () => ({
  createSupabaseServerClient: jest.fn(),
}));

jest.mock('@/lib/supabaseServer', () => ({
  supabaseServer: {
    from: jest.fn(),
  },
}));

describe('Security: P0-002 - Mesero State Update', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('debe retornar 401 si no hay autenticación', async () => {
    const req = createUnauthenticatedRequest('http://localhost/api/mesero-state/update', {
      method: 'POST',
      body: {
        restaurant_id: TEST_RESTAURANTS.restaurantA.id,
        waiter_id: 'waiter-1',
        current_tables: 2,
        current_customers: 8,
      },
    });

    const response = await POST(req);
    const data = await response.json();

    expectUnauthorized(response, response.status, data);
  });

  it('debe retornar 401 si usuario no tiene acceso al restaurante', async () => {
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
      'http://localhost/api/mesero-state/update',
      TEST_USERS.unauthorized,
      TEST_RESTAURANTS.restaurantA,
      {
        method: 'POST',
        body: {
          restaurant_id: TEST_RESTAURANTS.restaurantA.id,
          waiter_id: 'waiter-1',
          current_tables: 2,
          current_customers: 8,
        },
      }
    );

    const response = await POST(req);
    const data = await response.json();

    expectUnauthorized(response, response.status, data);
  });

  it('debe retornar 403 si usuario es staff', async () => {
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
      'http://localhost/api/mesero-state/update',
      TEST_USERS.staff,
      TEST_RESTAURANTS.restaurantA,
      {
        method: 'POST',
        body: {
          restaurant_id: TEST_RESTAURANTS.restaurantA.id,
          waiter_id: 'waiter-1',
          current_tables: 2,
          current_customers: 8,
        },
      }
    );

    const response = await POST(req);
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

    supabaseServer.from.mockReturnValue({
      upsert: jest.fn().mockResolvedValue({
        data: [{ id: 'state-1', restaurant_id: TEST_RESTAURANTS.restaurantA.id, waiter_id: 'waiter-1' }],
        error: null,
      }),
    });

    const req = createAuthenticatedRequest(
      'http://localhost/api/mesero-state/update',
      TEST_USERS.owner,
      TEST_RESTAURANTS.restaurantA,
      {
        method: 'POST',
        body: {
          restaurant_id: TEST_RESTAURANTS.restaurantA.id,
          waiter_id: 'waiter-1',
          current_tables: 2,
          current_customers: 8,
          avg_service_time_minutes: 15,
          zone: 'sala',
        },
      }
    );

    const response = await POST(req);
    const data = await response.json();

    expectSuccess(response, response.status, data);
    expect(data.ok).toBe(true);
  });

  it('debe retornar 400 si faltan campos requeridos', async () => {
    const req = createUnauthenticatedRequest('http://localhost/api/mesero-state/update', {
      method: 'POST',
      body: {
        restaurant_id: TEST_RESTAURANTS.restaurantA.id,
        // Falta waiter_id
      },
    });

    const response = await POST(req);
    const data = await response.json();

    expect(response.status).toBe(400);
    expect(data.message).toContain('requeridos');
  });
});



