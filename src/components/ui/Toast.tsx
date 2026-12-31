/**
 * Toast — Notificaciones flotantes (robo de carta, turno, UNO, errores)
 * Se posicionan arriba a la derecha con animación de entrada/salida
 */
import { AnimatePresence, motion } from 'framer-motion';
import { useGameStore } from '../../stores/gameStore';

const TOAST_STYLES = {
  info: 'border-neon-blue/50 bg-neon-blue/10 text-blue-200',
  success: 'border-neon-green/50 bg-neon-green/10 text-green-200',
  error: 'border-neon-red/50 bg-neon-red/10 text-red-200',
  warning: 'border-neon-yellow/50 bg-neon-yellow/10 text-yellow-200',
} as const;

export function ToastContainer() {
  const { toasts, removeToast } = useGameStore();

  return (
    <div className="fixed top-4 right-4 z-50 flex flex-col gap-2 pointer-events-none">
      <AnimatePresence>
        {toasts.map((toast) => (
          <motion.div
            key={toast.id}
            className={`pointer-events-auto px-4 py-3 rounded-lg border backdrop-blur-md
              max-w-sm text-sm font-medium cursor-pointer ${TOAST_STYLES[toast.type]}`}
            initial={{ opacity: 0, x: 100, scale: 0.9 }}
            animate={{ opacity: 1, x: 0, scale: 1 }}
            exit={{ opacity: 0, x: 100, scale: 0.9 }}
            transition={{ type: 'spring', stiffness: 400, damping: 30 }}
            onClick={() => removeToast(toast.id)}
            role="alert"
          >
            {toast.message}
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  );
}
