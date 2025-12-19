# Validar Token de Mesa (Interno)

Valida un token de mesa con detección de multi-scan y registro de eventos de seguridad.

## Endpoint

```
POST /api/mesas/validar_token
```

## Autenticación

No requiere autenticación específica.

## Descripción

Este endpoint es la versión interna mejorada para validar tokens de mesa. Incluye:

- Validación de token con registro de eventos
- Detección de multi-scan (mismo token desde diferentes IPs)
- Conteo de conexiones activas
- Registro de intentos fallidos

## Parámetros

### Body (JSON)

| Campo | Tipo | Requerido | Descripción |
|-------|------|-----------|-------------|
| `token` | `string` | Sí | Token de validación de la mesa |

## Ejemplo de Request

```bash
curl -X POST https://api.mesaia.cl/api/mesas/validar_token \
  -H "Content-Type: application/json" \
  -d '{
    "token": "abc123xyz789"
  }'
```

## Respuestas

### 200 OK - Token Válido

```json
{
  "ok": true,
  "valido": true,
  "acceso_permitido": true,
  "mesa": {
    "id": 5,
    "name": "Mesa 5",
    "restaurant_id": "rest_123"
  },
  "token_id": "token_456",
  "alertas": {
    "multi_scan": false,
    "cantidad_ips": 1,
    "conexiones_activas": 2
  }
}
```

**Campos de respuesta:**
- `ok` (boolean): Operación exitosa
- `valido` (boolean): Token válido
- `acceso_permitido` (boolean): Acceso permitido
- `mesa` (object): Información de la mesa
- `token_id` (string): ID del token
- `alertas` (object): Alertas de seguridad
  - `multi_scan` (boolean): Si se detectó multi-scan
  - `cantidad_ips` (integer): Cantidad de IPs diferentes usando el token
  - `conexiones_activas` (integer): Conexiones activas recientes

### 400 Bad Request - Token Requerido

```json
{
  "error": "Token requerido"
}
```

### 401 Unauthorized - Token Inválido

```json
{
  "ok": false,
  "valido": false,
  "acceso_permitido": false,
  "error": "Token inválido"
}
```

### 403 Forbidden - Mesa Bloqueada

```json
{
  "ok": false,
  "valido": true,
  "acceso_permitido": false,
  "error": "La mesa está bloqueada o inactiva",
  "mesa": {
    "id": 5,
    "name": "Mesa 5"
  }
}
```

### 500 Internal Server Error

```json
{
  "error": "Error interno del servidor"
}
```

## Códigos de Error

| Código | Descripción |
|--------|-------------|
| 200 | Token válido |
| 400 | Token no proporcionado |
| 401 | Token inválido |
| 403 | Mesa bloqueada |
| 500 | Error del servidor |

## Detección de Multi-Scan

El endpoint detecta si el mismo token se está usando desde múltiples IPs:

- **1-2 IPs**: Riesgo bajo, acceso permitido
- **3+ IPs**: Riesgo alto, acceso denegado

## Notas

- Registra todos los intentos de validación (exitosos y fallidos)
- Detecta patrones sospechosos de uso
- Cuenta conexiones activas en los últimos 5 minutos
- Si hay más de 10 conexiones simultáneas, marca como riesgo alto

