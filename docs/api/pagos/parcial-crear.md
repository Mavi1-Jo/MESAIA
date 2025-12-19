# Crear Pago Parcial

Crea una orden de pago parcial en Flow.cl. Permite dividir el pago de un pedido entre múltiples personas.

## Endpoint

```
POST /api/pagos/parcial/crear
```

## Autenticación

No requiere autenticación específica.

## Descripción

Este endpoint permite crear pagos parciales de un pedido, útil para dividir la cuenta entre múltiples personas. El monto puede especificarse como:

- **Monto exacto**: Cantidad específica en CLP
- **Porcentaje**: Porcentaje del total original

## Parámetros

### Body (JSON)

| Campo | Tipo | Requerido | Descripción |
|-------|------|-----------|-------------|
| `pedido_id` | `integer` | Sí | ID del pedido |
| `monto` | `number` | Sí* | Monto a pagar (requerido si no se usa porcentaje) |
| `propina` | `number` | No | Propina adicional (default: 0) |
| `persona` | `string` | No | Nombre de la persona que paga |
| `tipo_monto` | `string` | No | Tipo: `"exacto"` o `"porcentaje"` |
| `porcentaje` | `number` | No | Porcentaje del total (si `tipo_monto` es `"porcentaje"`) |

*`monto` es requerido a menos que se use `tipo_monto: "porcentaje"` con `porcentaje`.

## Ejemplo de Request

### Pago parcial con monto exacto

```bash
curl -X POST https://api.mesaia.cl/api/pagos/parcial/crear \
  -H "Content-Type: application/json" \
  -d '{
    "pedido_id": 789,
    "monto": 10000,
    "propina": 1000,
    "persona": "Juan Pérez"
  }'
```

### Pago parcial con porcentaje

```bash
curl -X POST https://api.mesaia.cl/api/pagos/parcial/crear \
  -H "Content-Type: application/json" \
  -d '{
    "pedido_id": 789,
    "tipo_monto": "porcentaje",
    "porcentaje": 50,
    "propina": 500,
    "persona": "María González"
  }'
```

## Respuestas

### 200 OK - Orden de Pago Parcial Creada

```json
{
  "url": "https://www.flow.cl/app/web/pago/externo/abc123",
  "flow_order_id": "12345678",
  "pedido_id": 789,
  "monto": 10000,
  "propina": 1000,
  "total": 11000
}
```

**Campos de respuesta:**
- `url` (string): URL de Flow para pagar
- `flow_order_id` (string): ID de la orden en Flow
- `pedido_id` (integer): ID del pedido
- `monto` (number): Monto a pagar (sin propina)
- `propina` (number): Propina
- `total` (number): Total a pagar (monto + propina)

### 400 Bad Request - Datos Inválidos

```json
{
  "error": "Se requiere pedido_id"
}
```

O si el monto es inválido:

```json
{
  "error": "El monto excede el pendiente del pedido"
}
```

O si el pedido ya está completamente pagado:

```json
{
  "error": "Este pedido ya está completamente pagado"
}
```

### 404 Not Found - Pedido No Encontrado

```json
{
  "error": "Pedido no encontrado"
}
```

### 500 Internal Server Error

```json
{
  "error": "Error al crear la orden de pago parcial en Flow",
  "detalle": "Mensaje de error de Flow"
}
```

## Códigos de Error

| Código | Descripción |
|--------|-------------|
| 200 | Orden de pago parcial creada exitosamente |
| 400 | Datos inválidos, monto inválido o pedido ya pagado |
| 404 | Pedido no encontrado |
| 500 | Error del servidor o error de Flow |

## Notas

- El monto se valida contra el pendiente del pedido
- Se puede pagar en múltiples cuotas
- Cada pago parcial se registra en la tabla `pagos_parciales`
- El pedido se marca como completamente pagado cuando el total pagado alcanza el total original
- La propina se suma al monto del pago
- El porcentaje se calcula sobre el total original del pedido

## Cálculo de Pendiente

El sistema calcula el pendiente como:

```
pendiente = total_original - total_pagado - propina_total_anterior
```

Donde:
- `total_original`: Total original del pedido
- `total_pagado`: Suma de todos los pagos parciales confirmados
- `propina_total_anterior`: Suma de propinas de pagos anteriores

## Ejemplo de Uso

### Dividir cuenta entre 2 personas

```javascript
// Persona 1 paga 50%
const pago1 = await fetch('https://api.mesaia.cl/api/pagos/parcial/crear', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({
    pedido_id: 789,
    tipo_monto: 'porcentaje',
    porcentaje: 50,
    persona: 'Juan Pérez'
  })
});

// Persona 2 paga el resto
const pago2 = await fetch('https://api.mesaia.cl/api/pagos/parcial/crear', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({
    pedido_id: 789,
    tipo_monto: 'porcentaje',
    porcentaje: 50,
    persona: 'María González'
  })
});
```

