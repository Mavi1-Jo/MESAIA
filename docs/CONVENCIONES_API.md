# Convenciones de Rutas API en Next.js App Router

## 📋 Reglas Fundamentales

### ✅ CORRECTO: Solo usar `route.ts` en `app/api/**`

**Estructura correcta:**
```
app/api/
  ├── admin/
  │   └── roles/
  │       └── route.ts          ✅ CORRECTO
  ├── assign-table/
  │   ├── route.ts              ✅ CORRECTO
  │   └── confirm/
  │       └── route.ts          ✅ CORRECTO
  └── _debug/
      └── env/
          └── route.ts           ✅ CORRECTO
```

### ❌ INCORRECTO: Nunca usar `page.*` dentro de `app/api/**`

**Estructura incorrecta:**
```
app/api/
  ├── admin/
  │   └── roles/
  │       ├── route.ts          ✅ OK
  │       └── page.tsx          ❌ ERROR: Conflicto de rutas
  └── debug/
      └── env/
          ├── route.ts          ✅ OK
          └── page.ts           ❌ ERROR: Conflicto de rutas
```

---

## 🚫 Prohibiciones

### ❌ NO crear `page.tsx`, `page.ts`, `page.jsx`, o `page.js` dentro de `app/api/**`

**Razón:**
- Next.js App Router no permite tener `route.ts` y `page.*` en la misma ruta
- Causa error: "Conflicting route and page"
- Las rutas API solo deben usar `route.ts`

### ❌ NO crear subcarpetas con `page.*` dentro de `app/api/**`

**Ejemplo incorrecto:**
```
app/api/admin/roles/page.tsx    ❌ ERROR
```

**Solución:**
- Si necesitas una página, créala fuera de `app/api/`
- Ejemplo: `app/admin/roles/page.tsx` ✅

---

## ✅ Ejemplos Correctos

### Ejemplo 1: Endpoint simple
```
app/api/health/route.ts
```
**Ruta generada:** `/api/health`

### Ejemplo 2: Endpoint con subruta
```
app/api/admin/roles/route.ts
```
**Ruta generada:** `/api/admin/roles`

### Ejemplo 3: Endpoint con parámetro dinámico
```
app/api/admin/alerts/[alertId]/resolve/route.ts
```
**Ruta generada:** `/api/admin/alerts/:alertId/resolve`

### Ejemplo 4: Múltiples métodos HTTP
```typescript
// app/api/users/route.ts
export async function GET() { ... }
export async function POST() { ... }
export async function PUT() { ... }
export async function DELETE() { ... }
```

---

## ❌ Ejemplos Incorrectos

### Ejemplo 1: page.tsx dentro de app/api
```
app/api/admin/roles/page.tsx    ❌ ERROR
```
**Problema:** Conflicto con `route.ts` en la misma ruta

### Ejemplo 2: page.ts dentro de app/api
```
app/api/debug/env/page.ts     ❌ ERROR
```
**Problema:** Conflicto con `route.ts` en la misma ruta

### Ejemplo 3: Mezcla de route y page
```
app/api/admin/
  ├── route.ts                ✅ OK
  └── page.tsx                 ❌ ERROR: Conflicto
```

---

## 🔍 Verificación Automática

### Script de verificación:
```bash
npm run check:api
```

Este script:
- ✅ Verifica que no existan `page.*` dentro de `app/api/**`
- ✅ Falla si encuentra violaciones
- ✅ Muestra rutas exactas de archivos problemáticos

### Uso en CI/CD:
```yaml
# .github/workflows/ci.yml
- name: Verificar convenciones API
  run: npm run check:api
```

---

## 📝 Notas Importantes

1. **Rutas API vs Páginas:**
   - `app/api/**` → Solo `route.ts` (endpoints API)
   - `app/**` (fuera de api) → `page.tsx` (páginas React)

2. **Prefijos especiales:**
   - Carpetas que empiezan con `_` son privadas (no generan rutas)
   - Carpetas que empiezan con `[` son dinámicas (parámetros)

3. **Middleware:**
   - `middleware.ts` en la raíz puede interceptar rutas `/api/**`
   - Verificar configuración del matcher

---

## 🛠️ Solución de Problemas

### Error: "Conflicting route and page"
**Causa:** Existe `page.*` dentro de `app/api/**`  
**Solución:**
1. Ejecutar `npm run check:api` para identificar archivos
2. Mover `page.*` fuera de `app/api/` o eliminarlo
3. Si necesitas una página, créala en `app/**` (fuera de api)

### Error: 404 en endpoint API
**Causas posibles:**
1. Carpeta con prefijo `_` (Next.js ignora)
2. Archivo `route.ts` no existe
3. Servidor no reiniciado después de crear archivo

---

**Fecha**: 2025-01-XX  
**Versión**: 1.0  
**Mantenedor**: Equipo de desarrollo



