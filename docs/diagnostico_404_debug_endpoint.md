# Diagnóstico: 404 en GET /api/_debug/env

## 📋 Resumen Ejecutivo

**Problema**: GET `http://localhost:3000/api/_debug/env` devuelve 404  
**Causa raíz identificada**: Carpeta con prefijo `_` en Next.js App Router  
**Evidencia**: `app/api/_debug/env/route.ts` existe pero Next.js ignora rutas que empiezan con `_`

---

## 1. Confirmación de Archivo

### ✅ Archivo existe:
- **Path exacto**: `app/api/_debug/env/route.ts`
- **Verificado**: `Test-Path` retorna `True`
- **Contenido**: Endpoint válido con `export const runtime = 'nodejs'` y `export async function GET()`

### 📍 Ubicación del route.ts:
- **Único archivo encontrado**: `app/api/_debug/env/route.ts`
- **No hay duplicados**: No existe en `src/app/api/_debug/env/route.ts`
- **Estructura correcta**: `app/api/_debug/env/route.ts` ✅

---

## 2. Archivos page.* dentro de app/api/**

### Resultado:
- **0 archivos encontrados**: No hay ningún `page.tsx`, `page.ts`, `page.jsx`, o `page.js` dentro de `app/api/**`
- **Conclusión**: No hay conflictos de tipo "route y page en la misma ruta"

### Rutas API encontradas (solo route.*):
- `app/api/_debug/env/route.ts` ✅
- `app/api/admin/roles/route.ts` ✅
- `app/api/assign-table/route.ts` ✅
- ... (78 archivos route.* en total, todos en rutas diferentes)

---

## 3. Conflictos de Rutas Detectados

### ✅ No hay conflictos:
- No hay archivos `page.*` dentro de `app/api/**`
- Cada ruta tiene un solo `route.*` file
- No hay duplicados de rutas

### Ejemplo de estructura correcta:
- `app/api/admin/roles/route.ts` → `/api/admin/roles` ✅
- `app/admin/roles/page.tsx` → `/admin/roles` ✅ (diferente ruta, no conflicto)

---

## 4. Verificación de next.config.ts

### Archivo: `next.config.ts`
```typescript
import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
};

export default nextConfig;
```

### Análisis:
- ✅ **No hay `basePath`**: No altera rutas base
- ✅ **No hay `rewrites`**: No redirige rutas
- ✅ **No hay `redirects`**: No redirige rutas
- ✅ **No hay `experimental.appDir`**: No afecta App Router
- ✅ **Configuración estándar**: Next.js usa comportamiento por defecto

**Conclusión**: `next.config.ts` no afecta el routing.

---

## 5. Causa Raíz Identificada

### 🎯 CAUSA RAÍZ: Prefijo `_` en Next.js App Router

**Evidencia:**
- **Archivo existe**: `app/api/_debug/env/route.ts` ✅
- **Código válido**: Tiene `export const runtime = 'nodejs'` y `export async function GET()` ✅
- **Estructura correcta**: Sigue convención de App Router ✅
- **Problema**: En Next.js App Router, **carpetas que empiezan con `_` son tratadas como "private routes"** y NO generan rutas públicas

### Comportamiento de Next.js:
En Next.js App Router (desde v13+), las carpetas que empiezan con `_` (underscore) son **ignoradas** por el sistema de routing. Esto es intencional para permitir:
- Carpetas privadas de organización
- Co-location de archivos sin crear rutas
- Convenciones de "private folders"

### Evidencia en el código:
- **Carpeta problemática**: `app/api/_debug/`
- **Ruta esperada**: `/api/_debug/env`
- **Ruta real generada**: ❌ **NINGUNA** (Next.js ignora `_debug`)

---

## 6. Causas Secundarias Posibles

### Causa Secundaria #1: Caché de Next.js corrupto
**Evidencia:**
- Archivo existe pero Next.js no lo reconoce
- Puede haber información obsoleta en `.next/`
- **Archivo afectado**: `.next/` (caché de build)
- **Ruta**: `C:\mesaia\.next\`

**Probabilidad**: Media (si el archivo fue creado después de iniciar el servidor)

### Causa Secundaria #2: Servidor ejecutado desde otra carpeta
**Evidencia:**
- Si `process.cwd()` en el endpoint no es `C:\mesaia`, el servidor está corriendo desde otra ubicación
- Next.js busca rutas relativas al `cwd` del proceso
- **Archivo afectado**: N/A (problema de ejecución)
- **Ruta**: Depende de dónde se ejecutó `npm run dev`

**Probabilidad**: Baja (pero fácil de verificar con el endpoint si funcionara)

---

## 📊 Resumen Final

### Causa Raíz (1 sola):
**🎯 Prefijo `_` en Next.js App Router**
- **Archivo**: `app/api/_debug/env/route.ts` (línea 1 - nombre de carpeta)
- **Ruta**: `app/api/_debug/` (carpeta con prefijo `_`)
- **Evidencia**: Next.js App Router ignora carpetas que empiezan con `_` por diseño
- **Solución**: Renombrar `_debug` a `debug` o `debug-env` (sin prefijo `_`)

### Causas Secundarias (2 posibles):

1. **Caché de Next.js corrupto**
   - **Archivo**: `.next/` (directorio de caché)
   - **Ruta**: `C:\mesaia\.next\`
   - **Evidencia**: Si el archivo fue creado después de iniciar el servidor, Next.js puede no detectarlo
   - **Solución**: Borrar `.next` y reiniciar servidor

2. **Servidor ejecutado desde otra carpeta**
   - **Archivo**: N/A (problema de ejecución)
   - **Ruta**: Depende de `process.cwd()` del proceso Node.js
   - **Evidencia**: Si `cwd` no es `C:\mesaia`, las rutas no coinciden
   - **Solución**: Ejecutar `npm run dev` desde `C:\mesaia`

---

## 🔍 Verificaciones Realizadas

### ✅ Completadas:
1. ✅ Archivo `app/api/_debug/env/route.ts` existe
2. ✅ No hay archivos `page.*` dentro de `app/api/**`
3. ✅ No hay conflictos de rutas detectados
4. ✅ `next.config.ts` no altera routing
5. ✅ Estructura del proyecto es `app/` (no `src/app/`)

### 📝 Hallazgos Clave:
- **78 archivos `route.*`** encontrados en `app/api/**`
- **0 archivos `page.*`** encontrados en `app/api/**`
- **1 carpeta con prefijo `_`**: `app/api/_debug/`
- **Middleware solo aplica a**: `/api/admin/:path*` (no afecta `_debug`)

---

## 🎯 Conclusión Determinista

**Causa raíz del 404:**
Next.js App Router **ignora carpetas que empiezan con `_`** por diseño. La carpeta `app/api/_debug/` no genera ninguna ruta pública, por lo que `/api/_debug/env` devuelve 404 aunque el archivo `route.ts` exista y esté correctamente implementado.

**Solución requerida:**
Renombrar `app/api/_debug/` a `app/api/debug/` (sin prefijo `_`) para que Next.js genere la ruta `/api/debug/env`.

---

**Fecha**: 2025-01-XX  
**Versión**: 1.0  
**Estado**: ✅ Diagnóstico completo - Causa raíz identificada



