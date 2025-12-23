/**
 * Helpers para autenticación en tests E2E
 */

import { Page } from '@playwright/test';

/**
 * Realiza login en la aplicación
 * @param page - Instancia de Playwright Page
 * @param email - Email del usuario
 * @param password - Contraseña del usuario
 */
export async function login(page: Page, email: string, password: string): Promise<void> {
  // Navegar a la página de login
  await page.goto('/login');

  // Esperar a que el formulario esté visible
  await page.waitForSelector('#email', { state: 'visible' });

  // Llenar el formulario
  await page.fill('#email', email);
  await page.fill('#password', password);

  // Enviar el formulario
  await page.click('button[type="submit"]');

  // Esperar a que el login se complete (redirección o mensaje de error)
  // Si hay error, esperamos a que aparezca el mensaje
  // Si es exitoso, esperamos redirección o cambio de URL
  try {
    await page.waitForURL(/^\/(admin|dashboard|$)/, { timeout: 5000 }).catch(() => {
      // Si no hay redirección, puede haber un error, esperamos un poco más
    });
  } catch {
    // Si no hay redirección, el login puede haber fallado, pero continuamos
  }

  // Esperar un momento para que las cookies se establezcan
  await page.waitForTimeout(1000);
}

/**
 * Obtiene las cookies de sesión después del login
 * @param page - Instancia de Playwright Page
 * @returns Cookies de sesión
 */
export async function getSessionCookies(page: Page): Promise<string> {
  const cookies = await page.context().cookies();
  return cookies.map(c => `${c.name}=${c.value}`).join('; ');
}



