import { defineConfig, devices } from '@playwright/test';

/**
 * Configuración de Playwright para tests E2E
 * @see https://playwright.dev/docs/test-configuration
 */
export default defineConfig({
  testDir: './tests/e2e',
  /* Ejecutar tests en paralelo */
  fullyParallel: true,
  /* Fallar el build en CI si accidentalmente dejaste test.only en el código */
  forbidOnly: !!process.env.CI,
  /* Retry en CI solo */
  retries: process.env.CI ? 2 : 0,
  /* Opciones para workers */
  workers: process.env.CI ? 1 : undefined,
  /* Configuración de reporter */
  reporter: 'html',
  /* Opciones compartidas para todos los proyectos */
  use: {
    /* Base URL para usar en navegación como await page.goto('/') */
    baseURL: process.env.PLAYWRIGHT_BASE_URL || 'http://localhost:3000',
    /* Recopilar trace cuando se retry un test fallido */
    trace: 'on-first-retry',
    /* Screenshot solo en fallos */
    screenshot: 'only-on-failure',
  },

  /* Configurar proyectos para navegadores principales */
  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'] },
    },
  ],

  /* Ejecutar servidor de desarrollo antes de los tests */
  webServer: {
    command: 'npm run dev',
    url: 'http://localhost:3000',
    reuseExistingServer: !process.env.CI,
    timeout: 120 * 1000,
  },
});



