# Sistema Antifraude Profesional

## Descripción General

El motor antifraude detecta y previene abusos del sistema de mesas, incluyendo:
- Uso malicioso de códigos QR
- Pedidos sin autorización
- Patrones de comportamiento sospechoso
- Intentos de fraude

## Tipos de Eventos Detectados

### 1. Multi-Scan (`multi_scan`)

**Qué detecta**: Mismo token usado desde diferentes direcciones IP simultáneamente.

**Nivel de riesgo**:
- **Medio**: 2 IPs diferentes
- **Alto**: 3+ IPs diferentes

**Acción automática**:
- Si hay 3+ IPs: Acceso denegado
- Si hay 2 IPs: Acceso permitido pero alerta registrada

### 2. Pedidos Sin Autorización (`pedido_sin_autorizacion`)

**Qué detecta**: Pedidos creados sin token válido o con token inválido.

**Nivel de riesgo**:
- **Medio**: Pedido sin token
- **Alto**: Pedido con token inválido o de otra mesa

**Acción automática**: Evento registrado, pedido rechazado

### 3. Tiempo Excesivo Sin Pagar (`tiempo_excesivo_sin_pagar`)

**Qué detecta**: Pedidos que llevan más de X horas sin pagar (default: 2 horas).

**Nivel de riesgo**:
- **Medio**: 1-2 pedidos sin pagar
- **Alto**: 3+ pedidos sin pagar

**Acción automática**: Si hay 3+ pedidos sin pagar, la mesa se bloquea automáticamente

### 4. Patrón Sospechoso (`patron_sospechoso`)

**Qué detecta**: Patrón de "crear pedido y cerrar navegador" repetido.

**Indicadores**:
- Múltiples validaciones de token seguidas de pedidos sin pago
- Patrón repetido en 24 horas

**Nivel de riesgo**: **Alto**

**Acción automática**: Evento registrado, mesa marcada para revisión

### 5. Múltiples Intentos Fallidos (`multiples_intentos_fallidos`)

**Qué detecta**: Múltiples intentos de validar tokens inválidos.

**Nivel de riesgo**: **Medio**

**Acción automática**: Evento registrado para análisis

## Motor de Evaluación de Riesgo

### Puntuación de Riesgo

El sistema calcula una puntuación basada en eventos recientes (últimas 24 horas):

- **Multi-scan**: +5 (medio) o +10 (alto)
- **Pedido sin autorización**: +15
- **Tiempo excesivo sin pagar**: +8
- **Patrón sospechoso**: +12
- **Intentos fallidos**: +10

### Niveles de Riesgo

- **Bajo**: Puntuación < 15
- **Medio**: Puntuación 15-29
- **Alto**: Puntuación 30-49
- **Crítico**: Puntuación ≥ 50

### Recomendaciones Automáticas

- **Bajo**: `NORMAL` - No se requiere acción
- **Medio**: `ALERTAR_ADMIN` - Notificar al administrador
- **Alto**: `MONITOREAR_DE_CERCA` - Monitoreo intensivo
- **Crítico**: `BLOQUEAR_MESA` - Bloqueo automático

## Funciones del Motor Antifraude

### `registrarEvento(mesaId, tipo, nivelRiesgo, detalle)`

Registra un evento de riesgo en la base de datos.

**Parámetros:**
- `mesaId` (number|string): ID de la mesa
- `tipo` (string): Tipo de evento (usar `TIPOS_EVENTO`)
- `nivelRiesgo` (string): Nivel de riesgo (usar `NIVELES_RIESGO`)
- `detalle` (Object): Objeto con detalles del evento

**Ejemplo:**
```javascript
await registrarEvento(
  mesaId,
  TIPOS_EVENTO.MULTI_SCAN,
  NIVELES_RIESGO.ALTO,
  {
    token: "uuid",
    ips_detectadas: ["192.168.1.1", "192.168.1.2"],
    cantidad_ips: 2
  }
);
```

### `evaluarRiesgo(mesaId, horasAtras)`

Evalúa el nivel de riesgo de una mesa basado en eventos recientes.

**Parámetros:**
- `mesaId` (number|string): ID de la mesa
- `horasAtras` (number, opcional): Horas hacia atrás para evaluar (default: 24)

**Retorna:**
```javascript
{
  mesa_id: number,
  puntuacion: 35,
  nivel_riesgo: "alto",
  eventos_totales: 5,
  eventos_por_tipo: {
    multi_scan: 2,
    pedido_sin_autorizacion: 3
  },
  patrones_detectados: {
    multiScan: true,
    pedidosSinPago: false,
    intentosFallidos: false
  },
  recomendacion: "MONITOREAR_DE_CERCA"
}
```

### `bloquearMesa(mesaId, motivo)`

Bloquea una mesa automáticamente o manualmente.

**Parámetros:**
- `mesaId` (number|string): ID de la mesa
- `motivo` (string, opcional): Motivo del bloqueo

**Efectos:**
- Marca `bloqueada: true` en la tabla `mesas`
- Marca `is_active: false`
- Registra evento de tipo `MESA_BLOQUEADA`

### `desbloquearMesa(mesaId, motivo)`

Desbloquea una mesa.

**Parámetros:**
- `mesaId` (number|string): ID de la mesa
- `motivo` (string, opcional): Motivo del desbloqueo

**Efectos:**
- Marca `bloqueada: false` en la tabla `mesas`
- Marca `is_active: true`
- Registra evento de desbloqueo

### `detectarMultiScan(token, ipAddress, minutosAtras)`

Detecta si un token está siendo usado desde múltiples IPs.

**Parámetros:**
- `token` (string): Token a verificar
- `ipAddress` (string): IP actual
- `minutosAtras` (number, opcional): Minutos hacia atrás (default: 5)

**Retorna:**
```javascript
{
  esMultiScan: true,
  cantidadIPs: 3,
  ips: ["192.168.1.1", "192.168.1.2", "192.168.1.3"]
}
```

### `detectarPedidosSinPago(mesaId, horasMaximas)`

Detecta pedidos que llevan mucho tiempo sin pagar.

**Parámetros:**
- `mesaId` (number|string): ID de la mesa
- `horasMaximas` (number, opcional): Horas máximas sin pagar (default: 2)

**Retorna:**
```javascript
{
  detectado: true,
  cantidad: 3,
  totalSinPagar: 45000,
  pedidos: [...]
}
```

### `detectarPatronSospechoso(mesaId)`

Detecta el patrón de "crear pedido y cerrar navegador".

**Parámetros:**
- `mesaId` (number|string): ID de la mesa

**Retorna:**
```javascript
{
  detectado: true,
  cantidad: 2
}
```

## Reglas de Bloqueo Automático

El sistema bloquea automáticamente una mesa cuando:

1. **Riesgo crítico**: Puntuación ≥ 50 en evaluación de riesgo
2. **Múltiples pedidos sin pago**: 3+ pedidos sin pagar por más de 2 horas
3. **Multi-scan extremo**: 3+ IPs diferentes usando el mismo token simultáneamente

## Ajuste de Reglas

Las reglas pueden ajustarse modificando:

### Umbrales de Puntuación

En `lib/antifraude.js`, función `evaluarRiesgo()`:

```javascript
// Ajustar estos valores según necesidades
if (puntuacion >= 50) {
  nivelRiesgo = NIVELES_RIESGO.CRITICO;
} else if (puntuacion >= 30) {
  nivelRiesgo = NIVELES_RIESGO.ALTO;
} else if (puntuacion >= 15) {
  nivelRiesgo = NIVELES_RIESGO.MEDIO;
}
```

### Tiempo Máximo Sin Pagar

En `lib/antifraude.js`, función `detectarPedidosSinPago()`:

```javascript
// Cambiar el default de 2 horas
detectarPedidosSinPago(mesaId, 3); // 3 horas
```

### Cantidad de IPs para Multi-Scan

En `app/api/mesas/validar_token/route.js`:

```javascript
// Cambiar el umbral de 3 IPs
if (multiScan.cantidadIPs >= 3) { // Ajustar este número
  accesoPermitido = false;
}
```

## Dashboard de Seguridad

El dashboard `/dashboard/seguridad/eventos` permite:

- **Ver todos los eventos**: Filtrados por tipo, mesa, nivel de riesgo, fecha
- **Exportar a CSV**: Para análisis externo
- **Ver detalles completos**: JSON de cada evento expandible
- **Monitoreo en tiempo real**: Actualización automática

## Integración con Otros Sistemas

### Stock Inteligente

El sistema antifraude se integra con el stock:
- Detecta pedidos que consumen stock pero no se pagan
- Previene abuso del sistema de stock

### Realtime Notificaciones

Los eventos de riesgo se pueden enviar como notificaciones:
- Alertas en tiempo real a administradores
- Notificaciones cuando una mesa se bloquea

### Pagos Mixtos

El sistema valida tokens antes de procesar pagos:
- Previene pagos fraudulentos
- Asegura que el pago corresponde a la mesa correcta

## Mejores Prácticas

1. **Revisar eventos diariamente**: Usar el dashboard de seguridad
2. **Ajustar reglas según el negocio**: No todos los restaurantes tienen el mismo riesgo
3. **Monitorear mesas de alto riesgo**: Revisar manualmente antes de bloquear
4. **Documentar desbloqueos**: Siempre registrar el motivo al desbloquear
5. **Exportar reportes**: Usar CSV para análisis histórico

## Troubleshooting

### Falsos Positivos

**Problema**: Mesa bloqueada incorrectamente

**Solución**:
1. Revisar eventos en el dashboard
2. Evaluar si el bloqueo fue justificado
3. Desbloquear manualmente si es necesario
4. Ajustar reglas si es un patrón recurrente

### No Detecta Abusos

**Problema**: El sistema no detecta comportamientos sospechosos

**Solución**:
1. Verificar que los eventos se están registrando
2. Revisar los umbrales de puntuación
3. Ajustar reglas para ser más estrictas
4. Revisar logs del servidor

### Performance

**Problema**: El sistema es lento al evaluar riesgo

**Solución**:
1. Limitar el tiempo de evaluación (usar menos horas)
2. Indexar la tabla `eventos_riesgo` por `mesa_id` y `created_at`
3. Cachear evaluaciones recientes













