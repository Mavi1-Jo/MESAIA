-- ============================================
-- MESA IA - Tabla para MFA (Autenticación de Dos Factores)
-- Fase 3 · Paso 15: Sistema de Roles, Permisos y MFA
-- ============================================

-- Tabla para almacenar secretos MFA de usuarios
CREATE TABLE IF NOT EXISTS public.users_mfa (
  id SERIAL PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  mfa_secret TEXT, -- Secreto TOTP en base32
  mfa_enabled BOOLEAN DEFAULT false,
  created_at TIMESTAMPTZ DEFAULT now(),
  enabled_at TIMESTAMPTZ,
  disabled_at TIMESTAMPTZ,
  UNIQUE(user_id)
);

-- Índice para búsquedas rápidas
CREATE INDEX IF NOT EXISTS idx_users_mfa_user_id ON public.users_mfa(user_id);
CREATE INDEX IF NOT EXISTS idx_users_mfa_enabled ON public.users_mfa(mfa_enabled);

-- Habilitar RLS
ALTER TABLE public.users_mfa ENABLE ROW LEVEL SECURITY;

-- Política: Los usuarios solo pueden ver su propio registro MFA
CREATE POLICY "Users can view own MFA"
  ON public.users_mfa
  FOR SELECT
  USING (auth.uid() = user_id);

-- Política: Los usuarios solo pueden actualizar su propio registro MFA
CREATE POLICY "Users can update own MFA"
  ON public.users_mfa
  FOR UPDATE
  USING (auth.uid() = user_id);

-- Política: Los usuarios solo pueden insertar su propio registro MFA
CREATE POLICY "Users can insert own MFA"
  ON public.users_mfa
  FOR INSERT
  WITH CHECK (auth.uid() = user_id);

-- Comentarios
COMMENT ON TABLE public.users_mfa IS 'Almacena información de autenticación de dos factores (MFA) para usuarios';
COMMENT ON COLUMN public.users_mfa.mfa_secret IS 'Secreto TOTP en formato base32 para Google Authenticator';
COMMENT ON COLUMN public.users_mfa.mfa_enabled IS 'Indica si MFA está habilitado para el usuario';

