# Refrescar QR de Mesa

Genera un nuevo token QR para una mesa, desactivando el anterior.

## Endpoint

```
POST /api/mesas/refrescar_qr
```

## Autenticación

Requiere autenticación Bearer JWT. Solo roles: admin, mesero, owner, manager.

```http
Authorization: Bearer tu-token-jwt
```

## Descripción

Este endpoint genera un nuevo token QR para una mesa y desactiva el token anterior. Útil cuando:

- Se necesita regenerar el código QR de una mesa
- Se sospecha que el token fue comprometido
- Se quiere invalidar todos los accesos previos

## Parámetros

### Body (JSON)

| Campo | Tipo | Requerido | Descripción |
|-------|------|-----------|-------------|
| `mesaId` | `integer` | Sí | ID de la mesa |

## Ejemplo de Request

```bash
curl -X POST https://api.mesaia.cl/api/mesas/refrescar_qr \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer tu-token-jwt" \
  -d '{
    "mesaId": 5
  }'
```

## Respuestas

### 200 OK - QR Refrescado

```json
{
  "ok": true,
  "token": "nuevo_token_abc123",
  "qr_url": "https://mesaia.cl/mesa/restaurante-demo?t=nuevo_token_abc123",
  "qr_data": "https://api.qrserver.com/v1/create-qr-code/?size=300x300&data=https://mesaia.cl/mesa/restaurante-demo?t=nuevo_token_abc123",
  "mesa": {
    "id": 5,
    "name": "Mesa 5",
    "restaurant_id": "rest_123"
  },
  "mensaje": "QR refrescado correctamente. El token anterior ha sido desactivado."
}
```

**Campos de respuesta:**
- `ok` (boolean): Operación exitosa
- `token` (string): Nuevo token generado
- `qr_url` (string): URL completa para el QR
- `qr_data` (string): URL del servicio de generación de QR
- `mesa` (object): Información de la mesa
- `mensaje` (string): Mensaje de confirmación

### 400 Bad Request - Datos Inválidos

```json
{
  "error": "mesaId requerido"
}
```

### 401 Unauthorized - No Autenticado

```json
{
  "error": "No autorizado. Se requiere autenticación de admin o mesero."
}
```

### 404 Not Found - Mesa No Encontrada

```json
{
  "error": "Mesa no encontrada"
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
| 200 | QR refrescado exitosamente |
| 400 | `mesaId` faltante |
| 401 | No autenticado o token inválido |
| 404 | Mesa no encontrada |
| 500 | Error del servidor |

## Notas

- El token anterior se desactiva automáticamente
- Se genera un nuevo token único
- La URL del QR incluye el slug del restaurante
- El QR se puede generar usando el servicio externo proporcionado en `qr_data`
- Requiere permisos de administrador o mesero

