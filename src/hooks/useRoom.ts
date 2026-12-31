/**
 * useRoom — Hook para manejar la conexión con una sala
 * Incluye salir de la sala y obtener el estado actual
 */
import { useCallback } from 'react';
import { supabase } from '../lib/supabase';
import { useGameStore } from '../stores/gameStore';

export function useRoom() {
  const { roomId, setScreen, setRoomId, setGameId, addToast } = useGameStore();

  /** Salir de la sala actual */
  const leaveRoom = useCallback(async () => {
    if (!roomId) return;

    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;

    await supabase
      .from('room_players')
      .delete()
      .eq('room_id', roomId)
      .eq('player_id', user.id);

    setRoomId(null);
    setGameId(null);
    setScreen('home');
  }, [roomId, setScreen, setRoomId, setGameId]);

  /** Verificar si hay un juego activo en la sala y unirse */
  const rejoinActiveGame = useCallback(async () => {
    if (!roomId) return false;

    const { data } = await supabase
      .from('games')
      .select('id')
      .eq('room_id', roomId)
      .eq('status', 'in_progress')
      .single();

    if (data) {
      setGameId(data.id);
      setScreen('game');
      return true;
    }

    return false;
  }, [roomId, setGameId, setScreen]);

  return { leaveRoom, rejoinActiveGame };
}
