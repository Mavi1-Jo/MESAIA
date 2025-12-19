# Liberar Mesa Automáticamente

Libera una mesa automáticamente cuando un pedido está completamente pagado o se detecta que la mesa está libre.

## Endpoint

```
POST /api/mesas/liberar_auto
```

## Autenticación

No requiere autenticación específica. Generalmente llamado por el sistema automáticamente.

## Descripción

Este endpoint libera una mesa automáticamente, limpiando todos los datos de reserva. Se llama automáticamente cuando:

- Un pedido está completamente pagado y el cliente se ha ido
- Se detecta que la mesa está libre después de un tiempo
- Un sistema externo detecta que la mesa debe liberarse

## Parámetros

### Body (JSON)

| Campo | Tipo | Requerido | Descripción |
|-------|------|-----------|-------------|
| `mesa_id` | `integer` | Sí | ID de la mesa |

## Ejemplo de Request

```bash
curl -X POST https://api.mesaia.cl/api/mesas/liberar_auto \
  -H "Content-Type: application/json" \
  -d '{
    "mesa_id": 5
  }'
```

## Respuestas

### 200 OK - Mesa Liberada

```json
{
  "ok": true,
  "message": "Mesa liberada automáticamente",
  "mesa_id": 5
}
```

### 400 Bad Request - Datos Inválidos

```json
{
  "error": "Se requiere mesa_id"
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
| 200 | Mesa liberada exitosamente |
| 400 | `mesa_id` faltante |
| 404 | Mesa no encontrada |
| 500 | Error del servidor |

## Notas

- Limpia todos los campos de reserva de la mesa
- Envía notificación en tiempo real (evento `MESA_LIBRE_AUTO`)
- Actualiza `updated_at` con la fecha/hora actual
- Generalmente llamado por el sistema, no por usuarios directamente

## Campos Limpiados

Al liberar una mesa, se limpian los siguientes campos:

- `estado_reserva`: Se establece en `null`
- `reserva_confirmada`: Se establece en `false`
- `reserva_nombre`: Se establece en `null`
- `reserva_hora`: Se establece en `null`
- `reserva_pago_flow_id`: Se establece en `null`
- `reserva_monto`: Se establece en `null`
- `reserva_expira`: Se establece en `null`

