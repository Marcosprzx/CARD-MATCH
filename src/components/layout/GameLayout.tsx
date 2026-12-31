/**
 * GameLayout — Layout wrapper que envuelve todas las pantallas
 * Incluye Header, zona de contenido y Toast notifications
 */
import { Header } from './Header';
import { ToastContainer } from '../ui/Toast';

interface GameLayoutProps {
  children: React.ReactNode;
  /** Si es true, oculta el header (ej: pantalla de juego) */
  hideHeader?: boolean;
}

export function GameLayout({ children, hideHeader }: GameLayoutProps) {
  return (
    <div className="min-h-screen bg-surface text-white">
      {!hideHeader && <Header />}

      <main className={`${!hideHeader ? 'pt-14' : ''}`}>
        {children}
      </main>

      {/* Toasts globales */}
      <ToastContainer />
    </div>
  );
}
