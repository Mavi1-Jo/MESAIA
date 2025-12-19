-- Tabla de auditoría para MESA IA
-- Esta tabla almacena todos los eventos de auditoría del sistema

CREATE TABLE IF NOT EXISTS public.audit_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid,
  restaurant_id uuid,
  action text NOT NULL,
  details jsonb DEFAULT '{}'::jsonb,
  severity text NOT NULL DEFAULT 'medium' CHECK (severity IN ('low', 'medium', 'high', 'critical')),
  ip_address text,
  user_agent text,
  metadata jsonb DEFAULT '{}'::jsonb,
  created_at timestamptz DEFAULT now()
);

-- Índices para mejorar el rendimiento de las consultas
CREATE INDEX IF NOT EXISTS idx_audit_logs_user_id ON public.audit_logs(user_id);
CREATE INDEX IF NOT EXISTS idx_audit_logs_restaurant_id ON public.audit_logs(restaurant_id);
CREATE INDEX IF NOT EXISTS idx_audit_logs_action ON public.audit_logs(action);
CREATE INDEX IF NOT EXISTS idx_audit_logs_severity ON public.audit_logs(severity);
CREATE INDEX IF NOT EXISTS idx_audit_logs_created_at ON public.audit_logs(created_at DESC);

-- Índice compuesto para consultas comunes
CREATE INDEX IF NOT EXISTS idx_audit_logs_restaurant_created ON public.audit_logs(restaurant_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_audit_logs_user_created ON public.audit_logs(user_id, created_at DESC);

-- Comentarios para documentación
COMMENT ON TABLE public.audit_logs IS 'Registro de eventos de auditoría del sistema MESA IA';
COMMENT ON COLUMN public.audit_logs.user_id IS 'ID del usuario que realizó la acción (opcional)';
COMMENT ON COLUMN public.audit_logs.restaurant_id IS 'ID del restaurante relacionado (opcional)';
COMMENT ON COLUMN public.audit_logs.action IS 'Tipo de acción realizada (ej: login, create_order, etc.)';
COMMENT ON COLUMN public.audit_logs.details IS 'Detalles específicos de la acción en formato JSON';
COMMENT ON COLUMN public.audit_logs.severity IS 'Nivel de severidad: low, medium, high, critical';
COMMENT ON COLUMN public.audit_logs.ip_address IS 'Dirección IP del cliente';
COMMENT ON COLUMN public.audit_logs.user_agent IS 'User-Agent del navegador/cliente';
COMMENT ON COLUMN public.audit_logs.metadata IS 'Metadatos adicionales en formato JSON';
COMMENT ON COLUMN public.audit_logs.created_at IS 'Fecha y hora de creación del evento';

-- Política RLS (Row Level Security) - Solo usuarios autenticados pueden ver sus propios logs
-- O ajustar según tus necesidades de seguridad

-- Habilitar RLS
ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;

-- Política: Los usuarios solo pueden ver logs de sus restaurantes
-- (Ajustar según tus necesidades)
CREATE POLICY "Users can view their restaurant audit logs"
ON public.audit_logs
FOR SELECT
USING (
  restaurant_id IN (
    SELECT restaurant_id 
    FROM public.restaurant_users 
    WHERE user_email = (SELECT email FROM auth.users WHERE id = auth.uid())
  )
  OR auth.uid() IN (
    SELECT id FROM auth.users WHERE raw_user_meta_data->>'role' = 'admin'
  )
);

-- Política: Solo el sistema puede insertar logs (usando service role key)
-- Esta política permite que el servicio inserte logs sin restricciones
-- cuando usa la service role key
CREATE POLICY "Service can insert audit logs"
ON public.audit_logs
FOR INSERT
WITH CHECK (true);

-- Nota: Si necesitas que usuarios específicos puedan insertar logs,
-- puedes crear políticas adicionales aquí.

