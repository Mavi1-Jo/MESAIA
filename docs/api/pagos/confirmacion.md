# Confirmación de Pago (Webhook)

Webhook llamado por Flow.cl cuando un pago cambia de estado.

## Endpoint

```
POST /api/pagos/confirmacion
```

## Autenticación

La seguridad se garantiza mediante verificación de firma de Flow. No requiere autenticación tradicional.

## Descripción

Este endpoint es un webhook que Flow.cl llama automáticamente cuando un pago cambia de estado. Procesa:

- Pagos completos
- Pagos parciales
- Pagos rechazados
- Pagos anulados

## Parámetros

### Body (JSON o Form-URLEncoded)

Flow envía los datos como JSON o form-urlencoded. El endpoint acepta ambos formatos.

| Campo | Tipo | Descripción |
|-------|------|-------------|
| `token` | `string` | Token de la orden |
| `status` | `integer` | Estado del pago: 1=pendiente, 2=pagado, 3=rechazado, 4=anulado |
| `flowOrder` | `string` | ID de la orden en Flow |
| `commerceOrder` | `string` | ID del pedido en el comercio |

## Estados de Flow

| Status | Descripción |
|--------|-------------|
| 1 | Pendiente |
| 2 | Pagado |
| 3 | Rechazado |
| 4 | Anulado |

## Respuestas

### 200 OK - Webhook Procesado

```json
{
  "ok": true
}
```

### 400 Bad Request - Datos Inválidos

```json
{
  "error": "Faltan datos de la orden"
}
```

### 401 Unauthorized - Firma Inválida

```json
{
  "error": "Firma inválida"
}
```

### 500 Internal Server Error

```json
{
  "ok": true,
  "error": "Error procesando webhook"
}
```

**Nota**: El endpoint siempre responde 200 a Flow para evitar reintentos, incluso si hay errores internos.

## Códigos de Error

| Código | Descripción |
|--------|-------------|
| 200 | Webhook procesado (siempre responde 200 a Flow) |
| 400 | Datos inválidos |
| 401 | Firma inválida |
| 500 | Error interno (pero responde 200 a Flow) |

## Procesamiento

### Pago Exitoso (status = 2)

1. Busca el pedido por `flow_order_id` o `pedido_id`
2. Si es pago parcial, busca en `pagos_parciales`
3. Aplica el pago usando `aplicarPago()`
4. Actualiza `total_pagado` y `saldos` del pedido
5. Si está completamente pagado, marca `pagado = true` y `status = "pagado"`
6. Actualiza estado del pago parcial a `"confirmed"`
7. Registra el pago en la tabla `pagos`
8. Envía notificación en tiempo real

### Pago Rechazado (status = 3)

1. Actualiza estado del pedido a `"pago_rechazado"`
2. Actualiza estado del pago parcial a `"failed"`

### Pago Anulado (status = 4)

1. Actualiza estado del pedido a `"pago_anulado"`
2. Actualiza estado del pago parcial a `"cancelled"`

## Notas

- **IMPORTANTE**: Este endpoint debe ser accesible públicamente para que Flow pueda llamarlo
- La seguridad se garantiza mediante verificación de firma
- Siempre responde 200 a Flow para evitar reintentos
- Los errores se registran en logs pero no se exponen a Flow
- Soporta tanto pagos completos como parciales
- Envía notificaciones en tiempo real cuando se confirma un pago

## Configuración en Flow

Este endpoint debe configurarse como URL de confirmación en Flow:

```
https://api.mesaia.cl/api/pagos/confirmacion
```

## Verificación de Firma

El endpoint verifica la firma de Flow usando `verifySignature()` para asegurar que la solicitud proviene realmente de Flow.

