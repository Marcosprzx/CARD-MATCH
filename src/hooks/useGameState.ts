/**
 * useGameState — Hook principal de sincronización con Supabase Realtime
 *
 * Responsabilidades:
 * 1. Suscripción CDC a cambios en `games`, `moves`, `room_players`
 * 2. Broadcast de eventos efímeros (animaciones, UNO shout)
 * 3. Presence tracking (quién está conectado)
 * 4. Re-sincronización al reconectar
 * 5. Polling fallback cada 10s para garantizar consistencia (sin causar flickering)
 *
 * NOTA: Las manos del jugador se manejan en usePlayerHand (separado por seguridad)
 */
import { useEffect, useRef, useCallback, useState } from 'react';
import { RealtimeChannel } from '@supabase/supabase-js';
import { supabase } from '../lib/supabase';
import type { Game, Move, RoomPlayer, GameEvent, PublicPlayerState } from '../types/game';

interface UseGameStateOptions {
  roomId: string | null;
  gameId: string | null;
  playerId: string | null;
}

interface GameStateResult {
  /** Estado actual del juego */
  game: Game | null;
  /** Últimos movimientos (para animaciones) */
  lastMove: Move | null;
  /** Jugadores con sus estados públicos */
  players: PublicPlayerState[];
  /** Mapa de presencia: player_id → online */
  presence: Record<string, boolean>;
  /** Último evento broadcast recibido */
  lastEvent: GameEvent | null;
  /** ¿Conectado a Realtime? */
  isConnected: boolean;
  /** Enviar un evento broadcast (para animaciones) */
  broadcastEvent: (event: GameEvent) => void;
  /** Forzar re-sincronización (tras reconexión) */
  resync: () => Promise<void>;
}

export function useGameState({ roomId, gameId, playerId }: UseGameStateOptions): GameStateResult {
  const channelRef = useRef<RealtimeChannel | null>(null);
  const [game, setGame] = useState<Game | null>(null);
  const [lastMove, setLastMove] = useState<Move | null>(null);
  const [players, setPlayers] = useState<PublicPlayerState[]>([]);
  const [presence, setPresence] = useState<Record<string, boolean>>({});
  const [lastEvent, setLastEvent] = useState<GameEvent | null>(null);
  const [isConnected, setIsConnected] = useState(false);

  /**
   * Fetch completo del estado (usado al inicio, al reconectar y como fallback)
   */
  const resync = useCallback(async () => {
    if (!gameId || !roomId) return;

    // Obtener estado del juego
    const { data: gameData } = await supabase
      .from('games')
      .select('*')
      .eq('id', gameId)
      .single();

    if (gameData) {
      setGame((prev) => {
        // Solo actualizar si realmente cambió (comparar turn_number para evitar re-renders innecesarios)
        if (!prev || prev.turn_number !== gameData.turn_number ||
            prev.current_player_id !== gameData.current_player_id ||
            prev.status !== gameData.status ||
            prev.current_color !== gameData.current_color) {
          return gameData as Game;
        }
        return prev;
      });
    }

    // Obtener estado público de todos los jugadores
    const { data: playerData } = await supabase
      .from('public_game_state')
      .select('*')
      .eq('game_id', gameId);

    if (playerData) {
      setPlayers((prev) => {
        // Solo actualizar si realmente cambió algún dato
        if (prev.length !== playerData.length) return playerData as PublicPlayerState[];
        const changed = playerData.some((p: PublicPlayerState, i: number) =>
          prev[i]?.player_id !== p.player_id ||
          prev[i]?.card_count !== p.card_count ||
          prev[i]?.said_uno !== p.said_uno ||
          prev[i]?.is_connected !== p.is_connected
        );
        return changed ? (playerData as PublicPlayerState[]) : prev;
      });
    }
  }, [gameId, roomId]);

  /**
   * Configurar suscripción Realtime
   */
  useEffect(() => {
    if (!roomId || !playerId) return;

    // Crear canal único por sala
    const channel = supabase.channel(`room:${roomId}`, {
      config: { presence: { key: playerId } },
    });

    // 1. CDC: cambios en la tabla games
    channel.on(
      'postgres_changes',
      {
        event: 'UPDATE',
        schema: 'public',
        table: 'games',
        filter: `room_id=eq.${roomId}`,
      },
      (payload) => {
        setGame(payload.new as Game);
      }
    );

    // 2. CDC: nuevos movimientos (para animaciones)
    if (gameId) {
      channel.on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'moves',
          filter: `game_id=eq.${gameId}`,
        },
        (payload) => {
          setLastMove(payload.new as Move);
        }
      );
    }

    // 3. CDC: cambios en jugadores de la sala
    channel.on(
      'postgres_changes',
      {
        event: '*',
        schema: 'public',
        table: 'room_players',
        filter: `room_id=eq.${roomId}`,
      },
      () => {
        resync();
      }
    );

    // 4. Broadcast: eventos efímeros (animaciones, UNO)
    channel.on('broadcast', { event: 'game_event' }, ({ payload }) => {
      setLastEvent(payload as GameEvent);
    });

    // 5. Presence: tracking de quién está online
    channel.on('presence', { event: 'sync' }, () => {
      const state = channel.presenceState();
      const presenceMap: Record<string, boolean> = {};
      Object.keys(state).forEach((key) => {
        presenceMap[key] = true;
      });
      setPresence(presenceMap);
    });

    // Suscribirse y trackear presencia
    channel.subscribe(async (status) => {
      if (status === 'SUBSCRIBED') {
        setIsConnected(true);
        await channel.track({ player_id: playerId, online_at: new Date().toISOString() });
        resync();
      } else if (status === 'CLOSED' || status === 'CHANNEL_ERROR') {
        setIsConnected(false);
      }
    });

    channelRef.current = channel;

    return () => {
      channel.unsubscribe();
      channelRef.current = null;
    };
  }, [roomId, gameId, playerId, resync]);

  /**
   * Polling fallback — cada 10 segundos re-sincroniza el estado
   * Esto garantiza que si un evento CDC se pierde, el estado se recupera
   */
  useEffect(() => {
    if (!gameId || !roomId) return;

    const pollInterval = window.setInterval(() => {
      resync();
    }, 10000);

    return () => clearInterval(pollInterval);
  }, [gameId, roomId, resync]);

  /**
   * Enviar evento broadcast a todos en la sala
   */
  const broadcastEvent = useCallback(
    (event: GameEvent) => {
      channelRef.current?.send({
        type: 'broadcast',
        event: 'game_event',
        payload: event,
      });
    },
    []
  );

  return {
    game,
    lastMove,
    players,
    presence,
    lastEvent,
    isConnected,
    broadcastEvent,
    resync,
  };
}
