# Test

Endpoint de prueba para verificar que el middleware de autenticación funciona correctamente.

## Endpoint

```
GET /api/admin/test
```

## Autenticación

Requiere el header `x-api-key` con una clave de administración válida.

```http
x-api-key: tu-api-key-aqui
```

## Descripción

Este endpoint es una herramienta de diagnóstico simple que verifica:

- Que el middleware de autenticación esté funcionando
- Que la API key sea válida
- Que la ruta esté accesible

Es útil para:
- Probar la configuración de autenticación
- Verificar conectividad con la API
- Debugging de problemas de acceso

## Parámetros

No requiere parámetros.

## Ejemplo de Request

```bash
curl -X GET https://api.mesaia.cl/api/admin/test \
  -H "x-api-key: tu-api-key-aqui"
```

## Respuestas

### 200 OK - Ruta Protegida Accesible

```json
{
  "message": "Ruta protegida accesible",
  "timestamp": "2024-01-15T14:30:00.000Z",
  "path": "/api/admin/test"
}
```

**Campos de respuesta:**
- `message` (string): Mensaje de confirmación
- `timestamp` (string): Fecha y hora de la solicitud (ISO 8601)
- `path` (string): Ruta accedida

### 401 Unauthorized - API Key Faltante

```json
{
  "error": "Unauthorized",
  "message": "Se requiere el header 'x-api-key' para acceder a esta ruta"
}
```

### 403 Forbidden - API Key Inválida

```json
{
  "error": "Forbidden",
  "message": "API key inválida"
}
```

### 500 Internal Server Error

```json
{
  "error": "Error interno del servidor",
  "message": "Error desconocido"
}
```

## Códigos de Error

| Código | Descripción |
|--------|-------------|
| 200 | Ruta accesible y autenticación exitosa |
| 401 | API key no proporcionada |
| 403 | API key inválida |
| 500 | Error del servidor |

## Notas

- Este endpoint no realiza ninguna operación en la base de datos
- Es completamente seguro de usar para pruebas
- No tiene efectos secundarios
- Útil para verificar conectividad y autenticación antes de hacer requests más complejos

## Rate Limit

No hay rate limit específico.

## Ejemplo de Uso

### Verificar autenticación

```javascript
async function testAuth(apiKey) {
  try {
    const response = await fetch('https://api.mesaia.cl/api/admin/test', {
      method: 'GET',
      headers: {
        'x-api-key': apiKey
      }
    });

    if (response.ok) {
      const data = await response.json();
      console.log('✅ Autenticación exitosa:', data.message);
      return true;
    } else if (response.status === 401) {
      console.error('❌ API key no proporcionada');
      return false;
    } else if (response.status === 403) {
      console.error('❌ API key inválida');
      return false;
    }
  } catch (error) {
    console.error('❌ Error de conexión:', error);
    return false;
  }
}

// Uso
testAuth('tu-api-key');
```

### Script de prueba rápida

```bash
#!/bin/bash
API_KEY="tu-api-key-aqui"

echo "Probando autenticación..."
RESPONSE=$(curl -s -w "\n%{http_code}" -H "x-api-key: $API_KEY" \
  https://api.mesaia.cl/api/admin/test)

HTTP_CODE=$(echo "$RESPONSE" | tail -n1)
BODY=$(echo "$RESPONSE" | head -n-1)

if [ "$HTTP_CODE" = "200" ]; then
  echo "✅ Autenticación exitosa"
  echo "$BODY" | jq .
else
  echo "❌ Error: HTTP $HTTP_CODE"
  echo "$BODY" | jq .
fi
```

## Integración con CI/CD

Este endpoint es útil para verificar la configuración en pipelines de CI/CD:

```yaml
# Ejemplo para GitHub Actions
- name: Test API Authentication
  run: |
    RESPONSE=$(curl -s -H "x-api-key: ${{ secrets.ADMIN_API_KEY }}" \
      https://api.mesaia.cl/api/admin/test)
    if echo "$RESPONSE" | jq -e '.message' > /dev/null; then
      echo "✅ API authentication working"
    else
      echo "❌ API authentication failed"
      exit 1
    fi
```

