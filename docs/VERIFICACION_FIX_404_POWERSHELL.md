# Verificación del Fix: Pasos Exactos en PowerShell

## 📋 Pasos para Verificar que `/api/debug/env` Funciona

### Paso 1: Detener el Servidor Node.js

```powershell
taskkill /IM node.exe /F
```

**Nota:** Si no hay procesos Node.js corriendo, verás un error pero es seguro ignorarlo.

**Verificar que se detuvo:**
```powershell
Get-Process -Name node -ErrorAction SilentlyContinue
```
(Si no muestra nada, el servidor está detenido)

---

### Paso 2: Borrar Caché de Next.js

```powershell
if (Test-Path .next) { Remove-Item -Recurse -Force .next }
```

**Verificar que se borró:**
```powershell
Test-Path .next
```
(Debería retornar `False`)

---

### Paso 3: Levantar el Servidor de Desarrollo

```powershell
npm run dev
```

**Esperar a ver:**
```
▲ Next.js 16.0.7
- Local:        http://localhost:3000
```

**⚠️ IMPORTANTE:** Dejar esta terminal abierta y abrir una **nueva terminal** para los siguientes pasos.

---

### Paso 4: Probar el Endpoint (en nueva terminal)

#### Opción A: Usando PowerShell (Invoke-WebRequest)

```powershell
(Invoke-WebRequest -Uri "http://localhost:3000/api/debug/env" -Method GET).Content
```

#### Opción B: Usando curl.exe (si está disponible)

```powershell
curl.exe http://localhost:3000/api/debug/env
```

#### Opción C: Usando navegador

Abrir en el navegador:
```
http://localhost:3000/api/debug/env
```

---

### Paso 5: Resultado Esperado

#### ✅ Si funciona (HTTP 200):

**Respuesta JSON:**
```json
{
  "ok": true,
  "hasAdminKey": true,
  "adminKeyLength": 20,
  "nodeEnv": "development",
  "cwd": "C:\\mesaia"
}
```

#### ❌ Si falla (HTTP 404):

**Respuesta:**
```
Invoke-WebRequest: The remote server returned an error: (404) Not Found.
```

---

## 🔍 Si Falla: Cómo Ver Logs Exactos

### Opción 1: Ver logs en la terminal del servidor

En la terminal donde corre `npm run dev`, verás:
```
GET /api/debug/env 404 in 123ms
```

### Opción 2: Ver logs detallados con modo verbose

Detener el servidor y levantar con logs:
```powershell
# Detener
taskkill /IM node.exe /F

# Levantar con logs detallados
$env:NODE_ENV="development"; npm run dev
```

### Opción 3: Verificar que el archivo existe

```powershell
Test-Path "app\api\_debug\env\route.ts"
```
(Debería retornar `True`)

### Opción 4: Ver contenido del archivo

```powershell
Get-Content "app\api\_debug\env\route.ts"
```

### Opción 5: Verificar puerto 3000

```powershell
netstat -ano | findstr :3000
```
(Debería mostrar un proceso Node.js)

### Opción 6: Verificar que no hay conflictos

```powershell
Get-ChildItem -Path "app\api\_debug" -Recurse -File | Select-Object FullName
```

---

## 🐛 Diagnóstico de Problemas Comunes

### Problema 1: 404 Not Found

**Causa probable:** Next.js ignora carpetas con prefijo `_`

**Solución:**
```powershell
# Renombrar carpeta
Move-Item "app\api\_debug" "app\api\debug"

# Reiniciar servidor
taskkill /IM node.exe /F
if (Test-Path .next) { Remove-Item -Recurse -Force .next }
npm run dev

# Probar nueva ruta
(Invoke-WebRequest -Uri "http://localhost:3000/api/debug/env" -Method GET).Content
```

### Problema 2: Puerto 3000 ocupado

**Verificar:**
```powershell
netstat -ano | findstr :3000
```

**Solución:**
```powershell
# Opción A: Matar proceso en puerto 3000
$port = Get-NetTCPConnection -LocalPort 3000 -ErrorAction SilentlyContinue
if ($port) {
    $pid = $port.OwningProcess
    Stop-Process -Id $pid -Force
}

# Opción B: Usar otro puerto
npm run dev -- -p 3001
# Luego probar: http://localhost:3001/api/debug/env
```

### Problema 3: Servidor no inicia

**Verificar errores:**
```powershell
npm run dev 2>&1 | Tee-Object -FilePath "dev-errors.log"
```

**Ver log:**
```powershell
Get-Content "dev-errors.log"
```

### Problema 4: Variables de entorno no cargan

**Verificar .env.local:**
```powershell
Test-Path ".env.local"
```

**Ver contenido (sin valores secretos):**
```powershell
Get-Content ".env.local" | Select-String "ADMIN_API_KEY"
```

---

## 📝 Script Completo (Copy/Paste Todo Junto)

```powershell
# Paso 1: Detener servidor
Write-Host "1. Deteniendo servidor..." -ForegroundColor Yellow
taskkill /IM node.exe /F 2>$null

# Paso 2: Borrar caché
Write-Host "2. Borrando caché .next..." -ForegroundColor Yellow
if (Test-Path .next) { 
    Remove-Item -Recurse -Force .next 
    Write-Host "   ✅ Caché borrado" -ForegroundColor Green
} else {
    Write-Host "   ℹ️  No existe .next" -ForegroundColor Cyan
}

# Paso 3: Verificar archivo existe
Write-Host "3. Verificando archivo..." -ForegroundColor Yellow
if (Test-Path "app\api\_debug\env\route.ts") {
    Write-Host "   ✅ Archivo existe" -ForegroundColor Green
} else {
    Write-Host "   ❌ Archivo NO existe" -ForegroundColor Red
    exit 1
}

# Paso 4: Levantar servidor (en background)
Write-Host "4. Levantando servidor..." -ForegroundColor Yellow
Write-Host "   ⚠️  Abre una NUEVA terminal y ejecuta el Paso 5" -ForegroundColor Cyan
Start-Process powershell -ArgumentList "-NoExit", "-Command", "cd '$PWD'; npm run dev"

# Esperar 5 segundos para que el servidor inicie
Start-Sleep -Seconds 5

# Paso 5: Probar endpoint
Write-Host "5. Probando endpoint..." -ForegroundColor Yellow
try {
    $response = Invoke-WebRequest -Uri "http://localhost:3000/api/debug/env" -Method GET -ErrorAction Stop
    Write-Host "   ✅ HTTP $($response.StatusCode)" -ForegroundColor Green
    Write-Host "   Respuesta:" -ForegroundColor Cyan
    $response.Content | ConvertFrom-Json | ConvertTo-Json -Depth 10
} catch {
    Write-Host "   ❌ Error: $($_.Exception.Message)" -ForegroundColor Red
    if ($_.Exception.Response.StatusCode -eq 404) {
        Write-Host "   💡 Posible causa: Next.js ignora carpetas con prefijo '_'" -ForegroundColor Yellow
        Write-Host "   💡 Solución: Renombrar app\api\_debug a app\api\debug" -ForegroundColor Yellow
    }
}
```

---

## 🎯 Comandos Rápidos (Copy/Paste Individual)

### Detener y Limpiar:
```powershell
taskkill /IM node.exe /F; if (Test-Path .next) { Remove-Item -Recurse -Force .next }
```

### Levantar Servidor:
```powershell
npm run dev
```

### Probar Endpoint:
```powershell
(Invoke-WebRequest -Uri "http://localhost:3000/api/debug/env" -Method GET).Content
```

### Ver Logs del Servidor:
(En la terminal donde corre `npm run dev, verás automáticamente los logs)

---

## ✅ Checklist de Verificación

- [ ] Servidor detenido (`taskkill /IM node.exe /F`)
- [ ] Caché borrado (`Test-Path .next` retorna `False`)
- [ ] Archivo existe (`Test-Path "app\api\_debug\env\route.ts"` retorna `True`)
- [ ] Servidor levantado (`npm run dev` corriendo)
- [ ] Endpoint responde 200 (`Invoke-WebRequest` sin error)
- [ ] JSON contiene `"ok": true`

---

**Fecha**: 2025-01-XX  
**Versión**: 1.0  
**Sistema**: Windows PowerShell

