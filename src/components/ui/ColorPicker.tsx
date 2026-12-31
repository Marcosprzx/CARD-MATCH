/**
 * ColorPicker — Modal para elegir color al jugar un comodín (wild / wild+4)
 * Se muestra como overlay con los 4 colores neón
 */
import { motion, AnimatePresence } from 'framer-motion';
import type { CardColor } from '../../types/game';
import { CARD_COLORS } from '../../lib/cardUtils';

interface ColorPickerProps {
  isOpen: boolean;
  onSelect: (color: CardColor) => void;
  onClose: () => void;
}

const SELECTABLE_COLORS: { color: CardColor; label: string }[] = [
  { color: 'red', label: 'Rojo' },
  { color: 'blue', label: 'Azul' },
  { color: 'green', label: 'Verde' },
  { color: 'yellow', label: 'Amarillo' },
];

export function ColorPicker({ isOpen, onSelect, onClose }: ColorPickerProps) {
  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          className="fixed inset-0 z-50 flex items-center justify-center"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
        >
          {/* Overlay oscuro */}
          <div
            className="absolute inset-0 bg-black/60 backdrop-blur-sm"
            onClick={onClose}
          />

          {/* Panel de selección */}
          <motion.div
            className="relative z-10 bg-surface-light rounded-2xl p-6 border border-neon-purple/30 shadow-2xl"
            initial={{ scale: 0.8, y: 20 }}
            animate={{ scale: 1, y: 0 }}
            exit={{ scale: 0.8, y: 20 }}
            transition={{ type: 'spring', stiffness: 400, damping: 25 }}
          >
            <h3 className="text-white text-center text-lg font-bold mb-4 font-display">
              Elige un color
            </h3>

            <div className="grid grid-cols-2 gap-3">
              {SELECTABLE_COLORS.map(({ color, label }) => (
                <motion.button
                  key={color}
                  onClick={() => onSelect(color)}
                  className="w-24 h-24 rounded-xl flex items-center justify-center text-lg font-bold transition-all border-2 border-transparent"
                  style={{
                    backgroundColor: CARD_COLORS[color].bg,
                    color: CARD_COLORS[color].text,
                    boxShadow: `0 0 15px ${CARD_COLORS[color].glow}`,
                  }}
                  whileHover={{
                    scale: 1.1,
                    boxShadow: `0 0 30px ${CARD_COLORS[color].glow}`,
                  }}
                  whileTap={{ scale: 0.95 }}
                  aria-label={`Elegir color ${label}`}
                >
                  {label}
                </motion.button>
              ))}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
