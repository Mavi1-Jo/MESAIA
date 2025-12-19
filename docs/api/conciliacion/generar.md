# Generar y Obtener Conciliación

Genera u obtiene la conciliación diaria de un restaurante.

## Endpoints

### Generar Conciliación
```
POST /api/conciliacion/generar
```

### Obtener Conciliación
```
GET /api/conciliacion/generar
```

## Autenticación

No requiere autenticación específica.

## Descripción

Estos endpoints permiten generar y obtener la conciliación diaria de un restaurante, que incluye:

- Resumen de ventas del día
- Total de pedidos
- Pagos recibidos
- Diferencias y ajustes

## Parámetros

### POST - Generar Conciliación

#### Body (JSON)

| Campo | Tipo | Requerido | Descripción |
|-------|------|-----------|-------------|
| `restaurant_id` | `string` | Sí | ID del restaurante |
| `fecha` | `string` | No | Fecha en formato YYYY-MM-DD (usa hoy si no se proporciona) |

### GET - Obtener Conciliación

#### Query Parameters

| Parámetro | Tipo | Requerido | Descripción |
|-----------|------|-----------|-------------|
| `restaurant_id` | `string` | Sí | ID del restaurante |
| `fecha` | `string` | No | Fecha en formato YYYY-MM-DD (obtiene la más reciente si no se proporciona) |

## Ejemplo de Request

### Generar conciliación

```bash
curl -X POST https://api.mesaia.cl/api/conciliacion/generar \
  -H "Content-Type: application/json" \
  -d '{
    "restaurant_id": "rest_123",
    "fecha": "2024-01-15"
  }'
```

### Obtener conciliación

```bash
curl -X GET "https://api.mesaia.cl/api/conciliacion/generar?restaurant_id=rest_123&fecha=2024-01-15"
```

## Respuestas

### 200 OK - Conciliación Generada/Obtenida

```json
{
  "ok": true,
  "conciliacion": {
    "id": "conc_001",
    "restaurant_id": "rest_123",
    "fecha": "2024-01-15",
    "total_ventas": 250000,
    "total_pedidos": 45,
    "total_pagos": 248000,
    "diferencia": 2000,
    "created_at": "2024-01-15T23:59:59.000Z"
  }
}
```

### 400 Bad Request - Datos Inválidos

```json
{
  "error": "Se requiere restaurant_id"
}
```

### 500 Internal Server Error

```json
{
  "error": "Error generando conciliación"
}
```

## Códigos de Error

| Código | Descripción |
|--------|-------------|
| 200 | Conciliación generada/obtenida exitosamente |
| 400 | `restaurant_id` faltante |
| 500 | Error del servidor |

## Notas

- La conciliación se genera para un día específico
- Si no se proporciona fecha, usa la fecha actual
- Al obtener, si no se proporciona fecha, retorna la más reciente
- La conciliación incluye resumen de ventas, pedidos y pagos del día

