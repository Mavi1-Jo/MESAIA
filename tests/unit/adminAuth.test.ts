/**
 * Pruebas unitarias para lib/adminAuth.ts
 */

import {
  isAdminApiKeyConfigured,
  getAdminApiKey,
  validateAdminEnvVars,
} from '@/lib/adminAuth';

describe('adminAuth', () => {
  const originalEnv = process.env;

  beforeEach(() => {
    jest.resetModules();
    process.env = { ...originalEnv };
  });

  afterEach(() => {
    process.env = originalEnv;
  });

  describe('isAdminApiKeyConfigured', () => {
    it('debe retornar true cuando ADMIN_API_KEY está configurada', () => {
      process.env.ADMIN_API_KEY = 'test-key';
      expect(isAdminApiKeyConfigured()).toBe(true);
    });

    it('debe retornar false cuando ADMIN_API_KEY no está configurada', () => {
      delete process.env.ADMIN_API_KEY;
      expect(isAdminApiKeyConfigured()).toBe(false);
    });

    it('debe retornar false cuando ADMIN_API_KEY está vacía', () => {
      process.env.ADMIN_API_KEY = '';
      expect(isAdminApiKeyConfigured()).toBe(false);
    });
  });

  describe('getAdminApiKey', () => {
    it('debe retornar la API key cuando está configurada', () => {
      process.env.ADMIN_API_KEY = 'test-key-123';
      expect(getAdminApiKey()).toBe('test-key-123');
    });

    it('debe retornar undefined cuando no está configurada', () => {
      delete process.env.ADMIN_API_KEY;
      expect(getAdminApiKey()).toBeUndefined();
    });
  });

  describe('validateAdminEnvVars', () => {
    it('debe retornar estado correcto cuando todas las variables están configuradas', () => {
      process.env.ADMIN_API_KEY = 'test-key';
      process.env.NEXT_PUBLIC_SUPABASE_URL = 'https://test.supabase.co';
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = 'test-anon-key';
      process.env.SUPABASE_SERVICE_ROLE_KEY = 'test-service-key';

      const result = validateAdminEnvVars();

      expect(result.ADMIN_API_KEY.configured).toBe(true);
      expect(result.ADMIN_API_KEY.length).toBe(8);
      expect(result.NEXT_PUBLIC_SUPABASE_URL.configured).toBe(true);
      expect(result.NEXT_PUBLIC_SUPABASE_ANON_KEY.configured).toBe(true);
      expect(result.SUPABASE_SERVICE_ROLE_KEY.configured).toBe(true);
    });

    it('debe retornar estado incorrecto cuando faltan variables', () => {
      delete process.env.ADMIN_API_KEY;
      delete process.env.NEXT_PUBLIC_SUPABASE_URL;
      delete process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
      delete process.env.SUPABASE_SERVICE_ROLE_KEY;

      const result = validateAdminEnvVars();

      expect(result.ADMIN_API_KEY.configured).toBe(false);
      expect(result.ADMIN_API_KEY.length).toBe(0);
      expect(result.NEXT_PUBLIC_SUPABASE_URL.configured).toBe(false);
      expect(result.NEXT_PUBLIC_SUPABASE_ANON_KEY.configured).toBe(false);
      expect(result.SUPABASE_SERVICE_ROLE_KEY.configured).toBe(false);
    });

    it('debe incluir mensajes descriptivos para cada variable', () => {
      process.env.ADMIN_API_KEY = 'test-key';
      delete process.env.NEXT_PUBLIC_SUPABASE_URL;

      const result = validateAdminEnvVars();

      expect(result.ADMIN_API_KEY.message).toContain('Configurada correctamente');
      expect(result.NEXT_PUBLIC_SUPABASE_URL.message).toContain('no está configurada');
    });
  });
});

