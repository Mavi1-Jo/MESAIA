/**
 * Helper para crear requests de prueba
 */

import { NextRequest } from 'next/server';

export function createRequest(url: string, init?: { method?: string; headers?: HeadersInit; body?: any }): NextRequest {
  const headers = new Headers(init?.headers || {});
  let body: BodyInit | undefined;
  
  if (init?.body) {
    body = JSON.stringify(init.body);
    headers.set('content-type', 'application/json');
  }
  
  return new NextRequest(url, { 
    method: init?.method || 'GET',
    headers,
    body,
  });
}

