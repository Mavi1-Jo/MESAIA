# Configuración de Supabase para MESA IA

## Paso 1: Crear proyecto en Supabase

1. Ve a [https://supabase.com](https://supabase.com) y crea una cuenta (si no tienes una)
2. Crea un nuevo proyecto
3. Anota tu **Project URL** y **anon/public key**

## Paso 2: Ejecutar el script SQL

1. En tu proyecto de Supabase, ve a **SQL Editor**
2. Abre el archivo `docs/sql/01_create_tables.sql`
3. Copia y pega todo el contenido en el editor SQL
4. Ejecuta el script (botón "Run" o F5)
5. Verifica que las tablas se hayan creado correctamente en **Table Editor**

## Paso 3: Configurar variables de entorno

1. En la raíz del proyecto, crea un archivo `.env.local` (si no existe)
2. Agrega las siguientes variables:

```env
NEXT_PUBLIC_SUPABASE_URL=tu_project_url_aqui
NEXT_PUBLIC_SUPABASE_ANON_KEY=tu_anon_key_aqui
```

**Dónde encontrar estos valores:**
- Ve a tu proyecto en Supabase
- Settings → API
- Copia "Project URL" → `NEXT_PUBLIC_SUPABASE_URL`
- Copia "anon public" key → `NEXT_PUBLIC_SUPABASE_ANON_KEY`

## Paso 4: Verificar la conexión

1. Reinicia el servidor de desarrollo: `npm run dev`
2. Abre la aplicación en el navegador
3. Intenta acceder a una mesa (ej: `/mesa/00000000-0000-0000-0000-000000000002`)
4. Deberías ver los productos del menú cargándose desde Supabase

## Estructura de tablas creadas

- `restaurants` - Restaurantes
- `tables` - Mesas con QR tokens
- `menu_categories` - Categorías del menú (opcional)
- `menu_items` - Productos del menú
- `orders` - Pedidos (cabecera)
- `order_items` - Items de cada pedido

## Datos de prueba

El script SQL incluye datos de prueba:
- 1 restaurante demo
- 1 mesa de prueba
- 3 productos de ejemplo

Puedes usar estos IDs para probar:
- Mesa ID: `00000000-0000-0000-0000-000000000002`
- O usar el `qr_token` de la mesa

## Habilitar Realtime (para KDS)

Para que la página de cocina funcione en tiempo real:

1. Ve a **Database** → **Replication** en Supabase
2. Habilita la replicación para la tabla `orders`
3. Esto permitirá que los cambios se reflejen automáticamente en la página de cocina

## Troubleshooting

### Error: "Faltan las variables de entorno"
- Verifica que el archivo `.env.local` existe en la raíz del proyecto
- Verifica que las variables tienen el prefijo `NEXT_PUBLIC_`
- Reinicia el servidor después de agregar las variables

### Error: "Mesa no encontrada"
- Verifica que ejecutaste el script SQL completo
- Verifica que la mesa existe en la tabla `tables`
- Verifica que el `mesaID` en la URL coincide con un `id` o `qr_token` en la base de datos

### Los pedidos no aparecen en cocina
- Verifica que habilitaste Realtime para la tabla `orders`
- Verifica que el estado del pedido es `sent_to_kitchen`, `in_preparation` o `paid`
- Revisa la consola del navegador para errores















