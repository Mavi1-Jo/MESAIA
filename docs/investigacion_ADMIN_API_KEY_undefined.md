# Investigación: process.env.ADMIN_API_KEY undefined en /api/admin/roles

## Resumen Ejecutivo

El problema es que `process.env.ADMIN_API_KEY` está `undefined` en `/api/admin/roles/route.ts` cuando se ejecuta `checkServiceAuth()`. Este reporte documenta todos los hallazgos sin modificar código.

---

## 1. Usos de ADMIN_API_KEY en el Repositorio

### Archivos que usan `ADMIN_API_KEY`:

#### **lib/adminAuth.ts** (Líneas 11, 19, 27, 33, 38, 66)
- `isAdminApiKeyConfigured()`: Verifica si está configurada (línea 11)
- `getAdminApiKey()`: Retorna el valor (línea 19)
- `validateAdminEnvVars()`: Valida configuración (línea 27)
- `checkServiceAuth()`: Compara header con `process.env.ADMIN_API_KEY` (línea 66)

#### **middleware.ts** (Líneas 22, 23, 27, 44)
- Valida `ADMIN_API_KEY` para rutas `/api/admin/*` (línea 22)
- Usa `isAdminApiKeyConfigured()` y `getAdminApiKey()` (líneas 22, 44)

#### **app/api/admin/roles/route.ts** (Línea 8)
- Llama a `checkServiceAuth(request)` que internamente usa `process.env.ADMIN_API_KEY`

#### **app/api/admin/alerts/route.ts** (Línea 17)
- Usa `process.env.ADMIN_API_KEY` directamente

#### **app/api/admin/alerts/[alertId]/resolve/route.ts** (Línea 18)
- Usa `process.env.ADMIN_API_KEY` directamente

#### **app/api/admin/health/route.ts** (Línea 19)
- Valida `ADMIN_API_KEY` en el estado del entorno

#### **Otros archivos:**
- `lib/audit.ts` (línea 112)
- `lib/logger.ts` (línea 32)
- `lib/security.js` (línea 253)
- Archivos de tests (múltiples)

---

## 2. Runtime y Middleware de /api/admin/roles

### **Runtime:**
- **NO hay declaración explícita** de `export const runtime` en `app/api/admin/roles/route.ts`
- **Por defecto**: Next.js usa **Node.js runtime** para API routes
- **No es Edge Runtime**: No hay `export const runtime = 'edge'`

### **Middleware aplicado:**
- **SÍ hay middleware**: `middleware.ts` en la raíz del proyecto
- **Matcher configurado**: `["/api/admin/:path*"]` (línea 140 de middleware.ts)
- **El middleware se ejecuta ANTES** de llegar a `route.ts`
- **El middleware también usa** `process.env.ADMIN_API_KEY` (líneas 22, 44)

### **Flujo de ejecución:**
1. Request → `middleware.ts` (valida `ADMIN_API_KEY` existe y header `x-api-key`)
2. Si pasa middleware → `app/api/admin/roles/route.ts`
3. `route.ts` llama a `checkServiceAuth()` que también valida `ADMIN_API_KEY`

---

## 3. Header Requerido

### **Conflicto de Headers:**

#### **En middleware.ts:**
- **Header esperado**: `x-api-key` o `X-API-Key` (línea 41)
- **Case-insensitive**: Acepta ambos formatos

#### **En lib/adminAuth.ts (checkServiceAuth):**
- **Header esperado**: `x-admin-key` (línea 65)
- **Case-sensitive**: Solo acepta minúsculas

### **Inconsistencia detectada:**
- El **middleware** valida `x-api-key` contra `ADMIN_API_KEY`
- La función `checkServiceAuth()` en `route.ts` valida `x-admin-key` contra `ADMIN_API_KEY`
- **Hay dos validaciones diferentes** con headers diferentes

### **Código relevante:**

**middleware.ts (línea 41):**
```typescript
const apiKey = req.headers.get("x-api-key") || req.headers.get("X-API-Key");
```

**lib/adminAuth.ts (línea 65):**
```typescript
const adminKey = request.headers.get("x-admin-key");
```

---

## 4. Archivos .env y Fallbacks

### **Archivos .env encontrados:**
- **NO se encontraron archivos `.env*`** en el directorio raíz
- El comando `Get-ChildItem -Filter ".env*"` no retornó resultados
- **Posibles ubicaciones no verificadas**: Podrían estar en `.gitignore`

### **Variables de entorno esperadas:**
Según `lib/adminAuth.ts`:
- `ADMIN_API_KEY` (requerida)
- `NEXT_PUBLIC_SUPABASE_URL` (requerida)
- `NEXT_PUBLIC_SUPABASE_ANON_KEY` (requerida)
- `SUPABASE_SERVICE_ROLE_KEY` (opcional pero recomendada)

### **Fallbacks encontrados:**

#### **En app/api/admin/roles/page.tsx (eliminado):**
- Usaba `process.env.NEXT_PUBLIC_ADMIN_API_KEY || ""` (líneas 14, 28)
- **NOTA**: Este archivo ya fue eliminado, pero indica que había un intento de usar `NEXT_PUBLIC_` prefix

#### **En lib/adminAuth.ts:**
- **NO hay fallback**: Si `ADMIN_API_KEY` es undefined, las funciones retornan `undefined` o `false`
- `isAdminApiKeyConfigured()`: Retorna `false` si undefined (línea 11)
- `getAdminApiKey()`: Retorna `undefined` si no está configurada (línea 19)

### **Validación en middleware:**
- Si `ADMIN_API_KEY` no está configurada, el middleware retorna error 500 (líneas 22-37)
- **El middleware bloquea** antes de llegar a `route.ts` si la variable no existe

---

## 5. Análisis del Problema

### **Posibles causas de `undefined`:**

1. **Variable no configurada en .env.local:**
   - No existe archivo `.env.local` o no tiene `ADMIN_API_KEY=valor`

2. **Variable no cargada en runtime:**
   - Next.js no está cargando variables de entorno del archivo `.env.local`
   - Requiere reinicio del servidor después de agregar variables

3. **Prefijo NEXT_PUBLIC_ requerido (incorrecto):**
   - Variables sin `NEXT_PUBLIC_` solo están disponibles en el servidor
   - `ADMIN_API_KEY` sin prefijo debería funcionar en API routes (server-side)
   - **PERO**: Si el código intenta acceder desde cliente, necesitaría `NEXT_PUBLIC_`

4. **Middleware ejecutándose en Edge Runtime:**
   - Si el middleware corre en Edge, puede tener limitaciones de acceso a `process.env`
   - **NOTA**: No hay declaración explícita de Edge runtime en middleware.ts

5. **Conflicto de headers:**
   - El middleware valida `x-api-key` pero `checkServiceAuth()` valida `x-admin-key`
   - Si se envía el header incorrecto, puede fallar la validación

---

## 6. Archivos y Líneas Relevantes

### **Archivos que leen ADMIN_API_KEY:**

| Archivo | Líneas | Uso |
|---------|--------|-----|
| `lib/adminAuth.ts` | 11, 19, 27, 66 | Funciones de validación y obtención |
| `middleware.ts` | 22, 44 | Validación en middleware |
| `app/api/admin/roles/route.ts` | 8 (indirecto) | Llama a `checkServiceAuth()` |
| `app/api/admin/alerts/route.ts` | 17 | Uso directo |
| `app/api/admin/alerts/[alertId]/resolve/route.ts` | 18 | Uso directo |
| `app/api/admin/health/route.ts` | 19 | Validación de estado |

### **Archivos que usan headers relacionados:**

| Archivo | Línea | Header usado |
|---------|-------|--------------|
| `middleware.ts` | 41 | `x-api-key` o `X-API-Key` |
| `lib/adminAuth.ts` | 65 | `x-admin-key` |
| `app/api/admin/alerts/route.ts` | 16 | `x-api-key` |
| `app/api/admin/alerts/[alertId]/resolve/route.ts` | 17 | `x-api-key` |

---

## 7. Recomendaciones (Sin Implementar)

### **Problemas identificados:**

1. **Inconsistencia de headers:**
   - Middleware usa `x-api-key`
   - `checkServiceAuth()` usa `x-admin-key`
   - **Solución**: Estandarizar en un solo header

2. **Falta de archivo .env.local:**
   - No se encontró archivo `.env.local` en el repositorio
   - **Solución**: Crear `.env.local` con `ADMIN_API_KEY=valor-secreto`

3. **Doble validación:**
   - Middleware valida `ADMIN_API_KEY` y header
   - `checkServiceAuth()` valida nuevamente
   - **Solución**: Considerar eliminar una de las validaciones o hacer que `checkServiceAuth()` confíe en el middleware

4. **Falta de fallback o mensaje claro:**
   - Si `ADMIN_API_KEY` es undefined, el error puede ser confuso
   - **Solución**: Agregar logging más claro cuando la variable no está configurada

---

## 8. Verificación de Configuración

### **Para verificar si ADMIN_API_KEY está configurada:**

1. **Verificar archivo .env.local:**
   ```bash
   # Debe existir en la raíz del proyecto
   cat .env.local | grep ADMIN_API_KEY
   ```

2. **Verificar en runtime:**
   - Llamar a `/api/admin/health` que reporta el estado de las variables
   - Verificar logs del servidor para mensajes de advertencia

3. **Verificar en código:**
   - `lib/adminAuth.ts` tiene función `validateAdminEnvVars()` que puede usarse para diagnóstico

---

## Conclusión

El problema principal es que `process.env.ADMIN_API_KEY` está `undefined`, probablemente porque:
1. No existe archivo `.env.local` con la variable configurada
2. El servidor no se reinició después de agregar la variable
3. Hay inconsistencia entre headers (`x-api-key` vs `x-admin-key`)

**Archivos críticos a revisar:**
- `.env.local` (no encontrado)
- `middleware.ts` (líneas 22, 44)
- `lib/adminAuth.ts` (líneas 11, 19, 66)
- `app/api/admin/roles/route.ts` (línea 8)

**Fecha de investigación:** 2025-01-XX





