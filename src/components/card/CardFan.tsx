/**
 * CardFan — renderiza la mano del jugador en forma de abanico
 * Usa Framer Motion para animaciones de entrada/salida y reordenamiento
 * con AnimatePresence para transiciones suaves al jugar/robar cartas
 */
import { AnimatePresence, motion } from 'framer-motion';
import type { Card as CardData, CardColor } from '../../types/game';
import { calculateFanLayout, isPlayable } from '../../lib/cardUtils';
import { Card } from './Card';

interface CardFanProps {
  /** Cartas en la mano del jugador */
  cards: CardData[];
  /** Carta en el tope del descarte */
  topCard: CardData;
  /** Color activo (puede diferir del tope en comodines) */
  currentColor: CardColor;
  /** ¿Es el turno de este jugador? */
  isMyTurn: boolean;
  /** Índice de carta seleccionada (-1 = ninguna) */
  selectedIndex: number;
  /** Callback al seleccionar/jugar una carta */
  onCardClick: (index: number) => void;
  /** Ancho de cada carta */
  cardWidth?: number;
}

export function CardFan({
  cards,
  topCard,
  currentColor,
  isMyTurn,
  selectedIndex,
  onCardClick,
  cardWidth = 80,
}: CardFanProps) {
  const layout = calculateFanLayout(cards.length);

  return (
    <div
      className="card-fan"
      style={{
        position: 'relative',
        display: 'flex',
        justifyContent: 'center',
        alignItems: 'flex-end',
        height: cardWidth * 1.5 + 40, // Altura de carta + espacio para elevación
        padding: '0 20px',
      }}
    >
      <AnimatePresence mode="popLayout">
        {cards.map((card, index) => {
          const transform = layout[index];
          const canPlay = isMyTurn && isPlayable(card, topCard, currentColor);

          return (
            <motion.div
              key={`${card.color}-${card.type}-${card.value}-${index}`}
              style={{
                position: 'absolute',
                transformOrigin: 'bottom center',
              }}
              initial={{
                scale: 0,
                y: 100,
                rotate: 0,
                opacity: 0,
              }}
              animate={{
                scale: 1,
                x: transform?.x ?? 0,
                y: transform?.y ?? 0,
                rotate: transform?.rotation ?? 0,
                opacity: 1,
              }}
              exit={{
                scale: 0.5,
                y: -200,
                opacity: 0,
                transition: { duration: 0.3, ease: 'easeIn' },
              }}
              transition={{
                type: 'spring',
                stiffness: 300,
                damping: 25,
                delay: index * 0.02, // Escalonar entrada
              }}
            >
              <Card
                card={card}
                width={cardWidth}
                playable={canPlay}
                selected={selectedIndex === index}
                onClick={() => onCardClick(index)}
              />
            </motion.div>
          );
        })}
      </AnimatePresence>
    </div>
  );
}
