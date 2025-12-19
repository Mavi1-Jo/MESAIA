# Implementación Fase 3 - Paso 16: Sistema de IA Conversacional

## ✅ Archivos Creados

### 1. Contexto y System Prompt
- **`ai/context/getContextForUser.ts`**
  - Obtiene el rol del usuario (customer, waiter, admin, kitchen)
  - Obtiene información del restaurante
  - Obtiene menú actualizado
  - Obtiene conversación de contexto (últimos 20 mensajes)
  - Construye un "system prompt" dinámico según el rol y contexto

### 2. Memoria (Almacenamiento de Mensajes)
- **`ai/memory/storeMessage.ts`**
  - Guarda cada mensaje en Supabase (tabla `conversation_messages`)
  - Crea o obtiene conversaciones existentes (tabla `conversations`)
  - Maneja la persistencia de mensajes de usuario y asistente

- **`ai/memory/loadMessages.ts`**
  - Recupera histórico de mensajes para darle memoria a la IA
  - Soporta carga completa o mensajes recientes (últimos N)

### 3. Auditoría
- **`ai/auditing/logEvent.ts`**
  - Recibe input y output de cada interacción
  - Guarda en `ia_audit_log` con metadata completa
  - Registra tokens usados, tiempo de respuesta, modelo utilizado

### 4. API Route Principal
- **`app/api/ia/chat/route.ts`**
  - Verifica autenticación (opcional para clientes, requerido para staff)
  - Verifica permisos según `protectRoute()` y rol del usuario
  - Crea conversation si no existe
  - Guarda message del usuario
  - Llama al modelo de OpenAI (gpt-4o-mini por defecto, configurable)
  - Crea la respuesta del asistente con streaming real-time
  - Guarda respuesta en `conversation_messages`
  - Guarda auditoría en `ia_audit_log`
  - Retorna respuesta en formato Server-Sent Events (SSE) para streaming

### 5. Hook de Frontend
- **`hooks/useMesaIA.ts`**
  - Hook React para interactuar con la IA
  - Permite iniciar conversación
  - Envía mensajes
  - Recibe mensajes en streaming real-time
  - Maneja loading states
  - Maneja errores
  - Gestiona el estado de la conversación

### 6. Página de Prueba
- **`app/mesa-ia-test/page.tsx`**
  - Página temporal para probar el sistema
  - Input de texto para mensajes
  - Botón enviar
  - Listado de mensajes con UI moderna
  - Soporte de streaming real-time
  - Configuración de restaurant_id y table_id

## 🔒 Reglas de Seguridad Implementadas

1. **Clientes (customer)**: Solo pueden acceder a su mesa
   - Se valida que `table_id` pertenezca al `restaurant_id` correcto
   - No pueden ver conversaciones de otras mesas

2. **Admin**: Pueden ver todas las conversaciones del restaurante
   - Requieren autenticación
   - Acceso completo a datos del restaurante

3. **Kitchen/Waiter**: Acceso limitado a su restaurante
   - Requieren autenticación
   - Solo ven datos de su restaurante

4. **Protección de datos privados**:
   - La IA nunca entrega información privada entre mesas
   - Validación de permisos en cada request

5. **Modificación de pedidos**:
   - La IA no puede modificar pedidos sin permiso válido
   - Se indica al cliente que debe usar el carrito o contactar mesero

## 📝 System Prompt Maestro

El system prompt se construye dinámicamente en `buildSystemPrompt()` e incluye:

- Información del restaurante (nombre, descripción, dirección)
- Rol del usuario y contexto específico según el rol
- Menú completo disponible (organizado por categorías)
- Conversación reciente (últimos 20 mensajes)
- Instrucciones de comportamiento:
  - Tono amable y profesional
  - Responde en español
  - No inventar información
  - Protección de datos privados

## 🚀 Configuración Requerida

### Variables de Entorno

Asegúrate de tener en tu `.env.local`:

```env
OPENAI_API_KEY=sk-...
OPENAI_MODEL=gpt-4o-mini  # Opcional, por defecto usa gpt-4o-mini
NEXT_PUBLIC_SUPABASE_URL=...
NEXT_PUBLIC_SUPABASE_ANON_KEY=...
SUPABASE_SERVICE_ROLE_KEY=...  # Para operaciones administrativas
```

### Dependencias Instaladas

- `openai` - Cliente oficial de OpenAI para Node.js

## 📋 Scripts SQL Adicionales para Supabase

Si las tablas no existen o necesitas verificar su estructura, ejecuta estos scripts en Supabase SQL Editor:

### 1. Tabla `conversations`

```sql
CREATE TABLE IF NOT EXISTS public.conversations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  restaurant_id uuid NOT NULL REFERENCES public.restaurants(id) ON DELETE CASCADE,
  table_id uuid REFERENCES public.tables(id) ON DELETE SET NULL,
  user_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  started_at timestamptz NOT NULL DEFAULT now(),
  closed_at timestamptz,
  metadata jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_conversations_restaurant 
  ON public.conversations(restaurant_id);
CREATE INDEX IF NOT EXISTS idx_conversations_table 
  ON public.conversations(table_id);
CREATE INDEX IF NOT EXISTS idx_conversations_user 
  ON public.conversations(user_id);
CREATE INDEX IF NOT EXISTS idx_conversations_active 
  ON public.conversations(restaurant_id) WHERE closed_at IS NULL;
```

### 2. Tabla `conversation_messages`

```sql
CREATE TABLE IF NOT EXISTS public.conversation_messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  conversation_id uuid NOT NULL REFERENCES public.conversations(id) ON DELETE CASCADE,
  role text NOT NULL CHECK (role IN ('user', 'assistant')),
  content text NOT NULL,
  metadata jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_conversation_messages_conversation 
  ON public.conversation_messages(conversation_id);
CREATE INDEX IF NOT EXISTS idx_conversation_messages_created 
  ON public.conversation_messages(conversation_id, created_at);
```

### 3. Tabla `ia_audit_log`

```sql
CREATE TABLE IF NOT EXISTS public.ia_audit_log (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  conversation_id uuid REFERENCES public.conversations(id) ON DELETE SET NULL,
  user_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  restaurant_id uuid NOT NULL REFERENCES public.restaurants(id) ON DELETE CASCADE,
  table_id uuid REFERENCES public.tables(id) ON DELETE SET NULL,
  input_text text NOT NULL,
  output_text text NOT NULL,
  model_used text NOT NULL,
  tokens_used integer,
  response_time_ms integer,
  metadata jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_ia_audit_log_restaurant 
  ON public.ia_audit_log(restaurant_id);
CREATE INDEX IF NOT EXISTS idx_ia_audit_log_conversation 
  ON public.ia_audit_log(conversation_id);
CREATE INDEX IF NOT EXISTS idx_ia_audit_log_created 
  ON public.ia_audit_log(created_at DESC);
```

### 4. Row Level Security (RLS) - Recomendado

```sql
-- Habilitar RLS
ALTER TABLE public.conversations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.conversation_messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ia_audit_log ENABLE ROW LEVEL SECURITY;

-- Política para conversations: usuarios solo ven conversaciones de su restaurante
CREATE POLICY "conversations_restaurant_access" ON public.conversations
  FOR SELECT
  USING (
    restaurant_id IN (
      SELECT restaurant_id 
      FROM public.restaurant_users 
      WHERE user_email = (SELECT email FROM auth.users WHERE id = auth.uid())
    )
    OR table_id IN (
      SELECT id FROM public.tables WHERE restaurant_id = conversations.restaurant_id
    )
  );

-- Política para conversation_messages: acceso basado en conversation
CREATE POLICY "messages_conversation_access" ON public.conversation_messages
  FOR SELECT
  USING (
    conversation_id IN (
      SELECT id FROM public.conversations WHERE 
        restaurant_id IN (
          SELECT restaurant_id 
          FROM public.restaurant_users 
          WHERE user_email = (SELECT email FROM auth.users WHERE id = auth.uid())
        )
        OR table_id IN (
          SELECT id FROM public.tables WHERE restaurant_id = conversations.restaurant_id
        )
    )
  );

-- Política para ia_audit_log: solo admins del restaurante
CREATE POLICY "audit_log_admin_access" ON public.ia_audit_log
  FOR SELECT
  USING (
    restaurant_id IN (
      SELECT restaurant_id 
      FROM public.restaurant_users 
      WHERE user_email = (SELECT email FROM auth.users WHERE id = auth.uid())
      AND role IN ('owner', 'manager')
    )
  );
```

## 🧪 Cómo Probar

1. **Inicia el servidor de desarrollo**:
   ```bash
   npm run dev
   ```

2. **Accede a la página de prueba**:
   ```
   http://localhost:3000/mesa-ia-test
   ```

3. **Configura los parámetros**:
   - Ingresa el `restaurant_id` (UUID del restaurante)
   - Opcionalmente ingresa el `table_id` (UUID de la mesa)

4. **Envía un mensaje**:
   - Escribe un mensaje en el input
   - Presiona "Enviar"
   - Observa la respuesta en tiempo real (streaming)

## 📊 Estructura de Datos

### Flujo de una Conversación

1. Cliente/envía mensaje → `POST /api/ia/chat`
2. Sistema crea/obtiene `conversation` en `conversations`
3. Guarda mensaje del usuario en `conversation_messages`
4. Obtiene contexto (rol, restaurante, menú, mensajes recientes)
5. Construye system prompt dinámico
6. Llama a OpenAI con streaming
7. Guarda respuesta del asistente en `conversation_messages`
8. Registra auditoría en `ia_audit_log`
9. Retorna respuesta en streaming al frontend

## 🔄 Próximos Pasos Sugeridos

1. **Integración de Voz** (Speech-to-Text + Text-to-Speech)
   - ¿Quieres que implemente esto en el siguiente paso?

2. **Mejoras Adicionales**:
   - Cache de system prompts
   - Rate limiting por usuario/restaurante
   - Análisis de sentimiento de mensajes
   - Sugerencias automáticas basadas en historial
   - Integración con sistema de pedidos (crear pedidos desde chat)

3. **Optimizaciones**:
   - Compresión de mensajes antiguos
   - Limpieza automática de conversaciones cerradas
   - Dashboard de analytics de conversaciones

## 📝 Notas Importantes

- El sistema usa `gpt-4o-mini` por defecto (más económico)
- Puedes cambiar el modelo con la variable `OPENAI_MODEL`
- El streaming permite respuestas en tiempo real sin esperar la respuesta completa
- Todos los mensajes se guardan para contexto futuro
- La auditoría permite analizar uso y costos de la IA

