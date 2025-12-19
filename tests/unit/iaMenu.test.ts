/**
 * Pruebas unitarias para lib/iaMenu.js
 */

import { generarTextoMenuIA } from '@/lib/iaMenu';

// Mock de fetch global
global.fetch = jest.fn();

describe('iaMenu', () => {
  const originalEnv = process.env;

  beforeEach(() => {
    jest.resetModules();
    process.env = { ...originalEnv };
    process.env.OPENAI_API_KEY = 'test-openai-key';
    (global.fetch as jest.Mock).mockClear();
  });

  afterEach(() => {
    process.env = originalEnv;
  });

  describe('generarTextoMenuIA', () => {
    it('debe generar contenido IA correctamente', async () => {
      const mockResponse = {
        choices: [
          {
            message: {
              content: JSON.stringify({
                descripcion_ia: 'Deliciosa hamburguesa artesanal con ingredientes frescos',
                tags_ia: 'popular,recomendado,casero',
                upsell_ia: 'Perfecto acompañado de papas fritas',
              }),
            },
          },
        ],
      };

      (global.fetch as jest.Mock).mockResolvedValueOnce({
        ok: true,
        json: async () => mockResponse,
      });

      const producto = {
        nombre: 'Hamburguesa Clásica',
        descripcion: 'Hamburguesa con carne, lechuga, tomate',
        categoria: 'Platos Principales',
        precio: 8500,
      };

      const resultado = await generarTextoMenuIA(producto);

      expect(resultado.descripcion_ia).toBeDefined();
      expect(resultado.tags_ia).toBeDefined();
      expect(resultado.upsell_ia).toBeDefined();
      expect(global.fetch).toHaveBeenCalledTimes(1);
    });

    it('debe manejar respuesta con markdown', async () => {
      const mockResponse = {
        choices: [
          {
            message: {
              content: '```json\n' +
                JSON.stringify({
                  descripcion_ia: 'Descripción test',
                  tags_ia: 'tag1,tag2',
                  upsell_ia: 'Upsell test',
                }) +
                '\n```',
            },
          },
        ],
      };

      (global.fetch as jest.Mock).mockResolvedValueOnce({
        ok: true,
        json: async () => mockResponse,
      });

      const producto = {
        nombre: 'Producto Test',
      };

      const resultado = await generarTextoMenuIA(producto);

      expect(resultado.descripcion_ia).toBe('Descripción test');
      expect(resultado.tags_ia).toBe('tag1,tag2');
    });

    it('debe lanzar error si falta OPENAI_API_KEY', async () => {
      delete process.env.OPENAI_API_KEY;

      const producto = {
        nombre: 'Producto Test',
      };

      await expect(generarTextoMenuIA(producto)).rejects.toThrow('OPENAI_API_KEY');
    });

    it('debe lanzar error si la respuesta de OpenAI no tiene los campos requeridos', async () => {
      const mockResponse = {
        choices: [
          {
            message: {
              content: JSON.stringify({
                descripcion_ia: 'Solo descripción',
                // Faltan tags_ia y upsell_ia
              }),
            },
          },
        ],
      };

      (global.fetch as jest.Mock).mockResolvedValueOnce({
        ok: true,
        json: async () => mockResponse,
      });

      const producto = {
        nombre: 'Producto Test',
      };

      await expect(generarTextoMenuIA(producto)).rejects.toThrow('campos requeridos');
    });

    it('debe lanzar error si OpenAI API falla', async () => {
      (global.fetch as jest.Mock).mockResolvedValueOnce({
        ok: false,
        status: 401,
        statusText: 'Unauthorized',
      });

      const producto = {
        nombre: 'Producto Test',
      };

      await expect(generarTextoMenuIA(producto)).rejects.toThrow('Error en API de OpenAI');
    });
  });
});

