# Solución: Error 500 "ADMIN_API_KEY no está configurada"

## 📋 Resumen de Hallazgos

### 1. Referencias a ADMIN_API_KEY y Headers

#### Variables de entorno esperadas:
- **Todas las referencias usan**: `process.env.ADMIN_API_KEY` (sin `NEXT_PUBLIC_`)
- **Archivos que leen ADMIN_API_KEY**:
  - `lib/adminAuth.ts`: líneas 11, 19, 27, 66
  - `middleware.ts`: líneas 22, 44
  - `app/api/admin/roles/route.ts`: línea 8 (indirecto vía `checkServiceAuth()`)
  - `app/api/admin/alerts/route.ts`: línea 17
  - `app/api/admin/alerts/[alertId]/resolve/route.ts`: línea 18
  - `app/api/admin/health/route.ts`: línea 19

#### Headers esperados:
- **Middleware** (`middleware.ts` línea 41): `x-api-key` o `X-API-Key` (case-insensitive)
- **checkServiceAuth()** (`lib/adminAuth.ts` línea 65): `x-api-key` ✅ **YA CORREGIDO** (antes era `x-admin-key`)
- **Estándar único**: `x-api-key` + `ADMIN_API_KEY` ✅ **CONSISTENTE**

### 2. Revisión de Middleware y Helpers

#### `middleware.ts`:
- ✅ Valida: `ADMIN_API_KEY` (línea 22, función `isAdminApiKeyConfigured()`)
- ✅ Header: `x-api-key` o `X-API-Key` (línea 41)
- ✅ Matcher: Solo aplica a `/api/admin/:path*` (línea 140)
- ⚠️ **Problema detectado**: Si `ADMIN_API_KEY` es undefined, retorna 500 (líneas 22-37)

#### `lib/adminAuth.ts`:
- ✅ Valida: `ADMIN_API_KEY` (líneas 11, 19, 27, 66)
- ✅ Header: `x-api-key` (línea 65) - **YA CORREGIDO** (antes era `x-admin-key`)
- ✅ Funciones: `isAdminApiKeyConfigured()`, `getAdminApiKey()`, `checkServiceAuth()`

### 3. Revisión de .env.local

#### Estado actual:
- ✅ Archivo existe: `.env.local` en raíz del proyecto
- ✅ Variable configurada: `ADMIN_API_KEY=6helliex10esmerilemelo10`
- ✅ Sin prefijo `NEXT_PUBLIC_`: Correcto para secretos

#### Posible problema:
- Next.js puede no estar cargando `.env.local` si:
  1. El servidor no se reinició después de crear/editar `.env.local`
  2. El caché de `.next` tiene información obsoleta
  3. Hay problemas con Turbopack y carga de env vars

### 4. Endpoint de Debug Creado

#### Archivo: `app/api/_debug/env/route.ts`
- ✅ Creado/Actualizado con información de debug
- ✅ No está bloqueado por middleware (ruta `/api/_debug` no coincide con `/api/admin/*`)
- ✅ Retorna: `hasAdminKey`, `adminKeyLength`, `nodeEnv`, `cwd`, `envKeys`

---

## 🔧 Cambios Realizados

### Archivo 1: `app/api/_debug/env/route.ts`
**Cambio**: Actualizado endpoint de debug temporal
```typescript
// ANTES: Solo tenía hasAdminKey, adminKeyLength, nodeEnv
// AHORA: Agregado cwd y envKeys para diagnóstico completo
```

### Archivo 2: `lib/adminAuth.ts` (YA ESTABA CORREGIDO)
**Estado**: ✅ Ya usa `x-api-key` (línea 65)
- Antes usaba `x-admin-key` pero ya fue corregido
- Ahora es consistente con el middleware

---

## 📝 Pasos Exactos para el Usuario

### Paso 1: Detener el servidor de desarrollo
```bash
# Presiona Ctrl+C en la terminal donde corre npm run dev
```

### Paso 2: Borrar caché de Next.js
```bash
# En Windows PowerShell:
Remove-Item -Recurse -Force .next

# O en Git Bash/WSL:
rm -rf .next
```

### Paso 3: Verificar .env.local
```bash
# Verificar que existe y tiene ADMIN_API_KEY:
Get-Content .env.local | Select-String "ADMIN_API_KEY"

# Debe mostrar:
# ADMIN_API_KEY=6helliex10esmerilemelo10
```

### Paso 4: Reiniciar servidor
```bash
npm run dev
```

### Paso 5: Probar endpoint de debug
```bash
# Abrir en navegador o usar curl:
curl http://localhost:3000/api/_debug/env

# O abrir en navegador:
# http://localhost:3000/api/_debug/env
```

**Resultado esperado**:
```json
{
  "hasAdminKey": true,
  "adminKeyLength": 20,
  "nodeEnv": "development",
  "cwd": "C:\\mesaia",
  "envKeys": ["ADMIN_API_KEY", ...]
}
```

### Paso 6: Probar endpoint protegido
```bash
# Con curl (reemplaza YOUR_API_KEY con el valor de ADMIN_API_KEY):
curl -H "x-api-key: 6helliex10esmerilemelo10" http://localhost:3000/api/admin/roles

# O usar Postman/Insomnia:
# URL: http://localhost:3000/api/admin/roles
# Header: x-api-key: 6helliex10esmerilemelo10
```

**Resultado esperado**:
```json
{
  "ok": true,
  "roles": [...],
  "perms": [...]
}
```

---

## 🔍 Diagnóstico de Problemas

### Si `hasAdminKey: false` en `/api/_debug/env`:

1. **Verificar que .env.local existe y tiene formato correcto**:
   ```bash
   # No debe tener espacios alrededor del =
   ADMIN_API_KEY=valor-sin-espacios
   ```

2. **Verificar que no hay comillas innecesarias**:
   ```bash
   # ❌ INCORRECTO:
   ADMIN_API_KEY="valor-con-comillas"
   
   # ✅ CORRECTO:
   ADMIN_API_KEY=valor-sin-comillas
   ```

3. **Verificar ubicación del archivo**:
   - Debe estar en la raíz del proyecto (mismo nivel que `package.json`)
   - No dentro de `app/`, `lib/`, etc.

4. **Reiniciar servidor completamente**:
   - Cerrar todas las instancias de `npm run dev`
   - Borrar `.next`
   - Volver a iniciar

### Si `hasAdminKey: true` pero `/api/admin/roles` sigue dando 500:

1. **Verificar que el header es correcto**:
   - Debe ser exactamente: `x-api-key` (minúsculas)
   - El valor debe coincidir exactamente con `ADMIN_API_KEY` en `.env.local`

2. **Verificar logs del servidor**:
   - Buscar mensajes: `⚠️ ADMIN_API_KEY no está configurada`
   - Buscar mensajes: `[SECURITY] Intento de acceso`

3. **Probar con endpoint de health**:
   ```bash
   curl -H "x-api-key: 6helliex10esmerilemelo10" http://localhost:3000/api/admin/health
   ```

---

## 🗑️ Limpieza: Borrar Endpoint de Debug

**Una vez confirmado que funciona**, eliminar el endpoint temporal:

```bash
# Eliminar archivo:
Remove-Item app/api/_debug/env/route.ts

# O manualmente borrar:
# app/api/_debug/env/route.ts
```

**Nota**: El endpoint está marcado como TEMPORAL en el código con comentarios.

---

## ✅ Checklist de Verificación

- [ ] `.env.local` existe en raíz del proyecto
- [ ] `ADMIN_API_KEY=valor` está en `.env.local` (sin espacios, sin comillas)
- [ ] Servidor fue detenido y reiniciado
- [ ] Caché `.next` fue borrado
- [ ] `/api/_debug/env` retorna `hasAdminKey: true`
- [ ] `/api/admin/roles` con header `x-api-key` retorna 200 OK
- [ ] Endpoint de debug fue eliminado después de confirmar

---

## 📊 Resultado Esperado Final

### Endpoint de Debug (`/api/_debug/env`):
```json
{
  "hasAdminKey": true,
  "adminKeyLength": 20,
  "nodeEnv": "development",
  "cwd": "C:\\mesaia",
  "envKeys": ["ADMIN_API_KEY", "NEXT_PUBLIC_SUPABASE_URL", ...]
}
```

### Endpoint Protegido (`/api/admin/roles`):
```json
{
  "ok": true,
  "roles": [
    { "id": 1, "name": "admin", "description": "..." },
    ...
  ],
  "perms": [
    { "id": 1, "code": "read:users", "name": "..." },
    ...
  ]
}
```

### Status HTTP:
- ✅ `/api/_debug/env`: `200 OK`
- ✅ `/api/admin/roles` (con header): `200 OK`
- ❌ `/api/admin/roles` (sin header): `401 Unauthorized`
- ❌ `/api/admin/roles` (header incorrecto): `403 Forbidden`

---

**Fecha**: 2025-01-XX  
**Versión**: 1.0





