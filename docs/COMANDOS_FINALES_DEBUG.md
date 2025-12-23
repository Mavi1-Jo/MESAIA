# Comandos Finales para Probar /api/debug/env

## 🚀 Pasos Exactos en PowerShell (Copy/Paste)

### Paso 1: Detener Servidor Node.js
```powershell
taskkill /IM node.exe /F
```

### Paso 2: Borrar Caché de Next.js
```powershell
if (Test-Path .next) { Remove-Item -Recurse -Force .next }
```

### Paso 3: Levantar Servidor de Desarrollo
```powershell
npm run dev
```
**⚠️ IMPORTANTE:** Dejar esta terminal abierta. Abrir **nueva terminal** para paso 4.

### Paso 4: Probar Endpoint (en nueva terminal)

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

## 📋 Todo en Uno (Script Completo)

```powershell
# Detener y limpiar
taskkill /IM node.exe /F
if (Test-Path .next) { Remove-Item -Recurse -Force .next }

# Verificar archivo existe
Test-Path "app\api\debug\env\route.ts"

# Levantar servidor (en nueva terminal después)
# npm run dev

# Probar endpoint (en otra terminal)
(Invoke-WebRequest -Uri "http://localhost:3000/api/debug/env" -Method GET).Content
```

---

**Estado**: ✅ Endpoint listo en `/api/debug/env`



