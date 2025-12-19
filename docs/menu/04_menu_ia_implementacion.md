# Módulo de IA del Menú - Implementación

## Resumen

Este módulo permite generar automáticamente contenido atractivo para los productos del menú usando inteligencia artificial (OpenAI). Genera:

- **descripcion_ia**: Descripciones atractivas de 60-80 palabras
- **tags_ia**: Palabras clave separadas por comas (3-8 tags)
- **upsell_ia**: Textos cortos de sugerencia/venta (1-2 frases)

## Arquitectura

### Componentes

1. **`/lib/iaMenu.js`**: Cliente de IA que se comunica con OpenAI
   - Función `generarTextoMenuIA(producto)`: Genera el contenido para un producto
   - Solo funciona en el backend (requiere `OPENAI_API_KEY`)

2. **`/app/api/admin/generar-menu-ia/route.js`**: Endpoint administrativo
   - Método POST
   - Modos: `"todos"` o `"solo_vacios"`
   - Procesa productos y actualiza campos IA en la base de datos

3. **`/app/admin/menu-ia/page.jsx`**: Página administrativa
   - Interfaz para disparar la generación
   - Muestra resultados y errores

4. **Integración en `/app/mesa/[mesaID]/page.jsx`**: Vista de cliente
   - Muestra `descripcion_ia` si existe (sino usa `description`)
   - Muestra `upsell_ia` si existe

## Uso

### Generar contenido IA

1. Acceder a `/admin/menu-ia`
2. Elegir modo:
   - **"Generar/actualizar IA para todos los productos"**: Procesa todos los productos activos
   - **"Generar solo para productos sin descripcion_ia"**: Solo productos sin contenido IA previo
3. Esperar el resultado (puede tardar según la cantidad de productos)

### Modos de operación

#### Modo "todos"
- Procesa **todos** los productos con `is_available = true`
- **Sobrescribe** cualquier contenido IA existente
- Útil para:
  - Regenerar todo el contenido con un prompt mejorado
  - Actualizar masivamente después de cambios en el modelo de IA

#### Modo "solo_vacios"
- Procesa solo productos donde `descripcion_ia IS NULL` o `descripcion_ia = ''`
- **No sobrescribe** contenido existente
- Útil para:
  - Generar contenido inicial para productos nuevos
  - Completar productos que aún no tienen descripción IA

## Campos en la base de datos

La tabla `productos` incluye:

- `descripcion_ia` (text): Descripción generada por IA
- `tags_ia` (text): Tags separados por comas
- `upsell_ia` (text): Texto de upsell
- `ultima_actualizacion_ia` (timestamp): Fecha de última generación

## Recomendaciones

### Cuándo usar cada modo

- **"solo_vacios"**: Usar regularmente cuando se agregan productos nuevos
- **"todos"**: Usar ocasionalmente para regenerar todo (ej: después de mejorar el prompt)

### No sobreescribir manualmente

- Los campos IA están diseñados para ser generados automáticamente
- Si necesitas texto fijo, usa los campos normales (`description`, etc.)
- Solo edita manualmente `descripcion_ia` si quieres mantener un texto específico que la IA no debe cambiar

### Uso futuro de tags_ia

Los `tags_ia` pueden usarse para:
- **Filtros**: Permitir filtrar por características (vegetariano, sin gluten, etc.)
- **Búsquedas**: Mejorar búsqueda semántica
- **Recomendaciones**: IA puede sugerir productos similares basándose en tags
- **Análisis**: Entender qué características son más populares

## Configuración

### Variables de entorno

- `OPENAI_API_KEY`: Clave de API de OpenAI (solo en backend, en `.env.local`)

### Modelo usado

- Modelo: `gpt-4o-mini` (económico y rápido)
- Temperature: `0.7` (balance creatividad/consistencia)
- Max tokens: `300`

## Manejo de errores

- Si falla la generación para un producto, se registra el error pero se continúa con los demás
- El endpoint retorna lista de productos actualizados y lista de errores
- Los errores comunes:
  - Falta `OPENAI_API_KEY`
  - Límite de rate de OpenAI alcanzado
  - Error de conexión con OpenAI
  - Error al actualizar en base de datos

## Integración en vista de cliente

En `/mesa/[mesaID]`:

1. Se cargan `descripcion_ia` y `upsell_ia` junto con los demás campos
2. Si existe `descripcion_ia`, se muestra en lugar de `description`
3. Si existe `upsell_ia`, se muestra debajo de la descripción en color verde e itálica
4. Si no hay contenido IA, se usa el contenido normal (comportamiento retrocompatible)

## Costos

- Cada producto procesado = 1 llamada a OpenAI
- Costo aproximado: ~$0.0001-0.0003 por producto (según modelo)
- Para 100 productos: ~$0.01-0.03 USD

## Mejoras futuras

- Cachear resultados para productos similares
- Permitir regenerar solo campos específicos (ej: solo tags)
- Batch processing más eficiente
- Preview antes de guardar
- Historial de versiones de contenido IA


