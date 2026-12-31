/**
 * TurnIndicator — Muestra de quién es el turno, dirección de juego y temporizador
 *
 * El timer se basa en la duración del turno (turnTimeout) y se reinicia
 * cada vez que cambia turnStartedAt (nuevo turno detectado).
 * Usa un enfoque relativo para evitar problemas de sincronización de reloj.
 */
import { useEffect, useState, useRef } from 'react';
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
  // Guardar el momento local en que detectamos el cambio de turno
  const turnDetectedAtRef = useRef<number>(Date.now());
  const prevTurnStartedAtRef = useRef<string | null>(null);

  /**
   * Cuando cambia turnStartedAt (nuevo turno), reiniciar el timer
   * usando el momento local como referencia para evitar clock skew
   */
  useEffect(() => {
    if (!turnStartedAt) {
      setSecondsLeft(turnTimeout);
      return;
    }

    // Detectar si es un nuevo turno (turnStartedAt cambió)
    if (turnStartedAt !== prevTurnStartedAtRef.current) {
      prevTurnStartedAtRef.current = turnStartedAt;
      turnDetectedAtRef.current = Date.now();
      setSecondsLeft(turnTimeout);
    }

    const updateTimer = () => {
      // Calcular elapsed desde que DETECTAMOS el nuevo turno localmente
      const elapsed = (Date.now() - turnDetectedAtRef.current) / 1000;
      const remaining = Math.max(0, turnTimeout - elapsed);
      setSecondsLeft(Math.ceil(remaining));
    };

    // Actualizar inmediatamente y luego cada 500ms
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
