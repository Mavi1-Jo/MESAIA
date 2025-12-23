# 🔧 Instrucciones para Reconstruir la Base de Datos

**Archivo SQL:** `supabase/rebuild_full_schema.sql`  
**Última actualización:** 2025-01-XX

---

## 📋 PREREQUISITOS

1. Acceso a Supabase Dashboard
2. Permisos de administrador en el proyecto
3. Base de datos limpia (o con backup previo)

---

## 🚀 PASOS PARA EJECUTAR

### 1. Acceder al SQL Editor

1. Ve a tu proyecto en [Supabase Dashboard](https://app.supabase.com)
2. Navega a **SQL Editor** (menú lateral izquierdo)
3. Haz clic en **New Query**

### 2. Ejecutar el Script

1. Abre el archivo `supabase/rebuild_full_schema.sql`
2. Copia TODO el contenido
3. Pégalo en el SQL Editor de Supabase
4. Haz clic en **Run** (o presiona `Ctrl+Enter` / `Cmd+Enter`)

### 3. Verificar Ejecución

El script debería ejecutarse sin errores. Si aparece algún error:

- **Error de extensión:** Las extensiones `uuid-ossp` y `pgcrypto` deberían estar habilitadas por defecto en Supabase
- **Error de política duplicada:** El script usa `DROP POLICY IF EXISTS`, debería manejar esto automáticamente
- **Error de FK:** Verifica que las tablas se creen en el orden correcto (el script ya está ordenado)

---

## ✅ VERIFICACIÓN

### Verificar Tablas Creadas

Ejecuta en SQL Editor:

```sql
SELECT table_name 
FROM information_schema.tables 
WHERE table_schema = 'public' 
ORDER BY table_name;
```

**Tablas esperadas (al menos):**
- `restaurants`
- `restaurant_users`
- `mesas`
- `tables`
- `menu_categories`
- `menu_items`
- `productos`
- `pedidos`
- `pedido_items`
- `orders`
- `order_items`
- `pagos`
- `pagos_parciales`
- `chat_sessions`
- `chat_messages`
- `mesero_state`
- `assignments_config`
- `table_assignments_log`
- `reservations`
- `audit_logs`
- `system_alerts`
- `intent_events`
- `users_mfa`
- `conciliacion_diaria`

### Verificar Funciones

```sql
SELECT routine_name 
FROM information_schema.routines 
WHERE routine_schema = 'public' 
AND routine_type = 'FUNCTION';
```

**Funciones esperadas:**
- `update_stock_status()`
- `decrement_stock(UUID, INT)`

### Verificar Triggers

```sql
SELECT trigger_name, event_object_table 
FROM information_schema.triggers 
WHERE trigger_schema = 'public';
```

**Triggers esperados:**
- `trigger_update_stock_status` en `menu_items`

### Verificar RLS

```sql
SELECT tablename, rowsecurity 
FROM pg_tables 
WHERE schemaname = 'public' 
AND rowsecurity = true;
```

**Tablas con RLS habilitado:**
- `audit_logs`
- `system_alerts`
- `users_mfa`

---

## 👤 CREAR EL PRIMER OWNER

### Opción 1: Desde Supabase Auth + SQL

1. **Crear usuario en Auth:**
   - Ve a **Authentication** → **Users**
   - Haz clic en **Add User**
   - Ingresa email y contraseña
   - Guarda el email

2. **Crear restaurante:**
   ```sql
   INSERT INTO public.restaurants (name, slug, is_active)
   VALUES ('Mi Restaurante', 'mi-restaurante', true)
   RETURNING id;
   ```
   Copia el `id` retornado.

3. **Crear relación en restaurant_users:**
   ```sql
   INSERT INTO public.restaurant_users (restaurant_id, user_email, role)
   VALUES (
     'ID_DEL_RESTAURANTE_AQUI',  -- El UUID del paso anterior
     'tu-email@ejemplo.com',      -- El email del usuario creado
     'owner'
   );
   ```

### Opción 2: Usar el Seed Script

```bash
npm run seed:security
```

Este script crea automáticamente:
- Restaurante de prueba
- Usuarios (owner, manager, staff)
- Relaciones en `restaurant_users`
- Datos mínimos para tests

**Variables de entorno requeridas:**
```env
NEXT_PUBLIC_SUPABASE_URL=https://tu-proyecto.supabase.co
SUPABASE_SERVICE_ROLE_KEY=tu-service-role-key
```

---

## 🔍 QUERIES DE VERIFICACIÓN SIMPLES

### Verificar Restaurantes

```sql
SELECT id, name, slug, is_active 
FROM public.restaurants 
LIMIT 5;
```

### Verificar Restaurant Users

```sql
SELECT ru.id, ru.user_email, ru.role, r.name as restaurant_name
FROM public.restaurant_users ru
JOIN public.restaurants r ON r.id = ru.restaurant_id
LIMIT 5;
```

### Verificar Mesas

```sql
SELECT id, name, restaurant_id, is_active 
FROM public.mesas 
LIMIT 5;
```

### Verificar Productos

```sql
SELECT id, name, price_clp, is_available, stock_quantity
FROM public.productos 
LIMIT 5;
```

### Verificar Pedidos

```sql
SELECT id, restaurant_id, mesa_id, status, total_clp
FROM public.pedidos 
LIMIT 5;
```

---

## ⚠️ NOTAS IMPORTANTES

### Conflicto de Tipos (UUID vs INTEGER)

El esquema tiene un **conflicto conocido**:
- `restaurants.id` es **UUID**
- `restaurant_users.restaurant_id` es **UUID** ✅
- `mesas.restaurant_id` es **TEXT** (para compatibilidad con UUID strings)
- `productos.restaurant_id` es **TEXT** (para compatibilidad con UUID strings)
- `pedidos.restaurant_id` es **TEXT** (para compatibilidad con UUID strings)

**Razón:** El código usa `restaurant_id` como string en muchos lugares, por lo que usamos TEXT para compatibilidad. Las validaciones de FK se hacen a nivel de aplicación.

### Tablas Duplicadas

Existen tablas con funcionalidad similar:
- `mesas` (SERIAL) y `tables` (UUID) - ambas existen y se usan en diferentes endpoints
- `productos` (SERIAL) y `menu_items` (UUID) - ambas existen
- `pedidos` (SERIAL) y `orders` (UUID) - ambas existen

**Esto es intencional** - el código usa ambas según el contexto.

---

## 🐛 TROUBLESHOOTING

### Error: "relation already exists"

El script usa `IF NOT EXISTS`, pero si hay conflictos:
1. Elimina las tablas manualmente
2. O ejecuta el script completo (debería ser idempotente)

### Error: "permission denied"

Asegúrate de tener permisos de administrador en Supabase.

### Error: "extension does not exist"

Las extensiones `uuid-ossp` y `pgcrypto` deberían estar habilitadas por defecto. Si no:
1. Ve a **Database** → **Extensions**
2. Habilita `uuid-ossp` y `pgcrypto`

### Error: "foreign key constraint"

Verifica que las tablas se creen en orden. El script ya está ordenado correctamente.

---

## 📊 ESTADÍSTICAS DEL ESQUEMA

- **Tablas:** ~24 tablas
- **Funciones:** 2 funciones
- **Triggers:** 1 trigger
- **Policies RLS:** 6 policies
- **Índices:** ~50+ índices

---

## ✅ CHECKLIST POST-EJECUCIÓN

- [ ] Script ejecutado sin errores
- [ ] Todas las tablas creadas (verificar con query)
- [ ] Funciones creadas (verificar con query)
- [ ] Triggers creados (verificar con query)
- [ ] RLS habilitado en tablas correctas (verificar con query)
- [ ] Primer restaurante creado
- [ ] Primer owner creado en `restaurant_users`
- [ ] Queries de verificación funcionan

---

**Estado:** ✅ Script listo para ejecutar


