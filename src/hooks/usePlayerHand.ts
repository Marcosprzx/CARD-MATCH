/**
 * usePlayerHand — Hook para la mano del jugador
 *
 * Separado de useGameState por seguridad:
 * - Las manos NO se transmiten por Realtime (evita trampas)
 * - Solo se obtienen via SELECT directo con RLS
 * - Se re-fetcha después de cada acción (play/draw)
 */
import { useState, useCallback, useEffect } from 'react';
import { supabase } from '../lib/supabase';
import type { Card, CardColor, PlayerHand } from '../types/game';

interface UsePlayerHandOptions {
  gameId: string | null;
  playerId: string | null;
}

interface PlayerHandResult {
  /** Cartas en la mano */
  cards: Card[];
  /** ¿Ya dijo UNO? */
  saidUno: boolean;
  /** Jugar una carta por índice */
  playCard: (cardIndex: number, chosenColor?: CardColor) => Promise<{ error?: string }>;
  /** Robar una carta del mazo */
  drawCard: () => Promise<{ error?: string }>;
  /** Declarar UNO */
  sayUno: () => Promise<{ error?: string }>;
  /** Estado de carga */
  isLoading: boolean;
  /** Forzar re-fetch de la mano */
  refreshHand: () => Promise<void>;
}

export function usePlayerHand({ gameId, playerId }: UsePlayerHandOptions): PlayerHandResult {
  const [hand, setHand] = useState<PlayerHand | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  /**
   * Obtener la mano del jugador desde la BD
   * RLS asegura que solo vemos nuestras propias cartas
   */
  const refreshHand = useCallback(async () => {
    if (!gameId || !playerId) return;

    const { data, error } = await supabase
      .from('player_hands')
      .select('*')
      .eq('game_id', gameId)
      .eq('player_id', playerId)
      .single();

    if (!error && data) {
      setHand(data as PlayerHand);
    }
  }, [gameId, playerId]);

  // Fetch inicial cuando el juego empieza
  useEffect(() => {
    refreshHand();
  }, [refreshHand]);

  /**
   * Jugar una carta — llama al RPC autoritativo del servidor
   * El servidor valida todo: turno, carta jugable, reglas
   */
  const playCard = useCallback(
    async (cardIndex: number, chosenColor?: CardColor) => {
      if (!gameId) return { error: 'No hay juego activo' };
      setIsLoading(true);

      const { error } = await supabase.rpc('play_card', {
        p_game_id: gameId,
        p_card_index: cardIndex,
        p_chosen_color: chosenColor ?? null,
      });

      if (error) {
        setIsLoading(false);
        return { error: error.message };
      }

      // Re-fetch mano tras jugada exitosa
      await refreshHand();
      setIsLoading(false);
      return {};
    },
    [gameId, refreshHand]
  );

  /**
   * Robar una carta del mazo
   */
  const drawCard = useCallback(async () => {
    if (!gameId) return { error: 'No hay juego activo' };
    setIsLoading(true);

    const { error } = await supabase.rpc('draw_card', {
      p_game_id: gameId,
    });

    if (error) {
      setIsLoading(false);
      return { error: error.message };
    }

    await refreshHand();
    setIsLoading(false);
    return {};
  }, [gameId, refreshHand]);

  /**
   * Declarar UNO (cuando queda 1 carta)
   */
  const sayUno = useCallback(async () => {
    if (!gameId) return { error: 'No hay juego activo' };

    const { error } = await supabase.rpc('say_uno', {
      p_game_id: gameId,
    });

    if (error) return { error: error.message };

    await refreshHand();
    return {};
  }, [gameId, refreshHand]);

  return {
    cards: hand?.cards ?? [],
    saidUno: hand?.said_uno ?? false,
    playCard,
    drawCard,
    sayUno,
    isLoading,
    refreshHand,
  };
}
