# Sistema de Notificaciones en Tiempo Real - MESA IA

## Visión General

El sistema de notificaciones en tiempo real permite que diferentes roles del restaurante (cocina, meseros, administradores) reciban actualizaciones instantáneas sobre eventos importantes del sistema usando Supabase Realtime.

## Arquitectura

### Canal de Realtime

**Nombre del canal:** `mesa_ia_realtime`

Este es un canal broadcast de Supabase que permite enviar mensajes a todos los clientes suscritos sin necesidad de cambios en la base de datos.

### Componentes

1. **`/lib/realtime.js`**: Funciones utilitarias para conectar y suscribirse a canales
2. **Endpoints API**: Envían eventos cuando ocurren acciones importantes
3. **Páginas de notificaciones**: Clientes que escuchan y muestran eventos en tiempo real

## Tipos de Eventos

El sistema define los siguientes tipos de eventos:

| Evento | Descripción | Quién lo escucha |
|--------|-------------|------------------|
| `pedido_nuevo` | Se creó un nuevo pedido | Cocina, Mesero, Admin |
| `pedido_listo` | Un pedido está listo para servir | Cocina, Mesero, Admin |
| `pago_confirmado` | Se confirmó un pago | Mesero, Admin |
| `reserva_confirmada` | Se confirmó una reserva | Admin |
| `mesa_libre_auto` | Una mesa fue liberada automáticamente | Mesero, Admin |

## Endpoints que Envían Eventos

### 1. Crear Pedido
**Endpoint:** `POST /api/pedidos`

**Evento:** `pedido_nuevo`

**Payload:**
```json
{
  "pedido_id": "uuid",
  "restaurant_id": "uuid",
  "mesa_id": "uuid",
  "mesa_nombre": "Mesa 5",
  "total_clp": 15000,
  "items_count": 3,
  "created_at": "2024-01-15T10:30:00Z"
}
```

### 2. Marcar Pedido como Listo
**Endpoint:** `POST /api/pedidos/marcar_listo`

**Evento:** `pedido_listo`

**Payload:**
```json
{
  "pedido_id": "uuid",
  "restaurant_id": "uuid",
  "mesa_id": "uuid",
  "mesa_nombre": "Mesa 5",
  "total_clp": 15000,
  "ready_at": "2024-01-15T10:45:00Z"
}
```

### 3. Confirmar Pago
**Endpoint:** `POST /api/pagos/confirmacion`

**Evento:** `pago_confirmado`

**Payload:**
```json
{
  "pedido_id": "uuid",
  "restaurant_id": "uuid",
  "mesa_id": "uuid",
  "mesa_nombre": "Mesa 5",
  "monto_pagado": 15000,
  "propina": 1500,
  "total_pagado": 16500,
  "pendiente": 0,
  "esta_completamente_pagado": true,
  "flow_order": "flow_order_id",
  "confirmed_at": "2024-01-15T11:00:00Z"
}
```

### 4. Confirmar Reserva
**Endpoint:** `POST /api/reservas/confirmar`

**Evento:** `reserva_confirmada`

**Payload:**
```json
{
  "mesa_id": "uuid",
  "restaurant_id": "uuid",
  "mesa_nombre": "Mesa 5",
  "cliente_nombre": "Juan Pérez",
  "reserva_hora": "20:00",
  "reserva_monto": 5000,
  "confirmed_at": "2024-01-15T12:00:00Z"
}
```

### 5. Liberar Mesa Automáticamente
**Endpoint:** `POST /api/mesas/liberar_auto`

**Evento:** `mesa_libre_auto`

**Payload:**
```json
{
  "mesa_id": "uuid",
  "restaurant_id": "uuid",
  "mesa_nombre": "Mesa 5",
  "liberada_at": "2024-01-15T13:00:00Z"
}
```

## Uso en el Frontend

### Suscribirse a Eventos

```javascript
import { subscribeToChannel, REALTIME_CHANNEL, EVENT_TYPES } from '@/lib/realtime';

const channel = subscribeToChannel(REALTIME_CHANNEL, {
  onBroadcast: (payload) => {
    const { event, payload: eventPayload } = payload;
    
    if (event === EVENT_TYPES.PEDIDO_NUEVO) {
      // Manejar nuevo pedido
      console.log('Nuevo pedido:', eventPayload);
    }
  }
});
```

### Enviar Eventos desde el Backend

```javascript
import { sendRealtimeEvent, EVENT_TYPES } from '@/lib/realtime';
import { supabaseServer } from '@/lib/supabaseClient';

const supabase = supabaseServer();

await sendRealtimeEvent(supabase, EVENT_TYPES.PEDIDO_NUEVO, {
  pedido_id: pedido.id,
  restaurant_id: restaurantId,
  // ... más datos
});
```

## Páginas de Notificaciones

### Cocina (`/notificaciones/cocina`)
- Escucha: `pedido_nuevo`, `pedido_listo`
- Muestra notificaciones visuales con sonido
- Auto-elimina notificaciones después de 30 segundos

### Mesero (`/notificaciones/mesero`)
- Escucha: `pedido_nuevo`, `pago_confirmado`, `mesa_libre_auto`
- Muestra información relevante para servicio de mesa
- Notifica sobre pagos y mesas disponibles

### Administrador (`/notificaciones/admin`)
- Escucha: **TODOS** los eventos
- Muestra panel de notificaciones en vivo
- Incluye log completo de eventos con detalles JSON

## Seguridad

### Middleware de Protección

Las rutas `/notificaciones/*` están protegidas por middleware que debería:

1. Verificar autenticación del usuario
2. Validar que el usuario tiene un rol válido (owner, manager, staff)
3. Verificar que el usuario pertenece al restaurante correcto

**Nota:** El middleware actual es básico y permite acceso en desarrollo. En producción, debe implementarse verificación real de autenticación.

### Prevención de Acceso Externo

- El canal `mesa_ia_realtime` es interno del sistema
- Solo usuarios autenticados con roles del restaurante pueden suscribirse
- Los eventos no contienen información sensible de clientes

## Configuración de Supabase

Para que el sistema funcione, en Supabase debes:

1. **Habilitar Realtime** en el proyecto
2. **Activar Broadcast** para el canal `mesa_ia_realtime`
3. **Activar Presence** (opcional, para ver quién está conectado)
4. **Configurar políticas RLS** si es necesario (aunque este canal no usa tablas directamente)

### Pasos en Supabase Dashboard

1. Ve a **Database** → **Replication**
2. Activa **Broadcast** y **Presence**
3. El canal se crea automáticamente cuando se usa por primera vez

## Ejemplos de Payload

### Pedido Nuevo
```json
{
  "pedido_id": "123e4567-e89b-12d3-a456-426614174000",
  "restaurant_id": "123e4567-e89b-12d3-a456-426614174001",
  "mesa_id": "123e4567-e89b-12d3-a456-426614174002",
  "mesa_nombre": "Mesa 5",
  "total_clp": 25000,
  "items_count": 4,
  "created_at": "2024-01-15T14:30:00.000Z"
}
```

### Pago Confirmado
```json
{
  "pedido_id": "123e4567-e89b-12d3-a456-426614174000",
  "restaurant_id": "123e4567-e89b-12d3-a456-426614174001",
  "mesa_id": "123e4567-e89b-12d3-a456-426614174002",
  "mesa_nombre": "Mesa 5",
  "monto_pagado": 25000,
  "propina": 2500,
  "total_pagado": 27500,
  "pendiente": 0,
  "esta_completamente_pagado": true,
  "flow_order": "FLOW123456",
  "confirmed_at": "2024-01-15T14:35:00.000Z"
}
```

## Troubleshooting

### No se reciben eventos

1. Verificar que Realtime está habilitado en Supabase
2. Verificar que el canal está correctamente suscrito
3. Revisar la consola del navegador para errores
4. Verificar que los endpoints están enviando eventos correctamente

### Sonido no funciona

- El sonido usa Web Audio API
- Algunos navegadores requieren interacción del usuario antes de reproducir audio
- Verificar permisos del navegador

### Notificaciones no se eliminan

- Las notificaciones se eliminan automáticamente después de 30 segundos
- También se pueden eliminar manualmente si se implementa esa funcionalidad

## Mejoras Futuras

1. **Persistencia**: Guardar notificaciones en base de datos para historial
2. **Filtros**: Permitir filtrar notificaciones por tipo o restaurante
3. **Prioridades**: Asignar prioridades a diferentes tipos de eventos
4. **Notificaciones Push**: Integrar con notificaciones del navegador
5. **Múltiples Restaurantes**: Soporte para usuarios que gestionan varios restaurantes

## Referencias

- [Supabase Realtime Documentation](https://supabase.com/docs/guides/realtime)
- [Supabase Broadcast Channels](https://supabase.com/docs/guides/realtime/broadcast)
- [Web Audio API](https://developer.mozilla.org/en-US/docs/Web/API/Web_Audio_API)

