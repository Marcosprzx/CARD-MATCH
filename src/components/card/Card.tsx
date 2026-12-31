/**
 * Componente de carta SVG reutilizable
 * Estilo neón/cyberpunk con bordes brillantes y sombras
 * Renderiza números, especiales, comodines y cartas personalizables
 */
import { motion } from 'framer-motion';
import type { Card as CardData, CardColor } from '../../types/game';
import { CARD_COLORS, getCardDisplay } from '../../lib/cardUtils';

interface CardProps {
  card: CardData;
  /** Tamaño de la carta en píxeles (ancho) */
  width?: number;
  /** ¿Se puede jugar esta carta? (afecta opacidad y cursor) */
  playable?: boolean;
  /** Callback al hacer clic */
  onClick?: () => void;
  /** ¿Está seleccionada/elevada? */
  selected?: boolean;
  /** Estilo adicional de contenedor */
  className?: string;
}

/** Relación de aspecto estándar de una carta */
const ASPECT_RATIO = 1.5;

export function Card({
  card,
  width = 80,
  playable = true,
  onClick,
  selected = false,
  className = '',
}: CardProps) {
  const height = width * ASPECT_RATIO;
  const colors = CARD_COLORS[card.color];
  const display = getCardDisplay(card);

  // Para comodines, mostrar los 4 colores
  const isWild = card.color === 'wild';

  return (
    <motion.div
      className={`card-container ${className}`}
      style={{
        width,
        height,
        cursor: playable ? 'pointer' : 'default',
        opacity: playable ? 1 : 0.5,
        filter: playable ? 'none' : 'grayscale(30%)',
      }}
      whileHover={playable ? { y: -12, scale: 1.08 } : {}}
      whileTap={playable ? { scale: 0.95 } : {}}
      animate={{ y: selected ? -20 : 0 }}
      onClick={playable ? onClick : undefined}
      layout
    >
      <svg
        viewBox={`0 0 ${width} ${height}`}
        width={width}
        height={height}
        xmlns="http://www.w3.org/2000/svg"
        style={{ overflow: 'visible' }}
      >
        {/* Definiciones de filtros y gradientes */}
        <defs>
          {/* Brillo exterior (glow) */}
          <filter id={`glow-${card.color}`} x="-20%" y="-20%" width="140%" height="140%">
            <feGaussianBlur stdDeviation="3" result="blur" />
            <feFlood floodColor={colors.glow} result="color" />
            <feComposite in="color" in2="blur" operator="in" result="shadow" />
            <feMerge>
              <feMergeNode in="shadow" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>

          {/* Gradiente para el fondo de la carta */}
          <linearGradient id={`bg-${card.color}`} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor={colors.bg} stopOpacity="0.9" />
            <stop offset="100%" stopColor={colors.bg} stopOpacity="0.7" />
          </linearGradient>

          {/* Gradiente de los 4 colores para comodines */}
          {isWild && (
            <linearGradient id="wild-gradient" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#FF1744" />
              <stop offset="33%" stopColor="#2979FF" />
              <stop offset="66%" stopColor="#00E676" />
              <stop offset="100%" stopColor="#FFEA00" />
            </linearGradient>
          )}
        </defs>

        {/* Sombra base */}
        <rect
          x={2} y={2}
          width={width - 4} height={height - 4}
          rx={8} ry={8}
          fill="rgba(0,0,0,0.4)"
        />

        {/* Fondo principal de la carta */}
        <rect
          x={1} y={1}
          width={width - 2} height={height - 2}
          rx={8} ry={8}
          fill={isWild ? '#1A1A2E' : `url(#bg-${card.color})`}
          stroke={isWild ? 'url(#wild-gradient)' : colors.bg}
          strokeWidth={2}
          filter={`url(#glow-${card.color})`}
        />

        {/* Óvalo central decorativo */}
        <ellipse
          cx={width / 2}
          cy={height / 2}
          rx={width * 0.35}
          ry={height * 0.3}
          fill="rgba(0,0,0,0.25)"
          stroke={isWild ? 'url(#wild-gradient)' : 'rgba(255,255,255,0.15)'}
          strokeWidth={1}
          transform={`rotate(-15, ${width / 2}, ${height / 2})`}
        />

        {/* Esquina superior izquierda */}
        <text
          x={8} y={18}
          fill={isWild ? '#FFFFFF' : colors.text}
          fontSize={14}
          fontFamily="'Inter', 'Segoe UI', system-ui, sans-serif"
          fontWeight="bold"
        >
          {display}
        </text>

        {/* Símbolo/número central */}
        <text
          x={width / 2}
          y={height / 2 + (card.type === 'number' ? 8 : 6)}
          fill={isWild ? '#FFFFFF' : colors.text}
          fontSize={card.type === 'number' ? 32 : 24}
          fontFamily="'Inter', 'Segoe UI', system-ui, sans-serif"
          fontWeight="bold"
          textAnchor="middle"
          style={{ textShadow: `0 0 10px ${colors.glow}` }}
        >
          {display}
        </text>

        {/* Esquina inferior derecha (invertida) */}
        <text
          x={width - 8} y={height - 8}
          fill={isWild ? '#FFFFFF' : colors.text}
          fontSize={14}
          fontFamily="'Inter', 'Segoe UI', system-ui, sans-serif"
          fontWeight="bold"
          textAnchor="end"
          transform={`rotate(180, ${width - 8}, ${height - 14})`}
        >
          {display}
        </text>

        {/* Cuadrícula de colores para comodines */}
        {isWild && (
          <g opacity={0.3}>
            <rect x={width * 0.1} y={height * 0.15} width={width * 0.35} height={height * 0.25} rx={3} fill="#FF1744" />
            <rect x={width * 0.55} y={height * 0.15} width={width * 0.35} height={height * 0.25} rx={3} fill="#2979FF" />
            <rect x={width * 0.1} y={height * 0.6} width={width * 0.35} height={height * 0.25} rx={3} fill="#00E676" />
            <rect x={width * 0.55} y={height * 0.6} width={width * 0.35} height={height * 0.25} rx={3} fill="#FFEA00" />
          </g>
        )}
      </svg>
    </motion.div>
  );
}
