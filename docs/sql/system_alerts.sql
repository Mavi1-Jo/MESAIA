-- ============================================
-- MESA IA - Sistema de Alertas
-- Fase 3 · Paso 14: Monitoreo y Alertas Automáticas
-- ============================================

-- Tabla para almacenar alertas del sistema
CREATE TABLE IF NOT EXISTS public.system_alerts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  type text NOT NULL,
  severity text NOT NULL CHECK (severity IN ('info', 'warn', 'error', 'critical')),
  message text NOT NULL,
  detail jsonb DEFAULT '{}'::jsonb,
  restaurant_id uuid,
  user_id uuid,
  resolved boolean DEFAULT false,
  resolved_at timestamptz,
  resolved_by uuid,
  metadata jsonb DEFAULT '{}'::jsonb,
  created_at timestamptz DEFAULT now()
);

-- Índices para mejorar el rendimiento
CREATE INDEX IF NOT EXISTS idx_system_alerts_severity ON public.system_alerts(severity);
CREATE INDEX IF NOT EXISTS idx_system_alerts_type ON public.system_alerts(type);
CREATE INDEX IF NOT EXISTS idx_system_alerts_restaurant_id ON public.system_alerts(restaurant_id);
CREATE INDEX IF NOT EXISTS idx_system_alerts_resolved ON public.system_alerts(resolved);
CREATE INDEX IF NOT EXISTS idx_system_alerts_created_at ON public.system_alerts(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_system_alerts_severity_created ON public.system_alerts(severity, created_at DESC);

-- Índice compuesto para consultas comunes
CREATE INDEX IF NOT EXISTS idx_system_alerts_restaurant_created ON public.system_alerts(restaurant_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_system_alerts_unresolved ON public.system_alerts(resolved, severity, created_at DESC) WHERE resolved = false;

-- Comentarios para documentación
COMMENT ON TABLE public.system_alerts IS 'Sistema de alertas automáticas de MESA IA';
COMMENT ON COLUMN public.system_alerts.type IS 'Tipo de alerta (ej: error_500, payment_failure, rate_limit, sql_injection, etc.)';
COMMENT ON COLUMN public.system_alerts.severity IS 'Nivel de severidad: info, warn, error, critical';
COMMENT ON COLUMN public.system_alerts.message IS 'Mensaje descriptivo de la alerta';
COMMENT ON COLUMN public.system_alerts.detail IS 'Detalles adicionales en formato JSON';
COMMENT ON COLUMN public.system_alerts.restaurant_id IS 'ID del restaurante relacionado (opcional)';
COMMENT ON COLUMN public.system_alerts.user_id IS 'ID del usuario relacionado (opcional)';
COMMENT ON COLUMN public.system_alerts.resolved IS 'Indica si la alerta ha sido resuelta';
COMMENT ON COLUMN public.system_alerts.resolved_at IS 'Fecha y hora de resolución';
COMMENT ON COLUMN public.system_alerts.resolved_by IS 'ID del usuario que resolvió la alerta';
COMMENT ON COLUMN public.system_alerts.metadata IS 'Metadatos adicionales en formato JSON';

-- Habilitar RLS (Row Level Security)
ALTER TABLE public.system_alerts ENABLE ROW LEVEL SECURITY;

-- Política: Solo el sistema puede insertar alertas (usando service role key)
CREATE POLICY "Service can insert system alerts"
ON public.system_alerts
FOR INSERT
WITH CHECK (true);

-- Política: Los administradores pueden ver todas las alertas
CREATE POLICY "Admins can view all alerts"
ON public.system_alerts
FOR SELECT
USING (
  auth.uid() IN (
    SELECT id FROM auth.users WHERE raw_user_meta_data->>'role' = 'admin'
  )
);

-- Política: Los usuarios pueden ver alertas de sus restaurantes
CREATE POLICY "Users can view their restaurant alerts"
ON public.system_alerts
FOR SELECT
USING (
  restaurant_id IN (
    SELECT restaurant_id 
    FROM public.restaurant_users 
    WHERE user_email = (SELECT email FROM auth.users WHERE id = auth.uid())
  )
);

-- Política: Los administradores pueden actualizar alertas (marcar como resueltas)
CREATE POLICY "Admins can update alerts"
ON public.system_alerts
FOR UPDATE
USING (
  auth.uid() IN (
    SELECT id FROM auth.users WHERE raw_user_meta_data->>'role' = 'admin'
  )
);

