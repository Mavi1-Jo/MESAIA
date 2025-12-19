# Health Check

Endpoint de diagnóstico para verificar la configuración del sistema.

## Endpoint

```
GET /api/admin/health
```

## Autenticación

Requiere el header `x-api-key` con una clave de administración válida.

```http
x-api-key: tu-api-key-aqui
```

## Descripción

Este endpoint verifica el estado del sistema y la configuración de variables de entorno críticas. Es útil para:

- Verificar que todas las variables de entorno estén configuradas correctamente
- Diagnosticar problemas de configuración
- Monitorear el estado del sistema

## Parámetros

No requiere parámetros.

## Ejemplo de Request

```bash
curl -X GET https://api.mesaia.cl/api/admin/health \
  -H "x-api-key: tu-api-key-aqui"
```

## Respuestas

### 200 OK - Estado del Sistema

```json
{
  "status": "ok",
  "message": "Todas las variables de entorno críticas están configuradas",
  "timestamp": "2024-01-15T14:30:00.000Z",
  "environment": {
    "nodeEnv": "production",
    "variables": {
      "ADMIN_API_KEY": {
        "configured": true,
        "message": "✅ ADMIN_API_KEY está configurada"
      },
      "NEXT_PUBLIC_SUPABASE_URL": {
        "configured": true,
        "message": "✅ NEXT_PUBLIC_SUPABASE_URL está configurada"
      },
      "NEXT_PUBLIC_SUPABASE_ANON_KEY": {
        "configured": true,
        "message": "✅ NEXT_PUBLIC_SUPABASE_ANON_KEY está configurada"
      }
    }
  },
  "middleware": {
    "active": true,
    "message": "El middleware está protegiendo las rutas /api/admin/*"
  }
}
```

**Campos de respuesta:**
- `status` (string): Estado general: `"ok"` o `"warning"`
- `message` (string): Mensaje descriptivo del estado
- `timestamp` (string): Fecha y hora de la verificación (ISO 8601)
- `environment` (object): Información del entorno
  - `nodeEnv` (string): Entorno de Node.js (`development`, `production`, etc.)
  - `variables` (object): Estado de cada variable de entorno crítica
- `middleware` (object): Estado del middleware de seguridad
  - `active` (boolean): Si el middleware está activo
  - `message` (string): Mensaje descriptivo

### 200 OK - Advertencia (Warning)

Si hay variables críticas no configuradas:

```json
{
  "status": "warning",
  "message": "Algunas variables de entorno críticas no están configuradas",
  "timestamp": "2024-01-15T14:30:00.000Z",
  "environment": {
    "nodeEnv": "development",
    "variables": {
      "ADMIN_API_KEY": {
        "configured": true,
        "message": "✅ ADMIN_API_KEY está configurada"
      },
      "NEXT_PUBLIC_SUPABASE_URL": {
        "configured": false,
        "message": "⚠️ NEXT_PUBLIC_SUPABASE_URL no está configurada en .env.local"
      }
    }
  },
  "middleware": {
    "active": true,
    "message": "El middleware está protegiendo las rutas /api/admin/*"
  }
}
```

### 500 Internal Server Error

```json
{
  "error": "Internal Server Error",
  "message": "Error desconocido",
  "details": "Stack trace (solo en desarrollo)"
}
```

## Códigos de Error

| Código | Descripción |
|--------|-------------|
| 200 | Verificación completada (puede ser `ok` o `warning`) |
| 500 | Error del servidor |

## Variables de Entorno Verificadas

El endpoint verifica las siguientes variables críticas:

- `ADMIN_API_KEY`: Clave de API para endpoints administrativos
- `NEXT_PUBLIC_SUPABASE_URL`: URL de Supabase
- `NEXT_PUBLIC_SUPABASE_ANON_KEY`: Clave anónima de Supabase

## Notas

- El endpoint siempre retorna 200, incluso si hay advertencias (usa `status: "warning"`)
- Los detalles de errores solo se muestran en modo desarrollo
- Las respuestas incluyen headers de cache-control para evitar caché
- Útil para monitoreo y alertas automáticas

## Rate Limit

No hay rate limit específico, pero se recomienda no hacer más de 10 requests por minuto.

## Ejemplo de Uso

```javascript
const response = await fetch('https://api.mesaia.cl/api/admin/health', {
  method: 'GET',
  headers: {
    'x-api-key': 'tu-api-key'
  }
});

const health = await response.json();

if (health.status === 'ok') {
  console.log('✅ Sistema configurado correctamente');
} else {
  console.warn('⚠️ Advertencias de configuración:', health.message);
  // Revisar variables no configuradas
  Object.entries(health.environment.variables).forEach(([key, value]) => {
    if (!value.configured) {
      console.error(`❌ ${key}: ${value.message}`);
    }
  });
}
```

## Uso para Monitoreo

Este endpoint es ideal para configurar alertas de monitoreo:

```bash
# Ejemplo de script de monitoreo
#!/bin/bash
RESPONSE=$(curl -s -H "x-api-key: $ADMIN_API_KEY" https://api.mesaia.cl/api/admin/health)
STATUS=$(echo $RESPONSE | jq -r '.status')

if [ "$STATUS" != "ok" ]; then
  echo "ALERTA: Sistema con problemas de configuración"
  # Enviar notificación (email, Slack, etc.)
fi
```

