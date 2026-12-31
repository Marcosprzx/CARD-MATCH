/**
 * Reverso de carta — se usa para el mazo de robo y cartas de oponentes
 * Estilo neón/cyberpunk con patrón geométrico
 */
import { motion } from 'framer-motion';

interface CardBackProps {
  width?: number;
  onClick?: () => void;
  className?: string;
  /** Animación de entrada (para cartas robadas) */
  animate?: boolean;
}

const ASPECT_RATIO = 1.5;

export function CardBack({ width = 80, onClick, className = '', animate = false }: CardBackProps) {
  const height = width * ASPECT_RATIO;

  const content = (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      width={width}
      height={height}
      xmlns="http://www.w3.org/2000/svg"
    >
      <defs>
        {/* Gradiente del reverso */}
        <linearGradient id="back-gradient" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#0D1B2A" />
          <stop offset="50%" stopColor="#1B2838" />
          <stop offset="100%" stopColor="#0D1B2A" />
        </linearGradient>

        {/* Patrón geométrico sutil */}
        <pattern id="back-pattern" x="0" y="0" width="20" height="20" patternUnits="userSpaceOnUse">
          <path
            d="M10 0 L20 10 L10 20 L0 10 Z"
            fill="none"
            stroke="rgba(124,77,255,0.15)"
            strokeWidth="0.5"
          />
        </pattern>

        {/* Brillo del borde */}
        <filter id="back-glow" x="-10%" y="-10%" width="120%" height="120%">
          <feGaussianBlur stdDeviation="2" result="blur" />
          <feFlood floodColor="#7C4DFF40" result="color" />
          <feComposite in="color" in2="blur" operator="in" result="shadow" />
          <feMerge>
            <feMergeNode in="shadow" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
      </defs>

      {/* Fondo */}
      <rect
        x={1} y={1}
        width={width - 2} height={height - 2}
        rx={8} ry={8}
        fill="url(#back-gradient)"
        stroke="#7C4DFF"
        strokeWidth={1.5}
        filter="url(#back-glow)"
      />

      {/* Patrón decorativo */}
      <rect
        x={6} y={6}
        width={width - 12} height={height - 12}
        rx={5} ry={5}
        fill="url(#back-pattern)"
        stroke="rgba(124,77,255,0.3)"
        strokeWidth={1}
      />

      {/* Logo central — "CM" estilizado */}
      <text
        x={width / 2}
        y={height / 2 + 6}
        fill="#7C4DFF"
        fontSize={18}
        fontFamily="'Inter', system-ui, sans-serif"
        fontWeight="900"
        textAnchor="middle"
        letterSpacing={2}
        opacity={0.6}
      >
        CM
      </text>
    </svg>
  );

  if (animate) {
    return (
      <motion.div
        className={`card-back ${className}`}
        style={{ width, height, cursor: onClick ? 'pointer' : 'default' }}
        onClick={onClick}
        initial={{ scale: 0.8, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        whileHover={onClick ? { y: -4, scale: 1.03 } : {}}
        whileTap={onClick ? { scale: 0.97 } : {}}
      >
        {content}
      </motion.div>
    );
  }

  return (
    <div
      className={`card-back ${className}`}
      style={{ width, height, cursor: onClick ? 'pointer' : 'default' }}
      onClick={onClick}
    >
      {content}
    </div>
  );
}
