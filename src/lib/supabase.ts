/**
 * Cliente Supabase — punto central de conexión
 * Usa variables de entorno de Vite (VITE_SUPABASE_URL, VITE_SUPABASE_ANON_KEY)
 */
import { createClient } from '@supabase/supabase-js';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL as string;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string;

if (!supabaseUrl || !supabaseAnonKey) {
  throw new Error(
    'Faltan las variables VITE_SUPABASE_URL y/o VITE_SUPABASE_ANON_KEY en el .env'
  );
}

export const supabase = createClient(supabaseUrl, supabaseAnonKey, {
  realtime: {
    params: {
      // Mantener conexión activa con heartbeat cada 15s
      eventsPerSecond: 10,
    },
  },
  auth: {
    // Persistir sesión en localStorage
    persistSession: true,
    autoRefreshToken: true,
  },
});
