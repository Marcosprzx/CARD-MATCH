/**
 * Utilidades de cartas — helpers para renderizado y lógica del cliente
 * La validación autoritativa vive en PostgreSQL; esto es solo para UX
 */
import type { Card, CardColor, CardType } from '../types/game';

// === Colores y estilos (tema neón/cyberpunk) ===

/** Mapa de color de carta → colores CSS para renderizado */
export const CARD_COLORS: Record<CardColor, { bg: string; glow: string; text: string }> = {
  red:    { bg: '#FF1744', glow: '#FF174480', text: '#FFFFFF' },
  blue:   { bg: '#2979FF', glow: '#2979FF80', text: '#FFFFFF' },
  green:  { bg: '#00E676', glow: '#00E67680', text: '#000000' },
  yellow: { bg: '#FFEA00', glow: '#FFEA0080', text: '#000000' },
  wild:   { bg: '#7C4DFF', glow: '#7C4DFF80', text: '#FFFFFF' },
};

/** Iconos/símbolos para cartas especiales */
export const CARD_SYMBOLS: Partial<Record<CardType, string>> = {
  skip:            '⊘',
  reverse:         '⟲',
  draw_two:        '+2',
  wild:            '✦',
  wild_draw_four:  '+4',
  shuffle:         '⟳',
  blank:           '?',
};

/**
 * Texto a mostrar en el centro de la carta
 * Números muestran su valor, especiales muestran su símbolo
 */
export function getCardDisplay(card: Card): string {
  if (card.type === 'number' && card.value !== null) {
    return card.value.toString();
  }
  return CARD_SYMBOLS[card.type] ?? '?';
}

/**
 * Nombre legible de la carta (para accesibilidad y logs)
 */
export function getCardName(card: Card): string {
  const colorName = card.color === 'wild' ? 'Comodín' : card.color.toUpperCase();

  switch (card.type) {
    case 'number':
      return `${colorName} ${card.value}`;
    case 'skip':
      return `${colorName} Saltar`;
    case 'reverse':
      return `${colorName} Reversa`;
    case 'draw_two':
      return `${colorName} +2`;
    case 'wild':
      return 'Comodín';
    case 'wild_draw_four':
      return 'Comodín +4';
    case 'shuffle':
      return 'Shuffle (Mezclar manos)';
    case 'blank':
      return 'Carta en blanco';
    default:
      return 'Carta desconocida';
  }
}

/**
 * Pre-validación en cliente: ¿se puede jugar esta carta sobre la actual?
 * NOTA: La validación real la hace el servidor. Esto es solo para UX
 * (deshabilitar cartas no jugables visualmente)
 */
export function isPlayable(card: Card, topCard: Card, currentColor: CardColor): boolean {
  // Comodines siempre se pueden jugar
  if (card.type === 'wild' || card.type === 'wild_draw_four') return true;

  // Especiales (shuffle, blank) siempre jugables
  if (card.type === 'shuffle' || card.type === 'blank') return true;

  // Mismo color que el color activo
  if (card.color === currentColor) return true;

  // Mismo número
  if (card.type === 'number' && topCard.type === 'number' && card.value === topCard.value) {
    return true;
  }

  // Mismo tipo especial (skip sobre skip, reverse sobre reverse, +2 sobre +2)
  if (card.type !== 'number' && card.type === topCard.type) return true;

  return false;
}

/**
 * Calcula la rotación y posición de cada carta en la mano (abanico)
 * Devuelve un array de transformaciones CSS para cada carta
 */
export function calculateFanLayout(
  cardCount: number,
  maxSpread = 60, // Grados totales del abanico
  cardWidth = 80,
  radius = 600,   // Radio del arco
): Array<{ rotation: number; x: number; y: number }> {
  if (cardCount === 0) return [];
  if (cardCount === 1) return [{ rotation: 0, x: 0, y: 0 }];

  // Limitar la apertura del abanico para muchas cartas
  const spread = Math.min(maxSpread, cardCount * 6);
  const step = spread / (cardCount - 1);
  const startAngle = -spread / 2;

  return Array.from({ length: cardCount }, (_, i) => {
    const angle = startAngle + i * step;
    const radians = (angle * Math.PI) / 180;

    return {
      rotation: angle,
      x: Math.sin(radians) * radius,
      y: (1 - Math.cos(radians)) * radius * 0.15, // Arco sutil
    };
  });
}

/** Dimensiones de las cartas según el contexto */
export const CARD_DIMENSIONS = {
  hand: { width: 80, height: 120 },
  pile: { width: 90, height: 135 },
  mini: { width: 40, height: 60 },
} as const;
