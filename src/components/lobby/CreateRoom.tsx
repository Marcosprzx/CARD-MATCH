/**
 * CreateRoom — Formulario para crear una nueva sala
 * Permite elegir modo de juego, máximo de jugadores y timeout de turno
 */
import { useState } from 'react';
import { supabase } from '../../lib/supabase';
import { useGameStore } from '../../stores/gameStore';
import { Button } from '../ui/Button';
import type { GameMode } from '../../types/game';

/** Configuración de jugadores por modo */
const MODE_CONFIG: Record<GameMode, { label: string; min: number; max: number }> = {
  '1v1': { label: '1 vs 1', min: 2, max: 2 },
  '2v2': { label: '2 vs 2', min: 4, max: 4 },
  '3v3': { label: '3 vs 3', min: 6, max: 6 },
  '4v4': { label: '4 vs 4', min: 8, max: 8 },
};

export function CreateRoom() {
  const { setScreen, setRoomId, addToast, gameMode, setGameMode } = useGameStore();
  const [timeout, setTimeout] = useState(30);
  const [isLoading, setIsLoading] = useState(false);

  const handleCreate = async () => {
    setIsLoading(true);
    const config = MODE_CONFIG[gameMode];

    const { data, error } = await supabase.rpc('create_room', {
      p_game_mode: gameMode,
      p_turn_timeout: timeout,
    });

    if (error) {
      addToast({ message: `Error: ${error.message}`, type: 'error' });
      setIsLoading(false);
      return;
    }

    // data es JSONB con { room_id, code, game_mode, max_players }
    const result = data as { room_id: string; code: string; game_mode: string; max_players: number };
    setRoomId(result.room_id);
    setScreen('waiting');
    setIsLoading(false);
  };

  return (
    <div className="w-full max-w-md mx-auto space-y-6">
      <h2 className="text-2xl font-bold text-white font-display text-center">
        Crear sala
      </h2>

      {/* Selector de modo */}
      <div>
        <label className="block text-sm text-gray-400 mb-2">Modo de juego</label>
        <div className="grid grid-cols-2 gap-2">
          {(Object.keys(MODE_CONFIG) as GameMode[]).map((mode) => (
            <button
              key={mode}
              onClick={() => setGameMode(mode)}
              className={`py-3 px-4 rounded-xl border text-sm font-semibold transition-all
                ${gameMode === mode
                  ? 'border-neon-purple bg-neon-purple/20 text-white shadow-[0_0_10px_rgba(124,77,255,0.3)]'
                  : 'border-gray-700 bg-surface-light text-gray-400 hover:border-gray-500'
                }`}
            >
              {MODE_CONFIG[mode].label}
            </button>
          ))}
        </div>
      </div>

      {/* Timeout de turno */}
      <div>
        <label className="block text-sm text-gray-400 mb-2">
          Tiempo por turno: <span className="text-white font-semibold">{timeout}s</span>
        </label>
        <input
          type="range"
          min={10}
          max={120}
          step={5}
          value={timeout}
          onChange={(e) => setTimeout(Number(e.target.value))}
          className="w-full accent-neon-purple"
        />
        <div className="flex justify-between text-xs text-gray-500 mt-1">
          <span>10s</span>
          <span>120s</span>
        </div>
      </div>

      {/* Info del modo */}
      <div className="bg-surface/50 rounded-xl p-3 border border-white/5">
        <p className="text-sm text-gray-400">
          <span className="text-neon-purple font-semibold">{MODE_CONFIG[gameMode].label}</span>
          {' — '}
          {MODE_CONFIG[gameMode].max} jugadores necesarios para iniciar
        </p>
      </div>

      {/* Botones */}
      <div className="flex gap-3">
        <Button variant="ghost" onClick={() => setScreen('home')} fullWidth>
          Volver
        </Button>
        <Button onClick={handleCreate} isLoading={isLoading} fullWidth>
          Crear sala
        </Button>
      </div>
    </div>
  );
}
