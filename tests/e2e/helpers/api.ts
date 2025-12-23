/**
 * Helpers para llamadas API en tests E2E
 */

import { Page } from '@playwright/test';

/**
 * Realiza un POST request a una API usando el contexto del navegador (con cookies)
 * @param page - Instancia de Playwright Page
 * @param url - URL del endpoint (relativa o absoluta)
 * @param body - Body del request (será serializado a JSON)
 * @returns Response con status y data
 */
export async function apiPost(
  page: Page,
  url: string,
  body: any
): Promise<{ status: number; data: any }> {
  // Obtener la base URL del contexto
  const baseURL = page.url().split('/').slice(0, 3).join('/');
  const fullUrl = url.startsWith('http') ? url : `${baseURL}${url}`;

  // Realizar el request usando el contexto del navegador (incluye cookies automáticamente)
  const response = await page.request.post(fullUrl, {
    data: body,
    headers: {
      'Content-Type': 'application/json',
    },
  });

  // Obtener el body de la respuesta
  let data: any = {};
  try {
    data = await response.json();
  } catch {
    // Si no es JSON, intentar como texto
    data = { message: await response.text() };
  }

  return {
    status: response.status(),
    data,
  };
}

/**
 * Realiza un GET request a una API usando el contexto del navegador (con cookies)
 * @param page - Instancia de Playwright Page
 * @param url - URL del endpoint (relativa o absoluta)
 * @returns Response con status y data
 */
export async function apiGet(
  page: Page,
  url: string
): Promise<{ status: number; data: any }> {
  // Obtener la base URL del contexto
  const baseURL = page.url().split('/').slice(0, 3).join('/');
  const fullUrl = url.startsWith('http') ? url : `${baseURL}${url}`;

  // Realizar el request usando el contexto del navegador (incluye cookies automáticamente)
  const response = await page.request.get(fullUrl);

  // Obtener el body de la respuesta
  let data: any = {};
  try {
    data = await response.json();
  } catch {
    // Si no es JSON, intentar como texto
    data = { message: await response.text() };
  }

  return {
    status: response.status(),
    data,
  };
}



