/**
 * authStore — Manejo del estado de autenticación con Supabase Auth
 * Se inicializa al montar la app y escucha cambios de sesión
 */
import { create } from 'zustand';
import { supabase } from '../lib/supabase';
import type { User, Session } from '@supabase/supabase-js';

interface AuthState {
  user: User | null;
  session: Session | null;
  isLoading: boolean;
  /** Inicializar la sesión y suscribirse a cambios */
  initialize: () => Promise<void>;
  /** Login con email/password */
  signIn: (email: string, password: string) => Promise<{ error: string | null }>;
  /** Registro con email/password */
  signUp: (email: string, password: string, username: string) => Promise<{ error: string | null }>;
  /** Login anónimo (para pruebas rápidas) */
  signInAnonymously: (username: string) => Promise<{ error: string | null }>;
  /** Cerrar sesión */
  signOut: () => Promise<void>;
}

export const useAuthStore = create<AuthState>((set) => ({
  user: null,
  session: null,
  isLoading: true,

  initialize: async () => {
    // Obtener sesión existente
    const { data: { session } } = await supabase.auth.getSession();
    set({
      user: session?.user ?? null,
      session,
      isLoading: false,
    });

    // Escuchar cambios de autenticación
    supabase.auth.onAuthStateChange((_event, session) => {
      set({
        user: session?.user ?? null,
        session,
      });
    });
  },

  signIn: async (email, password) => {
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    return { error: error?.message ?? null };
  },

  signUp: async (email, password, username) => {
    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        data: { username },
      },
    });

    if (error) return { error: error.message };

    // Actualizar perfil con el username
    if (data.user) {
      await supabase.from('profiles').upsert({
        id: data.user.id,
        username,
      });
    }

    return { error: null };
  },

  signInAnonymously: async (username) => {
    const { data, error } = await supabase.auth.signInAnonymously({
      options: {
        data: { username },
      },
    });

    if (error) return { error: error.message };

    // Crear perfil para el usuario anónimo
    if (data.user) {
      await supabase.from('profiles').upsert({
        id: data.user.id,
        username,
      });
    }

    return { error: null };
  },

  signOut: async () => {
    await supabase.auth.signOut();
    set({ user: null, session: null });
  },
}));
