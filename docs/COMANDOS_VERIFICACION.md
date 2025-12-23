# Comandos Exactos para Verificar el Fix (PowerShell)

## 🚀 Pasos Rápidos (Copy/Paste)

### 1. Detener Servidor
```powershell
taskkill /IM node.exe /F
```

### 2. Borrar Caché
```powershell
if (Test-Path .next) { Remove-Item -Recurse -Force .next }
```

### 3. Levantar Servidor
```powershell
npm run dev
```
**⚠️ Dejar esta terminal abierta. Abrir nueva terminal para paso 4.**

### 4. Probar Endpoint

#### Opción A: PowerShell (Invoke-WebRequest)
```powershell
(Invoke-WebRequest -Uri "http://localhost:3000/api/debug/env" -Method GET).Content
```

#### Opción B: curl.exe
```powershell
curl.exe http://localhost:3000/api/debug/env
```

#### Opción C: Navegador
```
http://localhost:3000/api/debug/env
```

---

## ✅ Resultado Esperado

```json
{
  "ok": true,
  "hasAdminKey": true,
  "adminKeyLength": 20,
  "nodeEnv": "development",
  "cwd": "C:\\mesaia"
}
```

---

## 🔍 Si Falla: Ver Logs

### Ver logs en terminal del servidor
(En la terminal donde corre `npm run dev`)

### Verificar archivo existe
```powershell
Test-Path "app\api\_debug\env\route.ts"
```

### Ver contenido del archivo
```powershell
Get-Content "app\api\_debug\env\route.ts"
```

### Verificar puerto 3000
```powershell
netstat -ano | findstr :3000
```

---

## 🐛 Si Da 404: Solución

**Causa:** Next.js ignora carpetas con prefijo `_`

**Solución:**
```powershell
# Renombrar carpeta
Move-Item "app\api\_debug" "app\api\debug"

# Reiniciar
taskkill /IM node.exe /F
if (Test-Path .next) { Remove-Item -Recurse -Force .next }
npm run dev

# Probar nueva ruta
(Invoke-WebRequest -Uri "http://localhost:3000/api/debug/env" -Method GET).Content
```

---

## 📋 Todo en Uno (Script Completo)

```powershell
# Detener y limpiar
taskkill /IM node.exe /F
if (Test-Path .next) { Remove-Item -Recurse -Force .next }

# Verificar archivo
Test-Path "app\api\_debug\env\route.ts"

# Levantar servidor (en nueva terminal)
# npm run dev

# Probar endpoint (en otra terminal)
(Invoke-WebRequest -Uri "http://localhost:3000/api/debug/env" -Method GET).Content
```

