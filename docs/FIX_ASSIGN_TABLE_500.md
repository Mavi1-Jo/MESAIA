# Fix: Error 500 en /api/assign-table

## 📋 Problema

**Error original:**
```
Module not found: Can't resolve '@supabase/auth-helpers-nextjs'
Import trace:
./lib/validateRestaurantAccess.ts -> ./app/api/assign-table/route.ts
```

## ✅ Solución Aplicada

### 1. Dependencia agregada
- **Agregado**: `@supabase/ssr": "^0.5.2"` en `package.json`
- **Razón**: Reemplaza `@supabase/auth-helpers-nextjs` (deprecated)

### 2. Archivo reemplazado: `lib/validateRestaurantAccess.ts`

**Cambios principales:**
- ✅ Eliminado import de `@supabase/auth-helpers-nextjs`
- ✅ Agregado import de `@supabase/ssr` con `createServerClient`
- ✅ Actualizado uso de cookies para Next.js 15 (async `cookies()`)
- ✅ Validación ajustada para usar `profiles` y `user_roles` en lugar de `restaurant_users`

**Limitaciones documentadas:**
- No valida pertenencia multi-restaurante específica (no hay tabla `restaurant_users`)
- Solo valida autenticación + rol asignado
- Para validación multi-restaurante completa, se requiere crear tabla `restaurant_users`

### 3. Archivo ajustado: `app/api/assign-table/route.ts`

**Cambios:**
- ✅ Agregado `export const runtime = "nodejs"` (requerido para cookies async)
- ✅ Removida validación innecesaria de `restaurant_id` (no hay tabla de relación)
- ✅ Comentarios actualizados sobre limitaciones

---

## 📝 Archivos Modificados

1. **`package.json`**
   - Agregado: `"@supabase/ssr": "^0.5.2"`

2. **`lib/validateRestaurantAccess.ts`**
   - Reemplazado completamente para usar `@supabase/ssr`
   - Validación ajustada a tablas existentes (`profiles`, `user_roles`, `roles`)

3. **`app/api/assign-table/route.ts`**
   - Agregado: `export const runtime = "nodejs"`
   - Ajustada validación (removida comparación innecesaria)

---

## 🚀 Comandos a Ejecutar

### 1. Instalar dependencia
```powershell
npm install
```

### 2. Verificar instalación
```powershell
npm list @supabase/ssr
```

### 3. Reiniciar servidor
```powershell
# Detener servidor
taskkill /IM node.exe /F

# Borrar caché
if (Test-Path .next) { Remove-Item -Recurse -Force .next }

# Levantar servidor
npm run dev
```

### 4. Probar endpoint

#### Sin autenticación (debe retornar 401):
```powershell
Invoke-WebRequest -Uri "http://localhost:3000/api/assign-table" -Method POST -ContentType "application/json" -Body '{"restaurant_id":"test","table_number":"1","group_size":2}'
```

#### Con autenticación (requiere cookies de sesión):
```powershell
# En navegador con sesión activa, usar DevTools Network tab
# O usar curl con cookies:
curl.exe -X POST http://localhost:3000/api/assign-table -H "Content-Type: application/json" -d "{\"restaurant_id\":\"test\",\"table_number\":\"1\",\"group_size\":2}" --cookie-jar cookies.txt --cookie cookies.txt
```

---

## ✅ Resultados Esperados

### Sin sesión (401 Unauthorized):
```json
{
  "ok": false,
  "error": "Unauthorized",
  "message": "Se requiere autenticación para asignar mesas"
}
```

### Con sesión válida (200 OK o error funcional):
- Si el usuario tiene rol asignado: `200 OK` con respuesta de sugerencia
- Si el usuario no tiene rol: `401 Unauthorized`
- Si hay error de BD: `500` con mensaje específico (no "module not found")

### En consola del servidor:
- ✅ No debe aparecer: `Module not found: Can't resolve '@supabase/auth-helpers-nextjs'`
- ✅ Puede aparecer: `Usuario {id} no encontrado en profiles` (warning, no error)
- ✅ Errores de BD normales si las tablas no existen

---

## 🔍 Verificaciones

### 1. Compilación
```powershell
npm run build
```
**Esperado**: Compila sin errores de módulo no encontrado

### 2. Linter
```powershell
npm run lint
```
**Esperado**: Sin errores en `lib/validateRestaurantAccess.ts` y `app/api/assign-table/route.ts`

### 3. Runtime
- Endpoint debe tener `runtime = "nodejs"` explícito
- Cookies deben manejarse con `await cookies()` (async)

---

## ⚠️ Limitaciones Conocidas

1. **No hay validación multi-restaurante:**
   - El endpoint acepta cualquier `restaurant_id` si el usuario está autenticado
   - Para validar pertenencia específica, crear tabla `restaurant_users`

2. **Validación de roles:**
   - Requiere que existan tablas `profiles`, `user_roles`, y `roles`
   - Si no existen, el endpoint retornará `401`

3. **Mapeo de roles:**
   - Asume que `roles.code` tiene valores 'owner', 'manager', o 'staff'
   - Si no coincide, usa 'staff' por defecto

---

**Fecha**: 2025-01-XX  
**Estado**: ✅ Fix aplicado - Listo para probar



