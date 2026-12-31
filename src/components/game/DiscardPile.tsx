/**
 * DiscardPile — Pila de descarte que muestra la última carta jugada
 * con animación de entrada cuando se juega una nueva carta
 */
import { motion, AnimatePresence } from 'framer-motion';
import { Card as CardComponent } from '../card/Card';
import type { Card } from '../../types/game';

interface DiscardPileProps {
  topCard: Card | null;
  /** Color activo (puede diferir del color de la carta si fue wild) */
  activeColor: string | null;
}

export function DiscardPile({ topCard, activeColor }: DiscardPileProps) {
  if (!topCard) {
    return (
      <div className="w-[100px] h-[140px] rounded-xl border-2 border-dashed border-gray-700
        flex items-center justify-center">
        <span className="text-gray-600 text-xs text-center">Descarte</span>
      </div>
    );
  }

  /** Si es wild y se eligió color, mostrar la carta con el color activo */
  const displayCard: Card = (topCard.type === 'wild' || topCard.type === 'wild_draw_four')
    && activeColor
    ? { ...topCard, color: activeColor as Card['color'] }
    : topCard;

  return (
    <div className="relative w-[100px] h-[140px]">
      {/* Glow del color activo detrás de la pila */}
      {activeColor && (
        <div
          className="absolute inset-0 rounded-xl blur-xl opacity-30"
          style={{ backgroundColor: getColorHex(activeColor) }}
        />
      )}

      <AnimatePresence mode="popLayout">
        <motion.div
          key={`${topCard.color}-${topCard.type}-${topCard.value}-${Date.now()}`}
          className="absolute inset-0"
          initial={{ scale: 0.5, rotate: -15, opacity: 0, y: -50 }}
          animate={{ scale: 1, rotate: 0, opacity: 1, y: 0 }}
          transition={{ type: 'spring', stiffness: 300, damping: 20 }}
        >
          <CardComponent card={displayCard} width={80} />
        </motion.div>
      </AnimatePresence>
    </div>
  );
}

/** Mapa de colores a hex para el glow */
function getColorHex(color: string): string {
  const colors: Record<string, string> = {
    red: '#FF1744',
    blue: '#2979FF',
    green: '#00E676',
    yellow: '#FFEA00',
  };
  return colors[color] ?? '#A855F7';
}
