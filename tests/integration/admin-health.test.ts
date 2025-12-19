/**
 * Pruebas de integración para /api/admin/health
 */

import { GET } from '@/app/api/admin/health/route';
import { NextRequest } from 'next/server';
import { seedMockData, resetMockData } from '../mocks/supabaseMock';

// Mock del middleware que valida API key
jest.mock('@/app/notificaciones/middleware', () => ({
  middleware: jest.fn((req) => {
    const apiKey = req.headers.get('x-api-key');
    if (apiKey !== 'test-admin-api-key') {
      return new Response(JSON.stringify({ error: 'Unauthorized' }), { status: 401 });
    }
    return null;
  }),
}));

describe('GET /api/admin/health', () => {
  beforeEach(() => {
    resetMockData();
    process.env.ADMIN_API_KEY = 'test-admin-api-key';
    process.env.NEXT_PUBLIC_SUPABASE_URL = 'https://test.supabase.co';
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = 'test-anon-key';
    process.env.SUPABASE_SERVICE_ROLE_KEY = 'test-service-key';
  });

  it('debe retornar estado OK cuando todas las variables están configuradas', async () => {
    const req = new NextRequest('http://localhost/api/admin/health', {
      headers: {
        'x-api-key': 'test-admin-api-key',
      },
    });

    const response = await GET(req);
    const data = await response.json();

    expect(response.status).toBe(200);
    expect(data.status).toBe('ok');
    expect(data.environment.variables.ADMIN_API_KEY.configured).toBe(true);
  });

  it('debe retornar estado warning cuando faltan variables críticas', async () => {
    delete process.env.NEXT_PUBLIC_SUPABASE_URL;

    const req = new NextRequest('http://localhost/api/admin/health', {
      headers: {
        'x-api-key': 'test-admin-api-key',
      },
    });

    const response = await GET(req);
    const data = await response.json();

    expect(response.status).toBe(200);
    expect(data.status).toBe('warning');
    expect(data.message).toContain('variables de entorno críticas');
  });

  it('debe manejar errores inesperados', async () => {
    // Simular error forzando un fallo
    jest.spyOn(require('@/lib/adminAuth'), 'validateAdminEnvVars').mockImplementation(() => {
      throw new Error('Error inesperado');
    });

    const req = new NextRequest('http://localhost/api/admin/health', {
      headers: {
        'x-api-key': 'test-admin-api-key',
      },
    });

    const response = await GET(req);
    const data = await response.json();

    expect(response.status).toBe(500);
    expect(data.error).toBe('Internal Server Error');
  });

  it('debe incluir timestamp en la respuesta', async () => {
    // Restaurar el mock si estaba alterado
    jest.restoreAllMocks();
    
    const req = new NextRequest('http://localhost/api/admin/health', {
      headers: {
        'x-api-key': 'test-admin-api-key',
      },
    });

    const response = await GET(req);
    const data = await response.json();

    expect(data.timestamp).toBeDefined();
    expect(new Date(data.timestamp).getTime()).toBeGreaterThan(0);
  });
});

