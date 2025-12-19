/**
 * Pruebas de integración para /api/admin/test
 */

import { GET } from '@/app/api/admin/test/route';
import { NextRequest } from 'next/server';

describe('GET /api/admin/test', () => {
  beforeEach(() => {
    process.env.ADMIN_API_KEY = 'test-admin-api-key';
  });

  it('debe retornar mensaje de éxito cuando la API key es válida', async () => {
    const req = new NextRequest('http://localhost/api/admin/test', {
      method: 'GET',
      headers: {
        'x-api-key': 'test-admin-api-key',
      },
    });

    const response = await GET(req);
    const data = await response.json();

    expect(response.status).toBe(200);
    expect(data.message).toBe('Ruta protegida accesible');
    expect(data.timestamp).toBeDefined();
    expect(data.path).toBe('/api/admin/test');
  });

  it('debe incluir timestamp en la respuesta', async () => {
    const req = new NextRequest('http://localhost/api/admin/test', {
      method: 'GET',
      headers: {
        'x-api-key': 'test-admin-api-key',
      },
    });

    const response = await GET(req);
    const data = await response.json();

    expect(data.timestamp).toBeDefined();
    expect(new Date(data.timestamp).getTime()).toBeGreaterThan(0);
  });

  it('debe manejar errores inesperados (500)', async () => {
    // Este endpoint es muy simple y no tiene muchos casos de error
    // Simulamos un error forzando un fallo en Date
    const originalDate = Date;
    global.Date = jest.fn(() => {
      throw new Error('Error inesperado');
    }) as any;

    const req = new NextRequest('http://localhost/api/admin/test', {
      method: 'GET',
      headers: {
        'x-api-key': 'test-admin-api-key',
      },
    });

    const response = await GET(req);
    const data = await response.json();

    expect(response.status).toBe(500);
    expect(data.error).toBe('Error interno del servidor');

    global.Date = originalDate;
  });
});
