# 🌱 Seed de Datos de Seguridad para Tests E2E

**Objetivo:** Crear usuarios y restaurante de prueba para tests E2E de seguridad

---

## 📋 REQUISITOS

1. Variables de entorno configuradas en `.env.local`:
   ```env
   NEXT_PUBLIC_SUPABASE_URL=https://tu-proyecto.supabase.co
   SUPABASE_SERVICE_ROLE_KEY=tu-service-role-key
   ```

2. Opcional: Variables para personalizar datos de prueba:
   ```env
   TEST_RESTAURANT_ID=00000000-0000-0000-0000-000000000001
   TEST_OWNER_EMAIL=test-owner@mesaia.test
   TEST_OWNER_PASSWORD=TestPassword123!
   TEST_MANAGER_EMAIL=test-manager@mesaia.test
   TEST_MANAGER_PASSWORD=TestPassword123!
   TEST_STAFF_EMAIL=test-staff@mesaia.test
   TEST_STAFF_PASSWORD=TestPassword123!
   ```

---

## 🚀 EJECUTAR SEED

### Opción 1: Con tsx (recomendado)
```bash
npx tsx supabase/seed-security.ts
```

### Opción 2: Con ts-node
```bash
npx ts-node supabase/seed-security.ts
```

### Opción 3: Agregar script npm
```json
"seed:security": "tsx supabase/seed-security.ts"
```

Luego ejecutar:
```bash
npm run seed:security
```

---

## ✅ QUÉ CREA EL SEED

1. **Restaurante de prueba:**
   - ID: `00000000-0000-0000-0000-000000000001` (o `TEST_RESTAURANT_ID`)
   - Nombre: "Restaurante de Prueba - Security Tests"
   - Slug: `test-security`

2. **Usuarios en Auth:**
   - `test-owner@mesaia.test` (rol: owner)
   - `test-manager@mesaia.test` (rol: manager)
   - `test-staff@mesaia.test` (rol: staff)

3. **Relaciones en `restaurant_users`:**
   - Owner → restaurante (rol: owner)
   - Manager → restaurante (rol: manager)
   - Staff → restaurante (rol: staff)

4. **Datos mínimos:**
   - `assignments_config` para el restaurante
   - `mesero_state` con un mesero de prueba

---

## 📊 OUTPUT ESPERADO

```
🌱 Iniciando seed de datos de seguridad...

1. Creando restaurante de prueba...
✅ Restaurante creado: 00000000-0000-0000-0000-000000000001

2. Creando usuarios en Auth...
✅ Usuario owner creado: test-owner@mesaia.test (uuid-owner)
✅ Usuario manager creado: test-manager@mesaia.test (uuid-manager)
✅ Usuario staff creado: test-staff@mesaia.test (uuid-staff)

3. Creando relaciones en restaurant_users...
✅ Relación creada: test-owner@mesaia.test → owner
✅ Relación creada: test-manager@mesaia.test → manager
✅ Relación creada: test-staff@mesaia.test → staff

4. Creando datos mínimos (mesero_state, assignments_config)...
✅ Config creada
✅ Mesero de prueba creado

✅ Seed completado exitosamente!

📋 Resumen:
   Restaurante ID: 00000000-0000-0000-0000-000000000001
   Owner: test-owner@mesaia.test
   Manager: test-manager@mesaia.test
   Staff: test-staff@mesaia.test

💡 Agrega estas variables a .env.test o .env.local:
   TEST_RESTAURANT_ID=00000000-0000-0000-0000-000000000001
   TEST_OWNER_EMAIL=test-owner@mesaia.test
   TEST_OWNER_PASSWORD=TestPassword123!
   TEST_MANAGER_EMAIL=test-manager@mesaia.test
   TEST_MANAGER_PASSWORD=TestPassword123!
   TEST_STAFF_EMAIL=test-staff@mesaia.test
   TEST_STAFF_PASSWORD=TestPassword123!
```

---

## 🔄 RE-EJECUTAR SEED

El script es **idempotente** (puede ejecutarse múltiples veces):
- Usa `upsert` para restaurantes y relaciones
- Verifica si usuarios ya existen antes de crearlos
- No duplica datos

**Seguro ejecutar múltiples veces:** ✅

---

## 🧹 LIMPIAR DATOS (Opcional)

Si necesitas limpiar los datos de prueba:

```sql
-- En Supabase SQL Editor
DELETE FROM restaurant_users WHERE restaurant_id = '00000000-0000-0000-0000-000000000001';
DELETE FROM assignments_config WHERE restaurant_id = '00000000-0000-0000-0000-000000000001';
DELETE FROM mesero_state WHERE restaurant_id = '00000000-0000-0000-0000-000000000001';
DELETE FROM restaurants WHERE id = '00000000-0000-0000-0000-000000000001';

-- Eliminar usuarios de Auth (desde Supabase Dashboard → Authentication)
```

---

## ⚠️ NOTAS IMPORTANTES

1. **Service Role Key:** El script requiere `SUPABASE_SERVICE_ROLE_KEY` para crear usuarios en Auth
2. **Email confirmado:** Los usuarios se crean con `email_confirm: true` para evitar problemas de confirmación
3. **IDs fijos:** Se usan UUIDs fijos para facilitar tests repetibles
4. **No producción:** Estos datos son SOLO para desarrollo/testing

---

**Estado:** ✅ Script listo para usar



