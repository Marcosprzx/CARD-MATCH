/**
 * OpponentHand — Mano de un oponente vista desde la perspectiva del jugador
 * Muestra las cartas boca abajo con el nombre, conteo y estado de UNO
 */
import { motion } from 'framer-motion';
import { CardBack } from '../card/CardBack';

interface OpponentHandProps {
  playerName: string;
  cardCount: number;
  isCurrentTurn: boolean;
  isOnline: boolean;
  saidUno?: boolean;
  /** Posición relativa en la mesa: top, left, right */
  position: 'top' | 'left' | 'right';
}

export function OpponentHand({
  playerName,
  cardCount,
  isCurrentTurn,
  isOnline,
  saidUno,
  position,
}: OpponentHandProps) {
  const isVertical = position === 'left' || position === 'right';

  /** Calcular ángulo de abanico reducido para oponentes */
  const fanAngle = Math.min(cardCount * 4, 30);
  const startAngle = -fanAngle / 2;

  return (
    <div className={`flex flex-col items-center gap-2 ${isVertical ? 'rotate-0' : ''}`}>
      {/* Nombre y estado */}
      <div className="flex items-center gap-2">
        {/* Indicador online */}
        <div className={`w-2 h-2 rounded-full ${isOnline ? 'bg-green-500' : 'bg-gray-600'}`} />

        <span className={`text-sm font-medium ${isCurrentTurn ? 'text-neon-purple' : 'text-gray-400'}`}>
          {playerName}
        </span>

        {/* Badge de UNO */}
        {saidUno && cardCount <= 2 && (
          <motion.span
            className="text-xs bg-neon-red/20 text-neon-red px-1.5 py-0.5 rounded-full font-bold"
            initial={{ scale: 0 }}
            animate={{ scale: 1 }}
            transition={{ type: 'spring', stiffness: 500 }}
          >
            UNO!
          </motion.span>
        )}

        <span className="text-xs text-gray-600">×{cardCount}</span>
      </div>

      {/* Cartas del oponente (boca abajo en mini-abanico) */}
      <div className="relative h-[60px] flex items-center justify-center"
        style={{ width: `${Math.max(60, cardCount * 12 + 40)}px` }}
      >
        {Array.from({ length: Math.min(cardCount, 10) }).map((_, i) => {
          const totalVisible = Math.min(cardCount, 10);
          const angle = startAngle + (totalVisible > 1
            ? (i / (totalVisible - 1)) * fanAngle
            : 0);
          const xOffset = (i - (totalVisible - 1) / 2) * 8;

          return (
            <motion.div
              key={i}
              className="absolute"
              style={{
                transform: `translateX(${xOffset}px) rotate(${angle}deg)`,
                transformOrigin: 'center bottom',
                zIndex: i,
              }}
              initial={{ opacity: 0, y: -20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: i * 0.03 }}
            >
              <CardBack width={40} />
            </motion.div>
          );
        })}
      </div>

      {/* Borde de turno activo */}
      {isCurrentTurn && (
        <motion.div
          className="h-0.5 w-full max-w-[80px] bg-neon-purple rounded-full"
          layoutId="opponent-turn-indicator"
          transition={{ type: 'spring', stiffness: 300, damping: 30 }}
        />
      )}
    </div>
  );
}
