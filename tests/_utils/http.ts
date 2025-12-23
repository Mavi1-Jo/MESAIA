// tests/_utils/http.ts
// Utilidades para hacer requests HTTP en tests

export interface TestRequestOptions {
  method?: string;
  headers?: Record<string, string>;
  body?: any;
}

/**
 * Hace un request HTTP (mock o real según configuración)
 */
export async function testRequest(
  url: string,
  options: TestRequestOptions = {}
): Promise<{ status: number; body: any; headers: Headers }> {
  const { method = "GET", headers = {}, body } = options;

  // Si hay TEST_BASE_URL, hacer request real
  const baseUrl = process.env.TEST_BASE_URL;
  if (baseUrl) {
    const fullUrl = url.startsWith("http") ? url : `${baseUrl}${url}`;
    const response = await fetch(fullUrl, {
      method,
      headers: {
        "Content-Type": "application/json",
        ...headers,
      },
      body: body ? JSON.stringify(body) : undefined,
    });

    const responseBody = await response.json().catch(() => ({}));
    return {
      status: response.status,
      body: responseBody,
      headers: response.headers,
    };
  }

  // Mock response para tests sin servidor
  return {
    status: 200,
    body: { ok: true },
    headers: new Headers(),
  };
}


