/**
 * Lobby — Pantalla intermedia que muestra la WaitingRoom
 * Se encarga de la lógica de transición entre waiting → game
 */
import { useEffect } from 'react';
import { useGameStore } from '../stores/gameStore';
import { useRoom } from '../hooks/useRoom';
import { GameLayout } from '../components/layout/GameLayout';
import { WaitingRoom } from '../components/lobby/WaitingRoom';

export function Lobby() {
  const { roomId, screen } = useGameStore();
  const { rejoinActiveGame } = useRoom();

  /** Al montar, verificar si hay juego activo (reconexión) */
  useEffect(() => {
    if (roomId && screen === 'waiting') {
      rejoinActiveGame();
    }
  }, [roomId]);

  if (!roomId) {
    return null; // Redirigido por App.tsx
  }

  return (
    <GameLayout>
      <div className="flex items-center justify-center min-h-[calc(100vh-3.5rem)] px-4 py-8">
        <WaitingRoom />
      </div>
    </GameLayout>
  );
}
