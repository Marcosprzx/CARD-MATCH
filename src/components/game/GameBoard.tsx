/**
 * GameBoard — Tablero principal del juego
 * Orquesta la disposición de: oponentes arriba, pilas centrales,
 * mano del jugador abajo, indicador de turno y chat
 */
import { useState, useCallback, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useGameState } from '../../hooks/useGameState';
import { usePlayerHand } from '../../hooks/usePlayerHand';
import { useGameStore } from '../../stores/gameStore';
import { CardFan } from '../card/CardFan';
import { DiscardPile } from './DiscardPile';
import { DrawPile } from './DrawPile';
import { TurnIndicator } from './TurnIndicator';
import { OpponentHand } from './OpponentHand';
import { ColorPicker } from '../ui/ColorPicker';
import { ChatPanel } from './ChatPanel';
import { Button } from '../ui/Button';
import { isPlayable } from '../../lib/cardUtils';
import type { Card, CardColor } from '../../types/game';

export function GameBoard() {
  const {
    roomId,
    gameId,
    playerId,
    selectedCardIndex,
    setSelectedCardIndex,
    showColorPicker,
    setShowColorPicker,
    addToast,
    setScreen,
  } = useGameStore();

  const { game, players, onlinePlayers } = useGameState(roomId!, gameId!);
  const { hand, playCard, drawCard, sayUno, isLoading } = usePlayerHand(gameId!, playerId!);

  const [isDrawing, setIsDrawing] = useState(false);
  const [pendingWildCard, setPendingWildCard] = useState<Card | null>(null);

  const isMyTurn = game?.current_player_id === playerId;
  const topCard = game?.discard_pile?.[game.discard_pile.length - 1] ?? null;

  /** Obtener info del jugador actual del turno */
  const currentTurnPlayer = useMemo(() =>
    players.find((p) => p.player_id === game?.current_player_id),
    [players, game?.current_player_id]
  );

  /** Oponentes (todos menos yo) con sus datos públicos */
  const opponents = useMemo(() =>
    players.filter((p) => p.player_id !== playerId),
    [players, playerId]
  );

  /** Posiciones de oponentes en la mesa */
  const opponentPositions = useMemo(() => {
    const positions: Array<'top' | 'left' | 'right'> = [];
    if (opponents.length === 1) positions.push('top');
    else if (opponents.length === 2) positions.push('left', 'right');
    else if (opponents.length === 3) positions.push('left', 'top', 'right');
    else {
      // Para más de 3, distribuir arriba
      opponents.forEach((_, i) => {
        if (i === 0) positions.push('left');
        else if (i === opponents.length - 1) positions.push('right');
        else positions.push('top');
      });
    }
    return positions;
  }, [opponents]);

  /** Manejar selección de carta */
  const handleCardSelect = useCallback((index: number) => {
    if (!isMyTurn) return;
    if (selectedCardIndex === index) {
      // Doble clic = jugar la carta
      handlePlaySelected();
    } else {
      setSelectedCardIndex(index);
    }
  }, [isMyTurn, selectedCardIndex]);

  /** Jugar la carta seleccionada */
  const handlePlaySelected = useCallback(async () => {
    if (selectedCardIndex === null || !hand[selectedCardIndex]) return;

    const card = hand[selectedCardIndex];

    // Si es wild, mostrar el selector de color
    if (card.type === 'wild' || card.type === 'wild_draw_four') {
      setPendingWildCard(card);
      setShowColorPicker(true);
      return;
    }

    const result = await playCard(card);
    if (!result.success) {
      addToast({ message: result.error ?? 'No se pudo jugar la carta', type: 'error' });
    }
    setSelectedCardIndex(null);
  }, [selectedCardIndex, hand, playCard, addToast]);

  /** Manejar selección de color para wild */
  const handleColorSelect = useCallback(async (color: CardColor) => {
    setShowColorPicker(false);
    if (!pendingWildCard) return;

    const result = await playCard(pendingWildCard, color);
    if (!result.success) {
      addToast({ message: result.error ?? 'No se pudo jugar la carta', type: 'error' });
    }
    setPendingWildCard(null);
    setSelectedCardIndex(null);
  }, [pendingWildCard, playCard, addToast]);

  /** Robar carta */
  const handleDraw = useCallback(async () => {
    if (!isMyTurn || isDrawing) return;
    setIsDrawing(true);

    const result = await drawCard();
    if (!result.success) {
      addToast({ message: result.error ?? 'No se pudo robar', type: 'error' });
    }
    setIsDrawing(false);
  }, [isMyTurn, isDrawing, drawCard, addToast]);

  /** Gritar UNO */
  const handleSayUno = useCallback(async () => {
    const result = await sayUno();
    if (!result.success) {
      addToast({ message: result.error ?? 'Error al gritar UNO', type: 'error' });
    } else {
      addToast({ message: '¡UNO!', type: 'success' });
    }
  }, [sayUno, addToast]);

  /** Pantalla de carga si no hay datos aún */
  if (!game || !roomId) {
    return (
      <div className="flex items-center justify-center h-screen bg-surface">
        <div className="animate-spin h-10 w-10 border-2 border-neon-purple border-t-transparent rounded-full" />
      </div>
    );
  }

  /** Si el juego terminó */
  if (game.status === 'finished') {
    return (
      <div className="flex flex-col items-center justify-center h-screen bg-surface gap-6">
        <motion.h1
          className="text-4xl font-display font-bold text-neon-purple"
          initial={{ scale: 0 }}
          animate={{ scale: 1 }}
          transition={{ type: 'spring', stiffness: 200 }}
        >
          ¡Partida terminada!
        </motion.h1>
        <p className="text-gray-400">
          Ganador: {players.find((p) => p.player_id === game.winner_id)?.profile?.username ?? 'Desconocido'}
        </p>
        <Button onClick={() => setScreen('home')}>Volver al inicio</Button>
      </div>
    );
  }

  return (
    <div className="relative h-screen bg-surface flex flex-col overflow-hidden">
      {/* Oponentes en la parte superior */}
      <div className="flex-shrink-0 px-4 pt-4 pb-2">
        <div className="flex justify-center gap-8 flex-wrap">
          {opponents.map((opp, i) => (
            <OpponentHand
              key={opp.player_id}
              playerName={opp.profile?.username ?? 'Jugador'}
              cardCount={opp.card_count ?? 0}
              isCurrentTurn={game.current_player_id === opp.player_id}
              isOnline={onlinePlayers.has(opp.player_id)}
              saidUno={opp.said_uno}
              position={opponentPositions[i] ?? 'top'}
            />
          ))}
        </div>
      </div>

      {/* Zona central: pilas + turno */}
      <div className="flex-1 flex flex-col items-center justify-center gap-6">
        {/* Indicador de turno */}
        <TurnIndicator
          currentPlayerName={currentTurnPlayer?.profile?.username ?? 'Jugador'}
          isMyTurn={isMyTurn}
          direction={game.direction}
          turnTimeout={game.turn_timeout_seconds ?? 30}
          turnStartedAt={game.turn_started_at}
        />

        {/* Pilas de robar y descarte */}
        <div className="flex items-center gap-12">
          <DrawPile
            cardsRemaining={game.draw_pile_count ?? 0}
            canDraw={isMyTurn && !isLoading}
            onDraw={handleDraw}
            isDrawing={isDrawing}
          />

          <DiscardPile
            topCard={topCard}
            activeColor={game.current_color}
          />
        </div>

        {/* Botón UNO (visible cuando el jugador tiene 2 cartas) */}
        <AnimatePresence>
          {hand.length === 2 && isMyTurn && (
            <motion.div
              initial={{ scale: 0, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0, opacity: 0 }}
            >
              <Button
                onClick={handleSayUno}
                className="!bg-neon-red/20 !text-neon-red !border-neon-red/30 font-display text-lg"
              >
                ¡UNO!
              </Button>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Mano del jugador abajo */}
      <div className="flex-shrink-0 pb-6 px-4">
        <CardFan
          cards={hand}
          topCard={topCard}
          currentColor={game.current_color}
          selectedIndex={selectedCardIndex}
          onCardSelect={handleCardSelect}
          onCardPlay={handlePlaySelected}
          disabled={!isMyTurn || isLoading}
        />
      </div>

      {/* Chat flotante */}
      <ChatPanel roomId={roomId} />

      {/* Selector de color para comodines */}
      <ColorPicker
        isOpen={showColorPicker}
        onSelect={handleColorSelect}
        onClose={() => {
          setShowColorPicker(false);
          setPendingWildCard(null);
        }}
      />
    </div>
  );
}
