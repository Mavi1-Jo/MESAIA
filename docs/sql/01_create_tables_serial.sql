-- ============================================
-- MESA IA - Script de creación de tablas base
-- Fase 3 · Paso 2: Conexión con Supabase
-- Usando SERIAL para claves primarias
-- ============================================

-- 1) Tabla de restaurantes (requerida para relaciones)
CREATE TABLE IF NOT EXISTS public.restaurants (
  id SERIAL PRIMARY KEY,
  name TEXT NOT NULL,
  slug TEXT UNIQUE,
  owner_email TEXT,
  country TEXT,
  city TEXT,
  timezone TEXT DEFAULT 'America/Santiago',
  is_active BOOLEAN DEFAULT true,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

-- 2) Tabla de mesas
CREATE TABLE IF NOT EXISTS public.mesas (
  id SERIAL PRIMARY KEY,
  restaurant_id INTEGER NOT NULL REFERENCES public.restaurants(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  qr_token TEXT UNIQUE NOT NULL DEFAULT gen_random_uuid()::TEXT,
  is_active BOOLEAN DEFAULT true,
  created_at TIMESTAMPTZ DEFAULT now()
);

-- 3) Tabla de productos (menu_items)
CREATE TABLE IF NOT EXISTS public.productos (
  id SERIAL PRIMARY KEY,
  restaurant_id INTEGER NOT NULL REFERENCES public.restaurants(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  description TEXT,
  price_clp INTEGER NOT NULL,
  is_available BOOLEAN DEFAULT true,
  stock_quantity INTEGER,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

-- 4) Tabla de pedidos (cabecera)
CREATE TABLE IF NOT EXISTS public.pedidos (
  id SERIAL PRIMARY KEY,
  restaurant_id INTEGER NOT NULL REFERENCES public.restaurants(id) ON DELETE CASCADE,
  mesa_id INTEGER NOT NULL REFERENCES public.mesas(id) ON DELETE CASCADE,
  status TEXT NOT NULL DEFAULT 'draft',
  subtotal_clp INTEGER DEFAULT 0,
  discount_clp INTEGER DEFAULT 0,
  total_clp INTEGER DEFAULT 0,
  notes TEXT,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

-- 5) Tabla de items del pedido (líneas)
CREATE TABLE IF NOT EXISTS public.pedido_items (
  id SERIAL PRIMARY KEY,
  pedido_id INTEGER NOT NULL REFERENCES public.pedidos(id) ON DELETE CASCADE,
  producto_id INTEGER NOT NULL REFERENCES public.productos(id) ON DELETE RESTRICT,
  quantity INTEGER NOT NULL DEFAULT 1,
  unit_price_clp INTEGER NOT NULL,
  total_price_clp INTEGER NOT NULL,
  notes TEXT,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

-- ============================================
-- ÍNDICES para optimizar consultas
-- ============================================

CREATE INDEX IF NOT EXISTS idx_mesas_restaurant
  ON public.mesas (restaurant_id);

CREATE INDEX IF NOT EXISTS idx_mesas_qr_token
  ON public.mesas (qr_token);

CREATE INDEX IF NOT EXISTS idx_productos_restaurant
  ON public.productos (restaurant_id);

CREATE INDEX IF NOT EXISTS idx_productos_available
  ON public.productos (restaurant_id, is_available) WHERE is_available = true;

CREATE INDEX IF NOT EXISTS idx_pedidos_restaurant
  ON public.pedidos (restaurant_id);

CREATE INDEX IF NOT EXISTS idx_pedidos_mesa
  ON public.pedidos (mesa_id);

CREATE INDEX IF NOT EXISTS idx_pedidos_status
  ON public.pedidos (status, created_at);

CREATE INDEX IF NOT EXISTS idx_pedido_items_pedido
  ON public.pedido_items (pedido_id);

CREATE INDEX IF NOT EXISTS idx_pedido_items_producto
  ON public.pedido_items (producto_id);

-- ============================================
-- DATOS DE PRUEBA (opcional)
-- ============================================

-- Insertar un restaurante de prueba
INSERT INTO public.restaurants (id, name, slug, is_active)
VALUES (1, 'Restaurante Demo', 'demo', true)
ON CONFLICT (id) DO NOTHING;

-- Insertar una mesa de prueba
INSERT INTO public.mesas (id, restaurant_id, name, qr_token, is_active)
VALUES (1, 1, 'Mesa 1', 'mesa-1-token', true)
ON CONFLICT (id) DO NOTHING;

-- Insertar productos de prueba
INSERT INTO public.productos (id, restaurant_id, name, description, price_clp, is_available, stock_quantity)
VALUES 
  (1, 1, 'Hamburguesa Clásica', 'Carne, lechuga, tomate, cebolla', 6500, true, 10),
  (2, 1, 'Papas Fritas', 'Porción individual', 2500, true, 20),
  (3, 1, 'Bebida Lata', 'Coca Cola, Sprite o Fanta', 1500, true, 30)
ON CONFLICT (id) DO NOTHING;
