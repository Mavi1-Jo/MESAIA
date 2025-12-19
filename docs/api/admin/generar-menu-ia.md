# Generar Menú IA

Genera descripciones, tags y sugerencias de upsell usando IA para productos del menú.

## Endpoint

```
POST /api/admin/generar-menu-ia
```

## Autenticación

Requiere el header `x-api-key` con una clave de administración válida.

```http
x-api-key: tu-api-key-aqui
```

## Descripción

Este endpoint procesa productos del menú y genera contenido enriquecido usando IA:
- **Descripciones IA**: Descripciones mejoradas y atractivas para los productos
- **Tags IA**: Etiquetas relevantes para búsqueda y categorización
- **Upsell IA**: Sugerencias de productos complementarios

Puede procesar todos los productos activos o solo aquellos que aún no tienen descripción IA.

## Parámetros

### Body (JSON)

| Campo | Tipo | Requerido | Descripción |
|-------|------|-----------|-------------|
| `modo` | `string` | Sí | Modo de procesamiento: `"todos"` o `"solo_vacios"` |

**Valores de `modo`:**
- `"todos"`: Procesa todos los productos activos del restaurante
- `"solo_vacios"`: Solo procesa productos donde `descripcion_ia` es `null` o vacía

## Ejemplo de Request

```bash
curl -X POST https://api.mesaia.cl/api/admin/generar-menu-ia \
  -H "Content-Type: application/json" \
  -H "x-api-key: tu-api-key-aqui" \
  -d '{
    "modo": "solo_vacios"
  }'
```

```json
{
  "modo": "solo_vacios"
}
```

## Respuestas

### 200 OK - Procesamiento Completado

```json
{
  "procesados": 15,
  "actualizados": [
    {
      "id": "prod_123",
      "nombre": "Hamburguesa Clásica"
    },
    {
      "id": "prod_456",
      "nombre": "Pizza Margarita"
    }
  ],
  "errores": [
    {
      "producto_id": "prod_789",
      "nombre": "Pasta Carbonara",
      "motivo": "Error al generar contenido IA"
    }
  ],
  "mensaje": "Procesados 15 productos. 14 actualizados correctamente, 1 con errores."
}
```

**Campos de respuesta:**
- `procesados` (integer): Cantidad total de productos procesados
- `actualizados` (array): Lista de productos actualizados exitosamente
  - `id` (string): ID del producto
  - `nombre` (string): Nombre del producto
- `errores` (array): Lista de productos con errores
  - `producto_id` (string): ID del producto
  - `nombre` (string): Nombre del producto
  - `motivo` (string): Razón del error
- `mensaje` (string): Mensaje descriptivo del resultado

### 400 Bad Request - Solicitud Inválida

```json
{
  "error": "Bad Request",
  "message": "El campo \"modo\" es requerido y debe ser \"todos\" o \"solo_vacios\""
}
```

**Causas comunes:**
- Campo `modo` faltante
- Valor de `modo` inválido
- Body no es JSON válido

### 500 Internal Server Error

```json
{
  "error": "Internal Server Error",
  "message": "Error al obtener los productos de la base de datos",
  "details": "Error detallado (solo en desarrollo)"
}
```

## Códigos de Error

| Código | Descripción |
|--------|-------------|
| 200 | Procesamiento completado exitosamente |
| 400 | Solicitud inválida (modo faltante o inválido, JSON inválido) |
| 500 | Error del servidor (error de base de datos, error de IA) |

## Notas

- El procesamiento puede tardar varios minutos si hay muchos productos
- Los productos se procesan secuencialmente para evitar sobrecarga
- Si un producto falla, el proceso continúa con los demás
- Los errores se registran pero no detienen el procesamiento completo
- El campo `ultima_actualizacion_ia` se actualiza automáticamente con la fecha/hora actual

## Rate Limit

No hay rate limit específico, pero se recomienda no ejecutar este endpoint más de una vez cada 5 minutos para evitar sobrecarga.

## Ejemplo de Uso

### Procesar solo productos sin descripción IA

```javascript
const response = await fetch('https://api.mesaia.cl/api/admin/generar-menu-ia', {
  method: 'POST',
  headers: {
    'Content-Type': 'application/json',
    'x-api-key': 'tu-api-key'
  },
  body: JSON.stringify({
    modo: 'solo_vacios'
  })
});

const result = await response.json();
console.log(`Procesados: ${result.procesados}`);
console.log(`Actualizados: ${result.actualizados.length}`);
console.log(`Errores: ${result.errores.length}`);
```

### Procesar todos los productos

```javascript
const response = await fetch('https://api.mesaia.cl/api/admin/generar-menu-ia', {
  method: 'POST',
  headers: {
    'Content-Type': 'application/json',
    'x-api-key': 'tu-api-key'
  },
  body: JSON.stringify({
    modo: 'todos'
  })
});
```

