/**
 * JoinRoom — Formulario para unirse a una sala existente con código de invitación
 */
import { useState, useRef } from 'react';
import { supabase } from '../../lib/supabase';
import { useGameStore } from '../../stores/gameStore';
import { Button } from '../ui/Button';

export function JoinRoom() {
  const { setScreen, setRoomId, addToast } = useGameStore();
  const [code, setCode] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const handleJoin = async () => {
    const trimmed = code.trim().toUpperCase();
    if (trimmed.length !== 6) {
      addToast({ message: 'El código debe tener 6 caracteres', type: 'warning' });
      return;
    }

    setIsLoading(true);

    const { data, error } = await supabase.rpc('join_room', {
      p_code: trimmed,
    });

    if (error) {
      addToast({ message: error.message, type: 'error' });
      setIsLoading(false);
      return;
    }

    // data es JSONB con { room_id, seat, team, players_count, max_players }
    const result = data as { room_id: string };
    setRoomId(result.room_id);
    setScreen('waiting');
    setIsLoading(false);
  };

  /** Manejar input del código: auto-uppercase, solo alfanumérico */
  const handleCodeChange = (value: string) => {
    const cleaned = value.replace(/[^A-Za-z0-9]/g, '').toUpperCase().slice(0, 6);
    setCode(cleaned);
  };

  return (
    <div className="w-full max-w-md mx-auto space-y-6">
      <h2 className="text-2xl font-bold text-white font-display text-center">
        Unirse a sala
      </h2>

      {/* Input del código */}
      <div>
        <label htmlFor="room-code" className="block text-sm text-gray-400 mb-2">
          Código de invitación
        </label>
        <input
          ref={inputRef}
          id="room-code"
          type="text"
          value={code}
          onChange={(e) => handleCodeChange(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && handleJoin()}
          placeholder="ABC123"
          maxLength={6}
          className="w-full px-4 py-3 bg-surface-light border border-gray-700 rounded-xl
            text-white text-center text-2xl font-mono tracking-[0.5em]
            placeholder:text-gray-600 placeholder:tracking-[0.3em]
            focus:border-neon-purple focus:outline-none focus:ring-1 focus:ring-neon-purple/50
            transition-all"
          autoFocus
          autoComplete="off"
          spellCheck={false}
        />
        <p className="text-xs text-gray-500 mt-2 text-center">
          Pide el código al anfitrión de la partida
        </p>
      </div>

      {/* Botones */}
      <div className="flex gap-3">
        <Button variant="ghost" onClick={() => setScreen('home')} fullWidth>
          Volver
        </Button>
        <Button
          onClick={handleJoin}
          isLoading={isLoading}
          disabled={code.length !== 6}
          fullWidth
        >
          Unirse
        </Button>
      </div>
    </div>
  );
}
