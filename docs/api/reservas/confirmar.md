# Confirmar Reserva (Webhook)

Webhook llamado por Flow.cl cuando el pago de una reserva cambia de estado.

## Endpoint

```
POST /api/reservas/confirmar
```

## Autenticación

La seguridad se garantiza mediante verificación de firma de Flow. No requiere autenticación tradicional.

## Descripción

Este endpoint es un webhook que Flow.cl llama automáticamente cuando el pago de una reserva cambia de estado.

## Parámetros

### Body (JSON o Form-URLEncoded)

Flow envía los datos como JSON o form-urlencoded.

| Campo | Tipo | Descripción |
|-------|------|-------------|
| `token` | `string` | Token de la orden |
| `status` | `integer` | Estado: 1=pendiente, 2=pagado, 3=rechazado, 4=anulado |
| `flowOrder` | `string` | ID de la orden en Flow |
| `commerceOrder` | `string` | ID del pedido en el comercio |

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

## Procesamiento

### Pago Exitoso (status = 2)

1. Busca la mesa por `reserva_pago_flow_id`
2. Actualiza `reserva_confirmada = true`
3. Actualiza `estado_reserva = "pagada"`
4. Envía notificación en tiempo real (evento `RESERVA_CONFIRMADA`)

### Pago Rechazado (status = 3)

1. Libera la reserva (limpia todos los campos de reserva)

### Pago Anulado (status = 4)

1. Libera la reserva (limpia todos los campos de reserva)

## Notas

- **IMPORTANTE**: Este endpoint debe ser accesible públicamente para que Flow pueda llamarlo
- La seguridad se garantiza mediante verificación de firma
- Siempre responde 200 a Flow para evitar reintentos
- Los errores se registran en logs pero no se exponen a Flow

