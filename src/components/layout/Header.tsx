/**
 * Header — Barra superior con logo, nombre de usuario y botón de salir
 */
import { motion } from 'framer-motion';
import { useAuthStore } from '../../stores/authStore';
import { useGameStore } from '../../stores/gameStore';

export function Header() {
  const { user, signOut } = useAuthStore();
  const { screen } = useGameStore();

  return (
    <header className="fixed top-0 left-0 right-0 z-50 h-14 bg-surface/90 backdrop-blur-md
      border-b border-white/5 flex items-center justify-between px-4">
      {/* Logo */}
      <motion.div
        className="flex items-center gap-2"
        whileHover={{ scale: 1.02 }}
      >
        <span className="text-xl font-display font-bold bg-gradient-to-r from-neon-purple to-neon-blue
          bg-clip-text text-transparent">
          CARD MATCH
        </span>
      </motion.div>

      {/* Info del usuario */}
      {user && (
        <div className="flex items-center gap-3">
          {/* Avatar mini */}
          <div className="w-7 h-7 rounded-full bg-neon-purple/20 border border-neon-purple/30
            flex items-center justify-center text-xs font-bold text-neon-purple">
            {(user.user_metadata?.username ?? user.email ?? '?')[0].toUpperCase()}
          </div>

          <span className="text-sm text-gray-400 hidden sm:block">
            {user.user_metadata?.username ?? user.email ?? 'Anónimo'}
          </span>

          {/* Solo mostrar logout fuera del juego */}
          {screen !== 'game' && (
            <button
              onClick={signOut}
              className="text-xs text-gray-600 hover:text-gray-400 transition-colors"
            >
              Salir
            </button>
          )}
        </div>
      )}
    </header>
  );
}
