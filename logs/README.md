# Sistema de Logging y Auditoría - MESA IA

Este directorio contiene los archivos de log generados por el sistema de logging avanzado de MESA IA.

## 📁 Estructura de Archivos

Los logs se organizan automáticamente por tipo y fecha:

### Archivos de Log

- **`error-YYYY-MM-DD.log`**: Solo errores (nivel `error`)
  - Se mantienen por 30 días
  - Tamaño máximo: 20MB por archivo
  - **Ubicación de eventos críticos**: Aquí encontrarás todos los errores del sistema

- **`combined-YYYY-MM-DD.log`**: Todos los niveles de log (error, warn, info, http, debug)
  - Se mantienen por 14 días
  - Tamaño máximo: 20MB por archivo
  - **Vista completa**: Todos los eventos del día

- **`http-YYYY-MM-DD.log`**: Solo logs HTTP (requests a la API)
  - Se mantienen por 7 días
  - Tamaño máximo: 20MB por archivo
  - **Trazabilidad de requests**: Todas las peticiones HTTP

- **`exceptions-YYYY-MM-DD.log`**: Excepciones no capturadas
  - Se mantienen por 30 días
  - Tamaño máximo: 20MB por archivo
  - **Errores críticos**: Errores que no fueron manejados correctamente

- **`rejections-YYYY-MM-DD.log`**: Promesas rechazadas no manejadas
  - Se mantienen por 30 días
  - Tamaño máximo: 20MB por archivo
  - **Errores asíncronos**: Errores en operaciones asíncronas

## 🔍 Cómo Buscar Eventos Críticos

### 1. Errores del Sistema

```bash
# Ver errores del día actual
cat logs/error-$(date +%Y-%m-%d).log | jq '.'

# Buscar errores específicos
grep -i "payment" logs/error-*.log | jq '.'

# Ver últimos 10 errores
tail -n 10 logs/error-*.log | jq '.'
```

### 2. Eventos de Seguridad

Los eventos de seguridad se registran con severidad `high` o `critical`:

```bash
# Buscar eventos de seguridad
grep -i "security_alert\|access_denied\|rate_limit" logs/combined-*.log | jq '.'

# Ver eventos críticos
grep '"severity":"critical"' logs/combined-*.log | jq '.'
```

### 3. Errores No Manejados

```bash
# Ver excepciones no capturadas
cat logs/exceptions-$(date +%Y-%m-%d).log | jq '.'

# Ver promesas rechazadas
cat logs/rejections-$(date +%Y-%m-%d).log | jq '.'
```

### 4. Trazabilidad de Requests

```bash
# Ver todos los requests del día
cat logs/http-$(date +%Y-%m-%d).log | jq '.'

# Buscar requests a un endpoint específico
grep "/api/pedidos" logs/http-*.log | jq '.'
```

## 📊 Formato de los Logs

Todos los logs están en formato JSON para facilitar el análisis:

```json
{
  "timestamp": "2025-01-15 14:30:45.123",
  "level": "error",
  "message": "Error creando pedido",
  "service": "mesaia",
  "environment": "production",
  "metadata": {
    "ip": "192.168.1.1",
    "user_id": "abc123",
    "restaurant_id": "xyz789",
    "error": "Stock insuficiente"
  }
}
```

## 🔐 Protección de Información Sensible

El sistema **automáticamente filtra** información sensible antes de escribir en los logs:

- Contraseñas
- Tokens
- API Keys
- Secrets
- Authorization headers
- Cookies
- Service role keys

Estos valores aparecen como `[REDACTED]` en los logs.

## 📈 Auditoría en Supabase

Además de los archivos de log locales, todos los eventos importantes se registran en la tabla `audit_logs` de Supabase:

- **Acceso**: Dashboard en `/admin/audit`
- **Filtros**: Por usuario, acción, severidad
- **Retención**: Configurada en Supabase (recomendado: 90 días)

### Eventos Auditados

- ✅ Login/Logout
- ✅ Creación/Actualización de pedidos
- ✅ Creación/Actualización de pagos
- ✅ Creación/Actualización de reservas
- ✅ Acciones administrativas
- ✅ Accesos denegados
- ✅ Alertas de seguridad
- ✅ Errores críticos

## 🛠️ Mantenimiento

### Rotación Automática

Los archivos se rotan automáticamente:
- **Diariamente**: Se crea un nuevo archivo cada día
- **Por tamaño**: Si un archivo supera 20MB, se crea uno nuevo
- **Limpieza**: Los archivos antiguos se eliminan automáticamente según la política de retención

### Limpieza Manual (si es necesario)

```bash
# Eliminar logs de más de 30 días (ejemplo)
find logs/ -name "*.log" -mtime +30 -delete
```

## 📝 Niveles de Log

1. **error**: Errores que requieren atención inmediata
2. **warn**: Advertencias que pueden indicar problemas
3. **info**: Información general del sistema
4. **http**: Requests HTTP a la API
5. **debug**: Información detallada (solo en desarrollo)

## 🚨 Alertas Críticas

Los siguientes eventos se consideran críticos y requieren atención inmediata:

- Errores 500 en endpoints críticos
- Múltiples accesos denegados desde la misma IP
- Rate limits excedidos consistentemente
- Errores en pagos
- Errores en creación de pedidos
- Excepciones no capturadas

## 📞 Soporte

Si encuentras errores críticos o necesitas ayuda:

1. Revisa los logs en este directorio
2. Consulta el dashboard de auditoría en `/admin/audit`
3. Revisa los logs de Supabase en la tabla `audit_logs`

---

**Última actualización**: 2025-01-15
**Versión del sistema de logging**: 1.0.0

