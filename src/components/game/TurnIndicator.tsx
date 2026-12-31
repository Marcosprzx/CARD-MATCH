/**
 * TurnIndicator — Muestra de quién es el turno, dirección de juego y temporizador
 * Incluye indicador visual de cuenta regresiva con barra de progreso circular
 */
import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';

interface TurnIndicatorProps {
  /** Nombre del jugador con el turno */
  currentPlayerName: string;
  /** Si es mi turno */
  isMyTurn: boolean;
  /** Dirección del juego */
  direction: 'clockwise' | 'counter_clockwise';
  /** Segundos máximos por turno */
  turnTimeout: number;
  /** Timestamp ISO del inicio del turno actual */
  turnStartedAt: string | null;
}

export function TurnIndicator({
  currentPlayerName,
  isMyTurn,
  direction,
  turnTimeout,
  turnStartedAt,
}: TurnIndicatorProps) {
  const [secondsLeft, setSecondsLeft] = useState(turnTimeout);

  /** Temporizador de cuenta regresiva */
  useEffect(() => {
    if (!turnStartedAt) {
      setSecondsLeft(turnTimeout);
      return;
    }

    const updateTimer = () => {
      const elapsed = (Date.now() - new Date(turnStartedAt).getTime()) / 1000;
      const remaining = Math.max(0, turnTimeout - elapsed);
      setSecondsLeft(Math.ceil(remaining));
    };

    updateTimer();
    const interval = window.setInterval(updateTimer, 500);
    return () => clearInterval(interval);
  }, [turnStartedAt, turnTimeout]);

  const progress = secondsLeft / turnTimeout;
  const isUrgent = secondsLeft <= 5;

  /** Colores según urgencia */
  const timerColor = isUrgent ? '#FF1744' : isMyTurn ? '#A855F7' : '#6B7280';

  /** SVG del arco circular */
  const radius = 20;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference * (1 - progress);

  return (
    <div className="flex items-center gap-4">
      {/* Temporizador circular */}
      <div className="relative w-12 h-12">
        <svg width="48" height="48" viewBox="0 0 48 48" className="-rotate-90">
          {/* Track de fondo */}
          <circle
            cx="24" cy="24" r={radius}
            fill="none" stroke="#1E293B" strokeWidth="3"
          />
          {/* Arco de progreso */}
          <motion.circle
            cx="24" cy="24" r={radius}
            fill="none" stroke={timerColor} strokeWidth="3"
            strokeLinecap="round"
            strokeDasharray={circumference}
            animate={{ strokeDashoffset }}
            transition={{ duration: 0.5, ease: 'linear' }}
          />
        </svg>
        {/* Número en el centro */}
        <span
          className="absolute inset-0 flex items-center justify-center text-sm font-bold"
          style={{ color: timerColor }}
        >
          {secondsLeft}
        </span>
      </div>

      {/* Info del turno */}
      <div className="flex flex-col">
        <span className="text-xs text-gray-500">
          {isMyTurn ? 'Tu turno' : 'Turno de'}
        </span>
        <span className={`font-semibold text-sm ${isMyTurn ? 'text-neon-purple' : 'text-white'}`}>
          {isMyTurn ? '¡Juega!' : currentPlayerName}
        </span>
      </div>

      {/* Dirección */}
      <div className="ml-auto text-gray-500" title={direction === 'clockwise' ? 'Horario' : 'Antihorario'}>
        <motion.span
          className="text-xl"
          animate={{ rotate: direction === 'clockwise' ? 360 : -360 }}
          transition={{ repeat: Infinity, duration: 3, ease: 'linear' }}
        >
          {direction === 'clockwise' ? '↻' : '↺'}
        </motion.span>
      </div>
    </div>
  );
}
