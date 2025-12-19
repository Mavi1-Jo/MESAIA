# Obtener Menú

Obtiene el menú completo de un restaurante con categorías e items disponibles.

## Endpoint

```
GET /api/public/menu
```

## Autenticación

No requiere autenticación. Es un endpoint público.

## Descripción

Este endpoint retorna el menú completo de un restaurante, organizado por categorías. Solo muestra:

- Productos disponibles (`is_available = true`)
- Productos con stock suficiente (si tienen control de stock)
- Categorías activas ordenadas por posición

## Parámetros de Consulta

| Parámetro | Tipo | Requerido | Descripción |
|-----------|------|-----------|-------------|
| `restaurant_id` | `string` | Sí | ID del restaurante |
| `table_id` | `string` | No | ID de la mesa para contexto adicional |

## Ejemplo de Request

```bash
curl -X GET "https://api.mesaia.cl/api/public/menu?restaurant_id=rest_123&table_id=mesa_456"
```

```javascript
const response = await fetch(
  'https://api.mesaia.cl/api/public/menu?restaurant_id=rest_123&table_id=mesa_456'
);
```

## Respuestas

### 200 OK - Menú Completo

```json
{
  "restaurant": {
    "id": "rest_123",
    "name": "Restaurante Demo",
    "slug": "restaurante-demo"
  },
  "categories": [
    {
      "id": "cat_001",
      "name": "Entradas",
      "description": "Deliciosas entradas para comenzar",
      "position": 1,
      "items": [
        {
          "id": "prod_001",
          "name": "Nachos con Queso",
          "description": "Nachos crujientes con queso derretido",
          "price_clp": 4500,
          "stock": 20
        },
        {
          "id": "prod_002",
          "name": "Palitos de Ajo",
          "description": "Palitos de pan con ajo y mantequilla",
          "price_clp": 3500,
          "stock": null
        }
      ]
    },
    {
      "id": "cat_002",
      "name": "Platos Principales",
      "description": "Nuestros platos principales",
      "position": 2,
      "items": [
        {
          "id": "prod_003",
          "name": "Hamburguesa Clásica",
          "description": "Hamburguesa con carne, lechuga, tomate y queso",
          "price_clp": 8500,
          "stock": 15
        }
      ]
    }
  ],
  "total_items": 3,
  "table_id": "mesa_456"
}
```

**Campos de respuesta:**
- `restaurant` (object): Información del restaurante
  - `id` (string): ID del restaurante
  - `name` (string): Nombre del restaurante
  - `slug` (string): Slug del restaurante
- `categories` (array): Lista de categorías con sus items
  - `id` (string): ID de la categoría
  - `name` (string): Nombre de la categoría
  - `description` (string): Descripción de la categoría
  - `position` (integer): Posición de ordenamiento
  - `items` (array): Items del menú en esta categoría
    - `id` (string): ID del producto
    - `name` (string): Nombre del producto
    - `description` (string): Descripción del producto
    - `price_clp` (number): Precio en pesos chilenos
    - `stock` (integer|null): Stock disponible (null si no tiene control de stock)
- `total_items` (integer): Total de items disponibles en el menú
- `table_id` (string|null): ID de la mesa si se proporcionó

### 400 Bad Request - Parámetros Inválidos

```json
{
  "error": "Parámetro restaurant_id es requerido"
}
```

### 404 Not Found - Restaurante No Encontrado

```json
{
  "error": "Restaurante no encontrado o inactivo"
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
| 200 | Menú obtenido exitosamente |
| 400 | Parámetro `restaurant_id` faltante |
| 404 | Restaurante no encontrado o inactivo |
| 500 | Error del servidor (error de base de datos, configuración) |

## Notas

- Solo muestra productos disponibles (`is_available = true`)
- Filtra productos con `stock_status = 'soldout'` (si aplica)
- Solo muestra categorías que tienen al menos un item disponible
- Respeta políticas RLS de Supabase
- Usa solo anon key (no service role) para seguridad
- La respuesta incluye headers de cache (`Cache-Control: public, s-maxage=60`)
- El campo `stock` puede ser `null` si el producto no tiene control de stock

## Rate Limit

No hay rate limit específico, pero se recomienda no hacer más de 100 requests por minuto.

## Ejemplo de Uso

### Obtener menú completo

```javascript
async function obtenerMenu(restaurantId, tableId = null) {
  const params = new URLSearchParams({
    restaurant_id: restaurantId
  });
  
  if (tableId) {
    params.append('table_id', tableId);
  }

  const response = await fetch(
    `https://api.mesaia.cl/api/public/menu?${params.toString()}`
  );

  if (!response.ok) {
    throw new Error(`Error: ${response.status}`);
  }

  const menu = await response.json();
  return menu;
}

// Uso
const menu = await obtenerMenu('rest_123', 'mesa_456');
console.log(`Total de items: ${menu.total_items}`);
menu.categories.forEach(category => {
  console.log(`${category.name}: ${category.items.length} items`);
});
```

### Filtrar productos con stock bajo

```javascript
const menu = await obtenerMenu('rest_123');

menu.categories.forEach(category => {
  category.items.forEach(item => {
    if (item.stock !== null && item.stock < 5) {
      console.warn(`⚠️ Stock bajo: ${item.name} (${item.stock} unidades)`);
    }
  });
});
```

## Cache

La respuesta incluye headers de cache para optimizar el rendimiento:

```
Cache-Control: public, s-maxage=60, stale-while-revalidate=120
```

Esto significa:
- La respuesta puede ser cacheada por 60 segundos
- Puede servir contenido "stale" hasta 120 segundos mientras se actualiza en segundo plano

