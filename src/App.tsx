/**
 * App — Componente raíz con navegación basada en el estado del store
 * Usa el screen del gameStore como router principal
 * DECISIÓN POR DEFECTO: navegación por estado en vez de rutas URL
 * porque el juego es una SPA con flujo lineal (auth → home → lobby → game)
 */
import { useEffect } from 'react';
import { useAuthStore } from './stores/authStore';
import { useGameStore } from './stores/gameStore';
import { Auth } from './pages/Auth';
import { Home } from './pages/Home';
import { Lobby } from './pages/Lobby';
import { Game } from './pages/Game';

export function App() {
  const { user, isLoading, initialize } = useAuthStore();
  const { screen, setPlayerId } = useGameStore();

  /** Inicializar autenticación al montar */
  useEffect(() => {
    initialize();
  }, []);

  /** Sincronizar playerId cuando cambia el usuario */
  useEffect(() => {
    if (user) {
      setPlayerId(user.id);
    }
  }, [user]);

  /** Pantalla de carga inicial */
  if (isLoading) {
    return (
      <div className="min-h-screen bg-surface flex items-center justify-center">
        <div className="flex flex-col items-center gap-4">
          <div className="animate-spin h-10 w-10 border-2 border-neon-purple border-t-transparent rounded-full" />
          <p className="text-gray-500 text-sm font-display">CARD MATCH</p>
        </div>
      </div>
    );
  }

  /** Si no hay usuario, mostrar auth */
  if (!user) {
    return <Auth />;
  }

  /** Router por estado */
  switch (screen) {
    case 'game':
      return <Game />;
    case 'waiting':
      return <Lobby />;
    case 'home':
    default:
      return <Home />;
  }
}
