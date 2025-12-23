# Esquema Confirmado: public.restaurant_users

## 📋 Esquema Real (Confirmado desde Documentación)

```sql
CREATE TABLE IF NOT EXISTS restaurant_users (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  restaurant_id uuid NOT NULL REFERENCES restaurants(id) ON DELETE CASCADE,
  user_email text NOT NULL,
  role text NOT NULL DEFAULT 'owner', -- 'owner' | 'manager' | 'staff'
  created_at timestamptz NOT NULL DEFAULT now()
);

-- Índice único para evitar duplicados
CREATE UNIQUE INDEX IF NOT EXISTS restaurant_users_unique
ON restaurant_users (restaurant_id, user_email);
```

## ✅ Columnas Existentes

| Columna | Tipo | Descripción |
|---------|------|-------------|
| `id` | uuid | Primary key |
| `restaurant_id` | uuid | FK a `restaurants.id` |
| `user_email` | text | Email del usuario (NOT NULL) |
| `role` | text | Rol: 'owner', 'manager', o 'staff' (NOT NULL, default 'owner') |
| `created_at` | timestamptz | Timestamp de creación (NOT NULL, default now()) |

## ❌ Columnas que NO Existen

- ❌ `user_id` - NO existe (solo `user_email`)
- ❌ `role_id` - NO existe (solo `role` como text)
- ❌ `active` o `is_active` - NO existe (no hay soft delete)
- ❌ `updated_at` - NO existe

## ✅ Validación Actual (Correcta)

El código en `lib/validateRestaurantAccess.ts` ya usa las columnas correctas:

```typescript
const { data: restaurantUser, error: restaurantUserError } = await supabase
  .from("restaurant_users")
  .select("role, restaurant_id")
  .eq("restaurant_id", restaurant_id)
  .eq("user_email", user.email)  // ✅ Usa user_email (correcto)
  .maybeSingle();
```

**Confirmación:**
- ✅ Usa `user_email` (no `user_id`)
- ✅ Usa `role` directamente (no `role_id`)
- ✅ No filtra por `active` (no existe)
- ✅ Solo selecciona `role` y `restaurant_id` (columnas existentes)

## 📝 Referencias en el Código

### Uso en `app/api/pagos/registrar_pos/route.js`:
```javascript
.from('restaurant_users')
.select('role, restaurant_id')
.eq('user_email', user.email)  // ✅ Confirma uso de user_email
```

### Uso en `ai/context/getContextForUser.ts`:
```typescript
.from('restaurant_users')
.select('role')
.eq('restaurant_id', restaurantId)
.eq('user_email', userEmail)  // ✅ Confirma uso de user_email
```

## ✅ Conclusión

**El código actual está correcto y no requiere ajustes.**

El esquema confirmado coincide exactamente con lo que usa `validateRestaurantAccess`:
- Usa `user_email` (existe)
- Usa `role` (existe)
- No intenta usar `user_id` (no existe)
- No intenta usar `role_id` (no existe)
- No filtra por `active` (no existe)

---

**Fecha**: 2025-01-XX  
**Estado**: ✅ Esquema confirmado - Código correcto



