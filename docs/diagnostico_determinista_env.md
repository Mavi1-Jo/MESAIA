# Diagnóstico Determinista: Por qué Next.js no carga .env.local

## 🔍 Cambios Realizados

### Archivo: `app/api/_debug/env/route.ts`

**Cambios implementados:**
1. ✅ Agregado `export const runtime = 'nodejs'` (forzar Node.js runtime)
2. ✅ Agregado `process.cwd()` para verificar directorio de ejecución
3. ✅ Agregado listado de archivos `.env*` usando `fs.readdirSync()`
4. ✅ Agregado verificación de existencia de `.env.local`, `.env`, `.env.example`
5. ✅ Agregado listado booleano de variables clave:
   - `ADMIN_API_KEY` (exists + length)
   - `NEXT_PUBLIC_SUPABASE_URL` (exists + length)
   - `SUPABASE_SERVICE_ROLE_KEY` (exists + length)
6. ✅ NO expone valores secretos, solo booleanos y lengths

---

## 📊 Verificaciones Realizadas

### 1. next.config.ts
- ✅ **Estado**: No altera carga de env
- ✅ **Configuración**: Vacía (solo tipo NextConfig)
- ✅ **Conclusión**: Next.js carga `.env.local` por defecto sin configuración adicional

### 2. Runtime del Endpoint
- ✅ **Estado**: Forzado a `nodejs` explícitamente
- ✅ **Línea**: `export const runtime = 'nodejs'` en `app/api/_debug/env/route.ts`
- ✅ **Conclusión**: Tiene acceso completo a `process.env` y `fs`

### 3. Archivos .env*
- ✅ **Verificación**: `.env.local` existe en `C:\mesaia`
- ✅ **Contenido**: `ADMIN_API_KEY=6helliex10esmerilemelo10`
- ✅ **Ubicación**: Raíz del proyecto (mismo nivel que `package.json`)

### 4. next.config.ts - Configuración de Env
- ✅ **Estado**: No hay configuración de `env` o `experimental.envVars`
- ✅ **Conclusión**: Next.js usa comportamiento por defecto

---

## 🧪 Cómo Usar el Endpoint de Debug

### Paso 1: Acceder al endpoint
```bash
# En navegador:
http://localhost:3000/api/_debug/env

# O con curl:
curl http://localhost:3000/api/_debug/env
```

### Paso 2: Interpretar la respuesta

**Estructura esperada:**
```json
{
  "cwd": "C:\\mesaia",
  "nodeEnv": "development",
  "runtime": "nodejs",
  "envFilesFound": [".env.local", ".env.example"],
  "envLocalExists": true,
  "envExists": false,
  "envExampleExists": true,
  "envVars": {
    "ADMIN_API_KEY": {
      "exists": true,
      "length": 20
    },
    "NEXT_PUBLIC_SUPABASE_URL": {
      "exists": true,
      "length": 45
    },
    "SUPABASE_SERVICE_ROLE_KEY": {
      "exists": true,
      "length": 100
    }
  },
  "envKeysWithAdminOrApi": ["ADMIN_API_KEY", "NEXT_PUBLIC_SUPABASE_URL", ...]
}
```

---

## 🎯 Diagnósticos Deterministas

### Escenario 1: "Estás ejecutando desde X carpeta"
**Condición**: `cwd` no es `C:\mesaia`
**Síntoma**: `cwd` muestra otra ruta
**Solución**: 
```bash
cd C:\mesaia
npm run dev
```

### Escenario 2: "Tu .env.local no está en la raíz"
**Condición**: `envLocalExists: false` pero `envFilesFound` muestra otros archivos
**Síntoma**: 
```json
{
  "envLocalExists": false,
  "envFilesFound": [".env.example"],
  "cwd": "C:\\mesaia"
}
```
**Solución**: 
```bash
# Verificar ubicación:
Get-Content .env.local
# Si no existe, crear en C:\mesaia\.env.local
```

### Escenario 3: "Runtime Edge no lee env"
**Condición**: `runtime` no es `"nodejs"` (aunque ya está forzado)
**Síntoma**: `runtime: "edge"` en la respuesta
**Solución**: Ya corregido con `export const runtime = 'nodejs'`

### Escenario 4: "Otro proceso en 3000"
**Condición**: No puedes acceder a `http://localhost:3000/api/_debug/env`
**Síntoma**: Error de conexión o puerto ocupado
**Solución**:
```bash
# Verificar qué usa el puerto 3000:
netstat -ano | findstr :3000

# O cambiar puerto:
npm run dev -- -p 3001
# Luego acceder a: http://localhost:3001/api/_debug/env
```

### Escenario 5: "Next.js no cargó .env.local"
**Condición**: `envLocalExists: true` pero `envVars.ADMIN_API_KEY.exists: false`
**Síntoma**:
```json
{
  "envLocalExists": true,
  "envVars": {
    "ADMIN_API_KEY": {
      "exists": false,
      "length": 0
    }
  }
}
```
**Causas posibles**:
1. Servidor no reiniciado después de crear/editar `.env.local`
2. Caché de `.next` corrupto
3. Formato incorrecto en `.env.local` (espacios, comillas, etc.)

**Solución**:
```bash
# 1. Detener servidor (Ctrl+C)
# 2. Borrar caché:
Remove-Item -Recurse -Force .next
# 3. Verificar formato de .env.local:
Get-Content .env.local
# Debe ser: ADMIN_API_KEY=valor-sin-espacios
# NO: ADMIN_API_KEY = valor (con espacios)
# NO: ADMIN_API_KEY="valor" (con comillas)
# 4. Reiniciar:
npm run dev
```

---

## 📋 Checklist de Diagnóstico

Ejecuta el endpoint y verifica:

- [ ] `cwd` es `C:\mesaia` (o la ruta correcta de tu proyecto)
- [ ] `runtime` es `"nodejs"`
- [ ] `envLocalExists` es `true`
- [ ] `envFilesFound` incluye `.env.local`
- [ ] `envVars.ADMIN_API_KEY.exists` es `true`
- [ ] `envVars.ADMIN_API_KEY.length` es mayor que 0

**Si todos son ✅**: Next.js está cargando `.env.local` correctamente.

**Si alguno es ❌**: Sigue el diagnóstico del escenario correspondiente arriba.

---

## 🔧 Comandos de Verificación Rápida

```bash
# 1. Verificar ubicación actual:
Get-Location

# 2. Verificar .env.local existe:
Test-Path .env.local

# 3. Ver contenido (sin exponer secretos):
Get-Content .env.local | Select-String "ADMIN_API_KEY"

# 4. Verificar formato (debe ser sin espacios):
# CORRECTO: ADMIN_API_KEY=valor
# INCORRECTO: ADMIN_API_KEY = valor

# 5. Verificar puerto 3000:
netstat -ano | findstr :3000
```

---

## ✅ Conclusión Determinista

**Después de ejecutar `/api/_debug/env`, la conclusión será una de estas:**

1. **"Estás ejecutando desde X carpeta"** → Si `cwd` no es `C:\mesaia`
2. **"Tu .env.local no está en la raíz"** → Si `envLocalExists: false` pero estás en la carpeta correcta
3. **"Runtime Edge no lee env"** → Si `runtime` no es `"nodejs"` (ya corregido)
4. **"Otro proceso en 3000"** → Si no puedes acceder al endpoint
5. **"Next.js no cargó .env.local"** → Si `envLocalExists: true` pero `envVars.ADMIN_API_KEY.exists: false`
6. **"Todo está bien"** → Si todos los checks pasan pero el middleware sigue fallando (problema en middleware.ts)

---

**Fecha**: 2025-01-XX  
**Versión**: 1.0  
**Endpoint de debug**: `/api/_debug/env` (TEMPORAL - borrar después)





