/**
 * Configuración global para las pruebas
 * Carga variables de entorno fake y registra mocks globales
 */

// Variables de entorno fake (usar fallback, no sobrescribir si ya existen)
process.env.TEST_MODE = process.env.TEST_MODE ?? '1';
process.env.NEXT_PUBLIC_SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL ?? 'https://test.supabase.co';
process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? 'test-anon-key';
process.env.SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY ?? 'test-service-role-key';
process.env.ADMIN_API_KEY = process.env.ADMIN_API_KEY ?? 'test-admin-api-key';
process.env.OPENAI_API_KEY = process.env.OPENAI_API_KEY ?? 'test-openai-key';

// Mock global de Next.js
global.fetch = jest.fn();

// Mock de NextRequest y NextResponse
class MockNextRequest {
  url: string;
  method: string;
  headers: Headers;
  nextUrl: { pathname: string };
  private _body: any;

  constructor(url: string, init?: { method?: string; headers?: HeadersInit; body?: BodyInit }) {
    this.url = url;
    this.method = init?.method || 'GET';
    this.headers = new Headers(init?.headers || {});
    this.nextUrl = { pathname: new URL(url).pathname };
    
    if (init?.body) {
      if (typeof init.body === 'string') {
        try {
          this._body = JSON.parse(init.body);
        } catch {
          this._body = init.body;
        }
      } else {
        this._body = init.body;
      }
    }
  }

  async json() {
    if (this._body) {
      return Promise.resolve(this._body);
    }
    return Promise.resolve({});
  }
}

jest.mock('next/server', () => ({
  NextRequest: MockNextRequest,
  NextResponse: {
    json: jest.fn((body, init) => ({
      json: async () => body,
      status: init?.status || 200,
      headers: new Headers(init?.headers || {}),
    })),
    redirect: jest.fn((url) => ({
      url,
      status: 302,
    })),
  },
}));

// Mock de createClient de Supabase
jest.mock('@supabase/supabase-js', () => {
  const { createMockSupabaseClient } = require('./mocks/supabaseMock');
  return {
    createClient: jest.fn(() => createMockSupabaseClient()),
  };
});

// Limpiar mocks antes de cada prueba
beforeEach(() => {
  jest.clearAllMocks();
  const { resetMockData } = require('./mocks/supabaseMock');
  resetMockData();
});

