# Sistema de Monitoreo y Alertas - MESA IA

## 📋 Descripción

Sistema completo de monitoreo, alertas automáticas y detección de anomalías para MESA IA.

## 🏗️ Arquitectura

El sistema está compuesto por 4 módulos principales:

### 1. `alertManager.ts`
Gestiona todas las alertas del sistema:
- Crea alertas con diferentes severidades (info, warn, error, critical)
- Envía emails automáticos para alertas críticas
- Registra alertas en la base de datos (`system_alerts`)
- Integra con el sistema de logging

### 2. `anomalyDetector.ts`
Detecta patrones anómalos usando:
- Ventanas deslizantes (sliding window)
- Conteo y thresholds configurables
- Aprendizaje temporal básico

**Detecta:**
- Aumento súbito de errores 500
- Fallos repetidos en pagos
- Usuario haciendo +20 peticiones en 1 minuto
- Cambios anormales en respuesta del modelo IA
- Intentos de SQL Injection o payloads sospechosos

### 3. `emailAlerts.ts`
Envía alertas automáticas por correo electrónico usando nodemailer.

### 4. `healthMonitor.ts`
Verifica el estado de salud del sistema cada 60 segundos:
- Latencia del backend
- Estado de la DB
- Estado del API del modelo IA
- Estado del sistema de pagos
- Disponibilidad del sistema de QR

## 🚀 Configuración

### Variables de Entorno Requeridas

```env
# Email para alertas
ALERT_EMAIL=tu-email@gmail.com
ALERT_EMAIL_PASSWORD=tu-contraseña-app
ALERT_EMAIL_TO=admin@mesaia.com,dev@mesaia.com
ALERT_EMAIL_HOST=smtp.gmail.com
ALERT_EMAIL_PORT=587
ALERT_EMAIL_SECURE=false

# Severidad mínima para enviar email (info, warn, error, critical)
ALERT_MIN_SEVERITY=error
```

### Base de Datos

Ejecutar el script SQL para crear la tabla `system_alerts`:

```bash
# En Supabase SQL Editor
docs/sql/system_alerts.sql
```

## 📦 Instalación

```bash
npm install
```

El sistema ya incluye `nodemailer` y `@types/nodemailer` en `package.json`.

## 🔧 Uso

### Inicialización Automática

El sistema se inicializa automáticamente cuando se importa el módulo. Para iniciarlo manualmente:

```typescript
import { initializeMonitoring } from '@/monitoring';

// Inicializar monitoreo
initializeMonitoring();
```

### Crear una Alerta

```typescript
import { createAlert } from '@/monitoring/alertManager';

await createAlert({
  type: 'error_500',
  severity: 'error',
  message: 'Error al procesar pedido',
  detail: {
    pedido_id: 123,
    error: 'Database connection failed',
  },
  restaurant_id: 'uuid-del-restaurante',
});
```

### Detectar Anomalías

```typescript
import { detectError500Spike, detectPaymentFailures } from '@/monitoring/anomalyDetector';

// Detectar spike de errores 500
await detectError500Spike('/api/pedidos', 'restaurant-id');

// Detectar fallos de pago
await detectPaymentFailures('restaurant-id', 'user-id');
```

### Health Checks

```typescript
import { runHealthChecks } from '@/monitoring/healthMonitor';

const health = await runHealthChecks();
console.log(health.overall); // 'healthy' | 'degraded' | 'down'
```

## 🌐 Endpoints API

### GET `/api/admin/alerts`
Obtiene las últimas 300 alertas del sistema.

**Headers:**
```
x-api-key: ADMIN_API_KEY
```

**Response:**
```json
{
  "alerts": [...],
  "count": 150
}
```

### POST `/api/admin/alerts/[alertId]/resolve`
Marca una alerta como resuelta.

**Headers:**
```
x-api-key: ADMIN_API_KEY
```

## 🖥️ Interfaz de Administración

Acceder a `/app/admin/alerts` para ver:
- Últimas 300 alertas
- Filtro por severidad
- Filtro por tipo
- Botón "Marcar como resuelta"
- Estadísticas rápidas

## 🔗 Integración con Endpoints

El sistema está integrado automáticamente en:
- `lib/apiLogger.ts` - Todos los endpoints que usan `withLogging`
- `app/api/pagos/crear/route.js` - Detección de fallos de pago

Para integrar en otros endpoints:

```typescript
import { createAlert } from '@/monitoring/alertManager';
import { detectError500Spike } from '@/monitoring/anomalyDetector';

try {
  // Tu código aquí
} catch (error) {
  // Detectar anomalías
  await detectError500Spike('/api/tu-endpoint');
  
  // Crear alerta
  await createAlert({
    type: 'error_500',
    severity: 'error',
    message: 'Error en endpoint',
    detail: { error: error.message },
  });
}
```

## 📊 Tipos de Alertas

- `error_500` - Errores 500 del servidor
- `payment_failure` - Fallos en pagos
- `rate_limit` - Usuario excedió límite de peticiones
- `sql_injection` - Intento de SQL Injection
- `anomaly_detected` - Anomalía genérica detectada
- `health_check_failed` - Componente del sistema caído
- `database_error` - Error en base de datos
- `api_timeout` - Timeout en API externa
- `ia_model_error` - Error en modelo de IA
- `qr_system_error` - Error en sistema de QR
- `stock_alert` - Alerta de stock
- `security_breach` - Brecha de seguridad

## ⚙️ Configuración de Thresholds

Los thresholds están definidos en `anomalyDetector.ts`:

```typescript
const ANOMALY_THRESHOLDS = {
  ERROR_500_THRESHOLD: 10,        // 10 errores en 5 minutos
  PAYMENT_FAILURE_THRESHOLD: 5,   // 5 fallos en 10 minutos
  RATE_LIMIT_THRESHOLD: 20,      // 20 peticiones en 1 minuto
  IA_ERROR_RATE_THRESHOLD: 0.3,  // 30% de errores
};
```

## 📝 Notas Importantes

1. **Email**: El sistema usa nodemailer. Para Gmail, necesitas una "Contraseña de aplicación" en lugar de tu contraseña normal.

2. **Base de Datos**: Asegúrate de ejecutar el script SQL antes de usar el sistema.

3. **Performance**: El health monitor se ejecuta cada 60 segundos. Ajusta según tus necesidades.

4. **Seguridad**: Las alertas se sanitizan automáticamente para evitar exponer información sensible.

5. **RLS**: La tabla `system_alerts` tiene RLS habilitado. Ajusta las políticas según tus necesidades.

## 🐛 Troubleshooting

### Las alertas no se envían por email
- Verifica que `ALERT_EMAIL`, `ALERT_EMAIL_PASSWORD` y `ALERT_EMAIL_TO` estén configuradas
- Verifica que `ALERT_MIN_SEVERITY` sea menor o igual a la severidad de la alerta
- Revisa los logs para ver errores de nodemailer

### El health monitor no funciona
- Verifica que el sistema se haya inicializado correctamente
- Revisa los logs para ver errores específicos

### Las alertas no se guardan en la base de datos
- Verifica que la tabla `system_alerts` exista
- Verifica que `SUPABASE_SERVICE_ROLE_KEY` esté configurada
- Revisa los logs para ver errores de Supabase

