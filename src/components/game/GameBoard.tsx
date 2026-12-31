/**
 * GameBoard — Tablero principal del juego
 * Orquesta la disposición de: oponentes arriba, pilas centrales,
 * mano del jugador abajo, indicador de turno y chat
 */
import { useState, useCallback, useMemo, useEffect, useRef } from 'react';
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
import type { CardColor } from '../../types/game';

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

  // Hooks con la API correcta (objetos como parámetros)
  const { game, players, presence } = useGameState({ roomId, gameId, playerId });
  const { cards, playCard, drawCard, sayUno, isLoading, refreshHand } = usePlayerHand({ gameId, playerId });

  const [isDrawing, setIsDrawing] = useState(false);
  const [pendingCardIndex, setPendingCardIndex] = useState<number | null>(null);

  const isMyTurn = game?.current_player_id === playerId;

  // Refrescar la mano cuando cambia el turno (turn_number cambia)
  const prevTurnRef = useRef<number | null>(null);
  useEffect(() => {
    if (game?.turn_number != null && game.turn_number !== prevTurnRef.current) {
      prevTurnRef.current = game.turn_number;
      refreshHand();
    }
  }, [game?.turn_number, refreshHand]);
  const topCard = game?.discard_top ?? null;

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
    if (selectedCardIndex < 0 || !cards[selectedCardIndex]) return;

    const card = cards[selectedCardIndex];

    // Si es wild, mostrar el selector de color
    if (card.type === 'wild' || card.type === 'wild_draw_four') {
      setPendingCardIndex(selectedCardIndex);
      setShowColorPicker(true);
      return;
    }

    // playCard espera (cardIndex, chosenColor?) y retorna { error?: string }
    const result = await playCard(selectedCardIndex);
    if (result.error) {
      addToast({ message: result.error, type: 'error' });
    }
    setSelectedCardIndex(-1);
  }, [selectedCardIndex, cards, playCard, addToast]);

  /** Manejar selección de color para wild */
  const handleColorSelect = useCallback(async (color: CardColor) => {
    setShowColorPicker(false);
    if (pendingCardIndex === null) return;

    const result = await playCard(pendingCardIndex, color);
    if (result.error) {
      addToast({ message: result.error, type: 'error' });
    }
    setPendingCardIndex(null);
    setSelectedCardIndex(-1);
  }, [pendingCardIndex, playCard, addToast]);

  /** Robar carta */
  const handleDraw = useCallback(async () => {
    if (!isMyTurn || isDrawing) return;
    setIsDrawing(true);

    const result = await drawCard();
    if (result.error) {
      addToast({ message: result.error, type: 'error' });
    }
    setIsDrawing(false);
  }, [isMyTurn, isDrawing, drawCard, addToast]);

  /** Gritar UNO */
  const handleSayUno = useCallback(async () => {
    const result = await sayUno();
    if (result.error) {
      addToast({ message: result.error, type: 'error' });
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
          Ganador: {players.find((p) => p.player_id === game.winner_id)?.username ?? 'Desconocido'}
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
              playerName={opp.username ?? 'Jugador'}
              cardCount={opp.card_count ?? 0}
              isCurrentTurn={game.current_player_id === opp.player_id}
              isOnline={!!presence[opp.player_id]}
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
          currentPlayerName={currentTurnPlayer?.username ?? 'Jugador'}
          isMyTurn={isMyTurn}
          direction={game.direction}
          turnTimeout={30}
          turnStartedAt={game.turn_started_at}
        />

        {/* Pilas de robar y descarte */}
        <div className="flex items-center gap-12">
          <DrawPile
            cardsRemaining={game.draw_pile?.length ?? 0}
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
          {cards.length === 2 && isMyTurn && (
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
          cards={cards}
          topCard={topCard ?? { color: 'red', type: 'number', value: 0 }}
          currentColor={game.current_color ?? 'red'}
          isMyTurn={isMyTurn && !isLoading}
          selectedIndex={selectedCardIndex ?? -1}
          onCardClick={handleCardSelect}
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
          setPendingCardIndex(null);
        }}
      />
    </div>
  );
}
