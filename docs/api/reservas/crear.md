# Crear Reserva Pagada

Crea una reserva con pago en Flow.cl. Requiere monto_reserva.

## Endpoint

```
POST /api/reservas/crear
```

## Autenticación

No requiere autenticación específica.

## Descripción

Este endpoint crea una reserva que requiere pago previo. Crea una orden de pago en Flow.cl y retorna la URL donde el cliente debe pagar.

## Parámetros

### Body (JSON)

| Campo | Tipo | Requerido | Descripción |
|-------|------|-----------|-------------|
| `mesa_id` | `integer` | Sí | ID de la mesa |
| `nombre_cliente` | `string` | Sí | Nombre del cliente |
| `hora_llegada` | `string` | Sí | Fecha y hora de llegada (ISO 8601) |
| `monto_reserva` | `number` | Sí | Monto de la reserva (debe ser > 0) |

## Ejemplo de Request

```bash
curl -X POST https://api.mesaia.cl/api/reservas/crear \
  -H "Content-Type: application/json" \
  -d '{
    "mesa_id": 5,
    "nombre_cliente": "Juan Pérez",
    "hora_llegada": "2024-01-15T20:00:00.000Z",
    "monto_reserva": 10000
  }'
```

## Respuestas

### 200 OK - Reserva Creada y URL de Pago Generada

```json
{
  "url": "https://www.flow.cl/app/web/pago/externo/abc123",
  "flow_order_id": "12345678",
  "mesa_id": 5,
  "reserva_expira": "2024-01-15T21:00:00.000Z"
}
```

**Campos de respuesta:**
- `url` (string): URL de Flow donde el cliente debe pagar
- `flow_order_id` (string): ID de la orden en Flow
- `mesa_id` (integer): ID de la mesa
- `reserva_expira` (string): Fecha y hora de expiración (ISO 8601)

### 400 Bad Request - Datos Inválidos

```json
{
  "error": "Faltan campos requeridos: mesa_id, nombre_cliente, hora_llegada, monto_reserva"
}
```

O si el monto es inválido:

```json
{
  "error": "El monto de la reserva debe ser mayor a 0"
}
```

### 404 Not Found - Mesa No Encontrada

```json
{
  "error": "Mesa no encontrada o inactiva"
}
```

### 409 Conflict - Mesa Ya Tiene Reserva

```json
{
  "error": "Esta mesa ya tiene una reserva activa"
}
```

### 500 Internal Server Error

```json
{
  "error": "Error al crear la orden de pago en Flow",
  "detalle": "Mensaje de error de Flow"
}
```

## Códigos de Error

| Código | Descripción |
|--------|-------------|
| 200 | Reserva creada y URL de pago generada |
| 400 | Datos inválidos |
| 404 | Mesa no encontrada |
| 409 | Mesa ya tiene reserva activa |
| 500 | Error del servidor o error de Flow |

## Notas

- Crea una orden de pago en Flow.cl
- Guarda el `flow_order_id` en la mesa como `reserva_pago_flow_id`
- La reserva expira 1 hora después de la hora de llegada
- El estado inicial de la reserva es `"separada"` (no confirmada hasta que se pague)
- La confirmación del pago se recibe vía webhook en `/api/reservas/confirmar`
- El cliente debe ser redirigido a la URL proporcionada para pagar

## Flujo Completo

1. Cliente crea reserva → Este endpoint
2. Redirigir cliente a URL de Flow
3. Cliente paga en Flow
4. Flow envía webhook → `/api/reservas/confirmar`
5. Sistema confirma la reserva (`reserva_confirmada = true`)

