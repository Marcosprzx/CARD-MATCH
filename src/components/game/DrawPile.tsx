/**
 * DrawPile — Mazo de robar con efecto visual de pila apilada
 * El jugador activo puede hacer clic para robar una carta
 */
import { motion } from 'framer-motion';
import { CardBack } from '../card/CardBack';

interface DrawPileProps {
  /** Cartas restantes en el mazo */
  cardsRemaining: number;
  /** Si el jugador actual puede robar */
  canDraw: boolean;
  /** Callback al hacer clic para robar */
  onDraw: () => void;
  /** Indicador de carga durante la acción */
  isDrawing?: boolean;
}

export function DrawPile({ cardsRemaining, canDraw, onDraw, isDrawing }: DrawPileProps) {
  return (
    <div className="relative w-[100px] h-[140px]">
      {/* Cartas apiladas debajo (efecto de profundidad) */}
      {cardsRemaining > 2 && (
        <div className="absolute top-[4px] left-[4px] opacity-40">
          <CardBack width={80} />
        </div>
      )}
      {cardsRemaining > 1 && (
        <div className="absolute top-[2px] left-[2px] opacity-60">
          <CardBack width={80} />
        </div>
      )}

      {/* Carta superior (interactiva) */}
      <motion.button
        className="absolute inset-0 cursor-pointer disabled:cursor-not-allowed disabled:opacity-50"
        onClick={onDraw}
        disabled={!canDraw || isDrawing}
        whileHover={canDraw ? { scale: 1.05, y: -4 } : {}}
        whileTap={canDraw ? { scale: 0.95 } : {}}
      >
        <CardBack width={80} />

        {/* Indicador de carga */}
        {isDrawing && (
          <div className="absolute inset-0 flex items-center justify-center bg-black/40 rounded-xl">
            <div className="animate-spin h-6 w-6 border-2 border-neon-purple border-t-transparent rounded-full" />
          </div>
        )}
      </motion.button>

      {/* Contador de cartas */}
      <div className="absolute -bottom-6 left-1/2 -translate-x-1/2
        text-xs text-gray-500 whitespace-nowrap">
        {cardsRemaining} cartas
      </div>
    </div>
  );
}
