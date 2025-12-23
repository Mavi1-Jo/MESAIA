# Fix Definitivo: 404 en /api/_debug/env

## 📋 Resumen de Cambios

### Archivos Modificados:
1. ✅ `app/api/_debug/env/route.ts` - Simplificado y corregido
2. ✅ `package.json` - Agregado script opcional `dev:clean`

### Archivos Creados:
- `docs/fix_404_debug_endpoint.md` (este archivo)

---

## 🔍 Diagnóstico Realizado

### 0. Estructura del Proyecto Confirmada
- ✅ **Project App Dir = `app/`** (no `src/app/`)
- ✅ `package.json` confirma estructura estándar Next.js
- ✅ `next.config.ts` no altera estructura de carpetas
- ✅ No existe `src/` ni `src/app/`

### 1. Auditoría del Endpoint
- ✅ **Archivo encontrado**: `app/api/_debug/env/route.ts`
- ✅ **No hay duplicados**: Solo existe en `app/api/_debug/env/`
- ✅ **Estructura correcta**: Ruta coincide con App Router

### 2. Fix Aplicado
**Cambios realizados:**
- ✅ Simplificado endpoint (removido `readdirSync` que podía fallar)
- ✅ Mantenido `existsSync` con try/catch para `.env.local`
- ✅ Agregado `ok: true` en respuesta
- ✅ Mantenido `export const runtime = 'nodejs'`
- ✅ Respuesta mínima y segura:
  ```json
  {
    "ok": true,
    "cwd": "...",
    "nodeEnv": "...",
    "hasAdminKey": true/false,
    "adminKeyLength": 0-20,
    "envLocalDetected": true/false
  }
  ```

### 3. Validación de Conflictos
- ✅ **No hay conflictos de rutas**:
  - `app/api/admin/roles/route.ts` ✅ (API route)
  - `app/admin/roles/page.tsx` ✅ (Page component)
  - No hay duplicados ni conflictos

### 4. Script Opcional Agregado
- ✅ `npm run dev:clean` - Limpia `.next` y arranca dev server
- ⚠️ **Opcional**: No es obligatorio usar, solo conveniencia

---

## 🚀 Comandos EXACTOS para el Usuario (PowerShell)

### Paso 1: Navegar a la raíz del proyecto
```powershell
cd C:\mesaia
```

### Paso 2: Detener procesos Node.js
```powershell
taskkill /IM node.exe /F
```
**Nota**: Si no hay procesos corriendo, esto mostrará un error pero es seguro ignorarlo.

### Paso 3: Borrar caché de Next.js
```powershell
if (Test-Path .next) { Remove-Item -Recurse -Force .next }
```

### Paso 4: Arrancar servidor de desarrollo
```powershell
npm run dev
```

### Paso 5: Probar el endpoint (en otra terminal o navegador)

**Opción A: Usando PowerShell (Invoke-WebRequest)**
```powershell
Invoke-WebRequest -Uri "http://localhost:3000/api/_debug/env" -Method GET | Select-Object -ExpandProperty Content
```

**Opción B: Usando navegador**
```
http://localhost:3000/api/_debug/env
```

**Opción C: Usando curl (si está instalado)**
```powershell
curl http://localhost:3000/api/_debug/env
```

---

## ✅ Resultado Esperado

### HTTP Status: `200 OK`

### Respuesta JSON:
```json
{
  "ok": true,
  "cwd": "C:\\mesaia",
  "nodeEnv": "development",
  "hasAdminKey": true,
  "adminKeyLength": 20,
  "envLocalDetected": true
}
```

### Si `hasAdminKey: false`:
- Verificar que `.env.local` existe en `C:\mesaia`
- Verificar formato: `ADMIN_API_KEY=valor-sin-espacios`
- Reiniciar servidor después de editar `.env.local`

---

## 🔧 Script Alternativo (Opcional)

Si prefieres usar el script `dev:clean`:

```powershell
cd C:\mesaia
taskkill /IM node.exe /F
npm run dev:clean
```

Esto automáticamente:
1. Borra `.next` si existe
2. Arranca `next dev`

---

## 🐛 Si Sigue Dando 404

### Verificaciones adicionales:

1. **Confirmar que el servidor está corriendo desde `C:\mesaia`**:
   ```powershell
   Get-Location
   # Debe mostrar: C:\mesaia
   ```

2. **Verificar que el archivo existe**:
   ```powershell
   Test-Path "app\api\_debug\env\route.ts"
   # Debe retornar: True
   ```

3. **Verificar puerto 3000**:
   ```powershell
   netstat -ano | findstr :3000
   # Debe mostrar proceso Node.js
   ```

4. **Si el puerto está ocupado por otro proceso**:
   ```powershell
   # Cambiar puerto en package.json:
   # "dev": "next dev -p 3001"
   # Luego acceder a: http://localhost:3001/api/_debug/env
   ```

5. **Verificar que Next.js está usando App Router**:
   - El archivo debe estar en `app/api/_debug/env/route.ts`
   - NO en `pages/api/_debug/env.ts` (Pages Router)

---

## 🗑️ Limpieza: Borrar Endpoint Debug

**Una vez confirmado que funciona**, eliminar el endpoint temporal:

```powershell
Remove-Item "app\api\_debug\env\route.ts"
```

O manualmente borrar:
- `app/api/_debug/env/route.ts`

**Nota**: El endpoint está marcado como TEMPORAL en comentarios.

---

## 📊 Causa Raíz del 404

### Posibles causas identificadas:

1. **Servidor ejecutado desde otra carpeta** ❌
   - **Solución**: Ejecutar desde `C:\mesaia`

2. **Caché de Next.js corrupto** ❌
   - **Solución**: Borrar `.next` y reiniciar

3. **Endpoint en carpeta incorrecta** ✅ **NO ES EL CASO**
   - El endpoint está en la ubicación correcta: `app/api/_debug/env/route.ts`

4. **Conflicto de rutas** ✅ **NO ES EL CASO**
   - No hay conflictos detectados

5. **Runtime Edge sin acceso a process.env** ✅ **CORREGIDO**
   - Endpoint forzado a `nodejs` runtime

### Conclusión más probable:
El 404 ocurría porque:
- El servidor no estaba corriendo desde `C:\mesaia`, O
- El caché de `.next` tenía información obsoleta, O
- El servidor no se reinició después de crear el endpoint

**Con el fix aplicado y siguiendo los pasos exactos arriba, el endpoint debe funcionar.**

---

## 📝 Checklist Final

- [x] Endpoint simplificado y seguro
- [x] Runtime forzado a `nodejs`
- [x] No expone valores secretos
- [x] Script opcional `dev:clean` agregado
- [x] Documentación completa
- [ ] Usuario ejecuta comandos y verifica funcionamiento
- [ ] Usuario borra endpoint debug después de confirmar

---

**Fecha**: 2025-01-XX  
**Versión**: 1.0  
**Endpoint**: `/api/_debug/env` (TEMPORAL)



