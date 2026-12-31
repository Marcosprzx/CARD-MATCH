/**
 * Game — Página que renderiza el tablero de juego
 * Sin header para maximizar el espacio de juego
 */
import { useGameStore } from '../stores/gameStore';
import { GameLayout } from '../components/layout/GameLayout';
import { GameBoard } from '../components/game/GameBoard';

export function Game() {
  const { gameId, roomId } = useGameStore();

  if (!gameId || !roomId) {
    return null; // Redirigido por App.tsx
  }

  return (
    <GameLayout hideHeader>
      <GameBoard />
    </GameLayout>
  );
}
