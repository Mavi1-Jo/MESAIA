-- ============================================
-- MESA IA - Tabla intent_events
-- Fase 3 · Paso 18: Intent Engine
-- ============================================

-- Tabla para registrar eventos de detección y ejecución de intenciones
CREATE TABLE IF NOT EXISTS public.intent_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  
  -- Contexto
  restaurant_id uuid NOT NULL REFERENCES public.restaurants(id) ON DELETE CASCADE,
  table_id uuid REFERENCES public.tables(id) ON DELETE SET NULL,
  conversation_id uuid, -- Puede referenciar conversation_messages o chat_sessions según tu estructura
  user_id uuid, -- Usuario autenticado si aplica
  
  -- Detección de intención
  user_text text NOT NULL, -- Texto original del usuario
  detected_intent text NOT NULL, -- Tipo de intención detectada
  confidence numeric(3, 2) NOT NULL DEFAULT 0.0, -- Confianza de 0.00 a 1.00
  parsed_data jsonb DEFAULT '{}', -- Datos extraídos (item_id, quantity, etc.)
  
  -- Ejecución de acción
  action_executed boolean DEFAULT false,
  action_success boolean,
  action_response text, -- Respuesta generada por la acción
  action_executed_at timestamptz,
  
  -- Auditoría
  created_at timestamptz DEFAULT now()
);

-- Índices para consultas eficientes
CREATE INDEX IF NOT EXISTS idx_intent_events_restaurant 
  ON public.intent_events(restaurant_id);

CREATE INDEX IF NOT EXISTS idx_intent_events_table 
  ON public.intent_events(table_id);

CREATE INDEX IF NOT EXISTS idx_intent_events_conversation 
  ON public.intent_events(conversation_id);

CREATE INDEX IF NOT EXISTS idx_intent_events_intent 
  ON public.intent_events(detected_intent);

CREATE INDEX IF NOT EXISTS idx_intent_events_created 
  ON public.intent_events(created_at DESC);

-- Índice compuesto para consultas comunes
CREATE INDEX IF NOT EXISTS idx_intent_events_restaurant_table_created 
  ON public.intent_events(restaurant_id, table_id, created_at DESC);

-- Comentarios para documentación
COMMENT ON TABLE public.intent_events IS 'Registra eventos de detección y ejecución de intenciones del Intent Engine';
COMMENT ON COLUMN public.intent_events.detected_intent IS 'Tipo de intención: ask_menu, create_order, reservation, etc.';
COMMENT ON COLUMN public.intent_events.confidence IS 'Confianza de la detección (0.00 a 1.00)';
COMMENT ON COLUMN public.intent_events.parsed_data IS 'Datos extraídos del mensaje (item_id, quantity, notes, etc.)';
COMMENT ON COLUMN public.intent_events.action_executed IS 'Indica si se ejecutó una acción automática';
COMMENT ON COLUMN public.intent_events.action_response IS 'Mensaje de respuesta generado por la acción ejecutada';

