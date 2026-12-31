/**
 * WaitingRoom — Sala de espera donde los jugadores ven quién se une
 * El host puede iniciar la partida cuando hay suficientes jugadores
 * Muestra el código para compartir con los demás
 */
import { useEffect, useState, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { supabase } from '../../lib/supabase';
import { useGameStore } from '../../stores/gameStore';
import { Button } from '../ui/Button';
import type { Room, RoomPlayer, Profile } from '../../types/game';

interface WaitingPlayer extends RoomPlayer {
  profile?: Profile;
}

export function WaitingRoom() {
  const { roomId, setScreen, setGameId, playerId, addToast } = useGameStore();
  const [room, setRoom] = useState<Room | null>(null);
  const [players, setPlayers] = useState<WaitingPlayer[]>([]);
  const [isStarting, setIsStarting] = useState(false);
  const [copied, setCopied] = useState(false);

  const isHost = room?.host_id === playerId;
  const canStart = players.length >= (room ? minPlayersForMode(room.game_mode) : 2);

  /** Cargar datos de la sala y jugadores */
  const fetchRoom = useCallback(async () => {
    if (!roomId) return;

    const [roomRes, playersRes] = await Promise.all([
      supabase.from('rooms').select('*').eq('id', roomId).single(),
      supabase
        .from('room_players')
        .select('*, profile:profiles(*)')
        .eq('room_id', roomId)
        .order('joined_at'),
    ]);

    if (roomRes.data) setRoom(roomRes.data as Room);
    if (playersRes.data) setPlayers(playersRes.data as WaitingPlayer[]);
  }, [roomId]);

  useEffect(() => {
    fetchRoom();
  }, [fetchRoom]);

  /** Suscripción Realtime a cambios en la sala */
  useEffect(() => {
    if (!roomId) return;

    const channel = supabase
      .channel(`waiting:${roomId}`)
      .on('postgres_changes', {
        event: '*',
        schema: 'public',
        table: 'room_players',
        filter: `room_id=eq.${roomId}`,
      }, () => {
        fetchRoom();
      })
      .on('postgres_changes', {
        event: 'UPDATE',
        schema: 'public',
        table: 'rooms',
        filter: `id=eq.${roomId}`,
      }, (payload) => {
        const updated = payload.new as Room;
        setRoom(updated);

        // Si la sala pasó a "playing", buscar el game_id y entrar
        if (updated.status === 'playing') {
          enterGame();
        }
      })
      .subscribe((status) => {
        console.log('[WaitingRoom] Realtime status:', status);
      });

    return () => { channel.unsubscribe(); };
  }, [roomId, fetchRoom]);

  /** Polling de respaldo — cada 3s para garantizar sincronización */
  useEffect(() => {
    if (!roomId) return;
    const interval = window.setInterval(async () => {
      const { data } = await supabase
        .from('rooms')
        .select('*')
        .eq('id', roomId)
        .single();

      if (data) {
        setRoom(data as Room);
        // Si la sala pasó a "playing", entrar al juego
        if ((data as Room).status === 'playing') {
          window.clearInterval(interval);
          enterGame();
        }
      }

      // También actualizar lista de jugadores
      const { data: playersData } = await supabase
        .from('room_players')
        .select('*, profile:profiles(*)')
        .eq('room_id', roomId)
        .order('joined_at');

      if (playersData) setPlayers(playersData as WaitingPlayer[]);
    }, 3000);
    return () => window.clearInterval(interval);
  }, [roomId]);

  /** Buscar el game activo y cambiar a la pantalla de juego */
  const enterGame = async () => {
    if (!roomId) return;
    const { data } = await supabase
      .from('games')
      .select('id')
      .eq('room_id', roomId)
      .eq('status', 'in_progress')
      .single();

    if (data) {
      setGameId(data.id);
      setScreen('game');
    }
  };

  /** El host inicia la partida */
  const handleStart = async () => {
    if (!roomId) return;
    setIsStarting(true);

    const { data, error } = await supabase.rpc('start_game', {
      p_room_id: roomId,
    });

    if (error) {
      console.error('[WaitingRoom] start_game error:', error);
      addToast({ message: error.message, type: 'error' });
      setIsStarting(false);
      return;
    }

    console.log('[WaitingRoom] start_game success:', data);

    // Navegar directamente al juego sin depender de Realtime
    if (data && typeof data === 'object' && 'game_id' in data) {
      setGameId((data as { game_id: string }).game_id);
      setScreen('game');
    } else {
      // Fallback: buscar el game creado
      await enterGame();
      if (!room || room.status !== 'playing') {
        // Si enterGame no navegó, intentar de nuevo tras un breve delay
        setTimeout(async () => {
          await enterGame();
          setIsStarting(false);
        }, 1000);
      }
    }
  };

  /** Copiar código al portapapeles */
  const copyCode = async () => {
    if (!room) return;
    try {
      await navigator.clipboard.writeText(room.code);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      addToast({ message: 'No se pudo copiar', type: 'error' });
    }
  };

  if (!room) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin h-8 w-8 border-2 border-neon-purple border-t-transparent rounded-full" />
      </div>
    );
  }

  return (
    <div className="w-full max-w-lg mx-auto space-y-6">
      {/* Código de sala */}
      <div className="text-center">
        <p className="text-sm text-gray-400 mb-1">Código de la sala</p>
        <button
          onClick={copyCode}
          className="text-4xl font-mono font-bold text-neon-purple tracking-[0.4em]
            hover:text-neon-purple/80 transition-colors cursor-pointer"
          title="Clic para copiar"
        >
          {room.code}
        </button>
        <p className="text-xs text-gray-500 mt-1">
          {copied ? '✓ Copiado' : 'Clic para copiar'}
        </p>
      </div>

      {/* Info de la sala */}
      <div className="flex justify-center gap-6 text-sm text-gray-400">
        <span>Modo: <span className="text-white font-semibold">{room.game_mode}</span></span>
        <span>Turno: <span className="text-white font-semibold">{room.turn_timeout_seconds}s</span></span>
      </div>

      {/* Lista de jugadores */}
      <div className="bg-surface-light rounded-xl border border-white/5 overflow-hidden">
        <div className="px-4 py-3 border-b border-white/5">
          <p className="text-sm text-gray-400">
            Jugadores ({players.length}/{room.max_players})
          </p>
        </div>

        <div className="divide-y divide-white/5">
          <AnimatePresence>
            {players.map((player) => (
              <motion.div
                key={player.id}
                className="flex items-center gap-3 px-4 py-3"
                initial={{ opacity: 0, x: -20 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: 20 }}
              >
                {/* Avatar */}
                <div className="w-8 h-8 rounded-full bg-neon-purple/20 border border-neon-purple/30
                  flex items-center justify-center text-xs font-bold text-neon-purple">
                  {(player.profile?.username ?? '?')[0].toUpperCase()}
                </div>

                {/* Nombre */}
                <span className="text-white font-medium flex-1">
                  {player.profile?.username ?? 'Jugador'}
                </span>

                {/* Badges */}
                {player.player_id === room.host_id && (
                  <span className="text-xs bg-neon-yellow/20 text-neon-yellow px-2 py-0.5 rounded-full">
                    Host
                  </span>
                )}
                {player.team !== null && (
                  <span className="text-xs bg-white/10 text-gray-300 px-2 py-0.5 rounded-full">
                    Equipo {player.team}
                  </span>
                )}
              </motion.div>
            ))}
          </AnimatePresence>

          {/* Slots vacíos */}
          {Array.from({ length: room.max_players - players.length }).map((_, i) => (
            <div key={`empty-${i}`} className="flex items-center gap-3 px-4 py-3 opacity-30">
              <div className="w-8 h-8 rounded-full bg-gray-800 border border-gray-700 border-dashed" />
              <span className="text-gray-600 text-sm">Esperando jugador...</span>
            </div>
          ))}
        </div>
      </div>

      {/* Botones */}
      <div className="flex gap-3">
        <Button variant="ghost" onClick={() => setScreen('home')} fullWidth>
          Salir
        </Button>
        {isHost && (
          <Button
            onClick={handleStart}
            isLoading={isStarting}
            disabled={!canStart}
            fullWidth
          >
            {canStart ? 'Iniciar partida' : `Faltan ${room.max_players - players.length} jugadores`}
          </Button>
        )}
      </div>
    </div>
  );
}

/** Mínimo de jugadores necesarios para iniciar según el modo */
function minPlayersForMode(mode: string): number {
  switch (mode) {
    case '1v1': return 2;
    case '2v2': return 4;
    case '3v3': return 6;
    case '4v4': return 8;
    default: return 2;
  }
}
