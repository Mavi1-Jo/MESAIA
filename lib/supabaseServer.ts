import { createClient } from '@supabase/supabase-js';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!supabaseUrl) {
  throw new Error(
    'Falta la variable de entorno NEXT_PUBLIC_SUPABASE_URL. Asegúrate de tenerla en tu archivo .env.local'
  );
}

if (!serviceRoleKey) {
  throw new Error(
    'Falta la variable de entorno SUPABASE_SERVICE_ROLE_KEY. Esta clave es necesaria para operaciones del servidor. Asegúrate de tenerla en tu archivo .env.local'
  );
}

export const supabaseServer = createClient(supabaseUrl, serviceRoleKey, {
  auth: {
    autoRefreshToken: false,
    persistSession: false,
  },
});
