/**
 * Home — Pantalla principal con opciones de crear/unirse a sala
 * Estilo cyberpunk con logo prominente y efectos de neón
 */
import { useState } from 'react';
import { motion } from 'framer-motion';
import { useGameStore } from '../stores/gameStore';
import { GameLayout } from '../components/layout/GameLayout';
import { CreateRoom } from '../components/lobby/CreateRoom';
import { JoinRoom } from '../components/lobby/JoinRoom';
import { Button } from '../components/ui/Button';

type HomeView = 'menu' | 'create' | 'join';

export function Home() {
  const [view, setView] = useState<HomeView>('menu');

  return (
    <GameLayout>
      <div className="flex flex-col items-center justify-center min-h-[calc(100vh-3.5rem)] px-4 py-8">
        {view === 'menu' && <MainMenu onNavigate={setView} />}
        {view === 'create' && <CreateRoom />}
        {view === 'join' && <JoinRoom />}
      </div>
    </GameLayout>
  );
}

function MainMenu({ onNavigate }: { onNavigate: (v: HomeView) => void }) {
  return (
    <motion.div
      className="flex flex-col items-center gap-10 max-w-sm w-full"
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5 }}
    >
      {/* Logo grande */}
      <div className="text-center">
        <motion.h1
          className="text-6xl sm:text-7xl font-display font-black
            bg-gradient-to-br from-neon-purple via-neon-blue to-neon-green
            bg-clip-text text-transparent"
          animate={{ backgroundPosition: ['0%', '100%'] }}
          transition={{ duration: 4, repeat: Infinity, repeatType: 'reverse' }}
          style={{ backgroundSize: '200% 200%' }}
        >
          CARD
        </motion.h1>
        <motion.h1
          className="text-6xl sm:text-7xl font-display font-black text-white -mt-2"
        >
          MATCH
        </motion.h1>
        <p className="text-gray-500 text-sm mt-2">Juego de cartas multijugador</p>
      </div>

      {/* Botones principales */}
      <div className="w-full space-y-3">
        <Button onClick={() => onNavigate('create')} fullWidth size="lg">
          Crear sala
        </Button>
        <Button onClick={() => onNavigate('join')} variant="ghost" fullWidth size="lg">
          Unirse con código
        </Button>
      </div>

      {/* Footer info */}
      <p className="text-xs text-gray-700 text-center">
        2 — 8 jugadores · Modos 1v1, 2v2, 3v3, 4v4
      </p>
    </motion.div>
  );
}
