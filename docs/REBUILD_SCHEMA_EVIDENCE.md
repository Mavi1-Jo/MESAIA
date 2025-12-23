# 📊 EVIDENCIA - Reconstrucción del Esquema Completo

**Fecha:** 2025-01-XX  
**Archivo generado:** `supabase/rebuild_full_schema.sql`  
**Total de líneas:** 659 líneas

---

## 📋 INVENTARIO DE FUENTES ENCONTRADAS

### Archivos SQL en `/docs/sql/`

1. ✅ `docs/sql/01_create_tables.sql` - Vacío
2. ✅ `docs/sql/01_create_tables_serial.sql` - Tablas base con SERIAL
3. ✅ `docs/sql/fase3_step3_stock.sql` - Stock y funciones
4. ✅ `docs/sql/fase3_step5b_pagos_parciales.sql` - Columnas de pagos parciales
5. ✅ `docs/sql/fase3_step5b_pagos_parciales_tabla_aux.sql` - Tabla pagos_parciales
6. ✅ `docs/sql/fase3_step15_users_mfa.sql` - Tabla users_mfa
7. ✅ `docs/sql/audit_logs.sql` - Tabla audit_logs
8. ✅ `docs/sql/system_alerts.sql` - Tabla system_alerts
9. ✅ `docs/sql/intent_events_schema.sql` - Tabla intent_events

### Referencias en Documentación

- `docs/base_datos/06_base_de_datos.txt` - Esquema base con UUID
- `docs/lanzamiento/22_lanzamiento_y_operacion.txt` - restaurant_users, plans, tables
- `docs/pedidos_kds/10_pedidos_y_kds.txt` - orders, order_items
- `docs/pagos/pagos_mixtos.md` - pagos, conciliacion_diaria
- `docs/ESQUEMA_RESTAURANT_USERS_CONFIRMADO.md` - restaurant_users confirmado

### Evidencia del Código

- `app/api/**/*.ts` y `app/api/**/*.js` - Uso real de tablas
- `lib/validateRestaurantAccess.ts` - Confirma esquema restaurant_users
- `app/api/assign-table/route.ts` - Confirma mesero_state, assignments_config, table_assignments_log

---

## 📊 ESTADÍSTICAS DEL ESQUEMA RECONSTRUIDO

### Tablas: 25 tablas

1. `plans` - Planes de suscripción
2. `restaurants` - Restaurantes
3. `restaurant_users` - Relación usuario-restaurante
4. `mesas` - Mesas (SERIAL)
5. `tables` - Mesas (UUID)
6. `menu_categories` - Categorías de menú
7. `menu_items` - Items de menú (UUID)
8. `productos` - Productos (SERIAL)
9. `pedidos` - Pedidos (SERIAL)
10. `pedido_items` - Items de pedido (SERIAL)
11. `orders` - Órdenes (UUID)
12. `order_items` - Items de orden (UUID)
13. `pagos` - Pagos
14. `pagos_parciales` - Pagos parciales
15. `chat_sessions` - Sesiones de chat
16. `chat_messages` - Mensajes de chat
17. `mesero_state` - Estado de meseros
18. `assignments_config` - Configuración de asignaciones
19. `table_assignments_log` - Log de asignaciones de mesas
20. `reservations` - Reservas
21. `audit_logs` - Logs de auditoría
22. `system_alerts` - Alertas del sistema
23. `intent_events` - Eventos de intenciones
24. `users_mfa` - Autenticación de dos factores
25. `conciliacion_diaria` - Conciliación diaria

### Funciones: 2 funciones

1. `update_stock_status()` - Actualiza stock_status automáticamente
2. `decrement_stock(UUID, INT)` - Decrementa stock de forma segura

### Triggers: 1 trigger

1. `trigger_update_stock_status` - En `menu_items` (BEFORE INSERT OR UPDATE)

### Policies RLS: 6 policies

1. `Users can view their restaurant audit logs` - audit_logs
2. `Service can insert audit logs` - audit_logs
3. `Service can insert system alerts` - system_alerts
4. `Admins can view all alerts` - system_alerts
5. `Users can view their restaurant alerts` - system_alerts
6. `Admins can update alerts` - system_alerts
7. `Users can view own MFA` - users_mfa
8. `Users can update own MFA` - users_mfa
9. `Users can insert own MFA` - users_mfa

**Total:** 9 policies

### Índices: ~70+ índices

Incluye índices para:
- Claves foráneas
- Búsquedas por restaurante
- Búsquedas por estado
- Búsquedas por fecha
- Índices compuestos para consultas comunes
- Índices parciales (WHERE clauses)

---

## 🔍 CONFLICTOS DETECTADOS Y RESUELTOS

### Conflicto 1: Tipo de ID en restaurants

**Problema:**
- Documentación muestra UUID para `restaurants.id`
- Código usa INTEGER en algunas referencias
- `restaurant_users` usa UUID

**Solución:**
- `restaurants.id` = **UUID** (prioridad a restaurant_users)
- `mesas.restaurant_id` = **TEXT** (compatibilidad con UUID strings)
- `productos.restaurant_id` = **TEXT** (compatibilidad con UUID strings)
- `pedidos.restaurant_id` = **TEXT** (compatibilidad con UUID strings)

**Razón:** El código trata `restaurant_id` como string en muchos lugares.

### Conflicto 2: Tablas duplicadas

**Problema:**
- `mesas` (SERIAL) y `tables` (UUID) - ambas existen
- `productos` (SERIAL) y `menu_items` (UUID) - ambas existen
- `pedidos` (SERIAL) y `orders` (UUID) - ambas existen

**Solución:**
- **Mantener ambas** - El código usa ambas según el contexto
- Documentado en instrucciones

---

## ✅ VALIDACIÓN DE DEPENDENCIAS

### Orden de Creación Verificado

1. ✅ Extensiones primero
2. ✅ `plans` (sin dependencias)
3. ✅ `restaurants` (depende de plans)
4. ✅ `restaurant_users` (depende de restaurants)
5. ✅ `mesas`, `tables` (dependen de restaurants)
6. ✅ `menu_categories`, `menu_items`, `productos` (dependen de restaurants)
7. ✅ `pedidos` (depende de restaurants, mesas)
8. ✅ `pedido_items` (depende de pedidos, productos)
9. ✅ `orders`, `order_items` (dependen de restaurants, tables, menu_items)
10. ✅ Resto de tablas (dependencias verificadas)

### Foreign Keys Verificadas

- ✅ Todas las FK apuntan a tablas existentes
- ✅ Orden de creación respeta dependencias
- ✅ ON DELETE CASCADE/SET NULL configurado correctamente

---

## 📁 UBICACIÓN DEL ARCHIVO FINAL

**Archivo:** `supabase/rebuild_full_schema.sql`

**Ruta completa:** `C:\mesaia\supabase\rebuild_full_schema.sql`

**Tamaño:** ~659 líneas

---

## 📝 NOTAS IMPORTANTES

### Limitaciones Conocidas

1. **FK implícitas:** Algunas tablas usan TEXT para `restaurant_id` en lugar de FK explícitas
   - Razón: Compatibilidad con UUID strings en el código
   - Validación: Se hace a nivel de aplicación

2. **Tablas duplicadas:** Existen tablas con funcionalidad similar
   - `mesas` y `tables`
   - `productos` y `menu_items`
   - `pedidos` y `orders`
   - Esto es intencional según el código

3. **Seeds mínimos:** El script NO incluye datos de prueba
   - Usar `npm run seed:security` para datos de prueba
   - O crear manualmente según `docs/REBUILD_DB_INSTRUCTIONS.md`

### Extensiones Requeridas

- `uuid-ossp` - Para gen_random_uuid()
- `pgcrypto` - Para funciones criptográficas

Ambas deberían estar habilitadas por defecto en Supabase.

---

## ✅ CHECKLIST DE COMPLETITUD

- [x] Extensiones incluidas
- [x] Todas las tablas del código incluidas
- [x] Índices incluidos
- [x] Funciones incluidas
- [x] Triggers incluidos
- [x] RLS habilitado donde corresponde
- [x] Policies incluidas
- [x] Comentarios incluidos
- [x] SQL idempotente (IF NOT EXISTS, DROP IF EXISTS)
- [x] Orden de creación verificado
- [x] Dependencias verificadas
- [x] Documentación de instrucciones creada

---

## 🎯 CONCLUSIÓN

**Estado:** ✅ **ESQUEMA COMPLETO RECONSTRUIDO**

- ✅ 25 tablas
- ✅ 2 funciones
- ✅ 1 trigger
- ✅ 9 policies RLS
- ✅ ~70+ índices
- ✅ SQL idempotente
- ✅ Documentación completa

**Listo para ejecutar en Supabase SQL Editor.**

---

**Fin del documento**


