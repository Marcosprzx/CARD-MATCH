/**
 * Store global del juego con Zustand
 * Maneja el estado de la UI que no viene directamente de Supabase:
 * - ¿Qué pantalla mostrar?
 * - ¿Se está eligiendo color? (modal de wild)
 * - Notificaciones y toasts
 */
import { create } from 'zustand';
import type { CardColor, GameMode } from '../types/game';

type Screen = 'home' | 'lobby' | 'waiting' | 'game' | 'results';

interface Toast {
  id: string;
  message: string;
  type: 'info' | 'success' | 'error' | 'warning';
  duration?: number;
}

interface GameStore {
  // === Navegación ===
  screen: Screen;
  setScreen: (screen: Screen) => void;

  // === IDs activos ===
  roomId: string | null;
  gameId: string | null;
  playerId: string | null;
  setRoomId: (id: string | null) => void;
  setGameId: (id: string | null) => void;
  setPlayerId: (id: string | null) => void;

  // === Estado de UI del juego ===
  /** Índice de la carta seleccionada en la mano (-1 = ninguna) */
  selectedCardIndex: number;
  setSelectedCardIndex: (index: number) => void;

  /** ¿Mostrar el modal de selección de color? (para wild) */
  showColorPicker: boolean;
  setShowColorPicker: (show: boolean) => void;
  pendingCardIndex: number; // Carta wild pendiente de elegir color
  openColorPicker: (cardIndex: number) => void;
  closeColorPicker: () => void;
  confirmColorChoice: (color: CardColor) => void;
  onColorConfirmed: ((color: CardColor) => void) | null;

  // === Preferencias de sala ===
  gameMode: GameMode;
  setGameMode: (mode: GameMode) => void;

  // === Notificaciones ===
  toasts: Toast[];
  addToast: (toast: Omit<Toast, 'id'>) => void;
  removeToast: (id: string) => void;

  // === Reset ===
  resetGame: () => void;
}

export const useGameStore = create<GameStore>((set, get) => ({
  // Navegación
  screen: 'home',
  setScreen: (screen) => set({ screen }),

  // IDs
  roomId: null,
  gameId: null,
  playerId: null,
  setRoomId: (roomId) => set({ roomId }),
  setGameId: (gameId) => set({ gameId }),
  setPlayerId: (playerId) => set({ playerId }),

  // UI del juego
  selectedCardIndex: -1,
  setSelectedCardIndex: (index) => set({ selectedCardIndex: index }),

  showColorPicker: false,
  setShowColorPicker: (show) => set({ showColorPicker: show }),
  pendingCardIndex: -1,
  onColorConfirmed: null,

  openColorPicker: (cardIndex) =>
    set({
      showColorPicker: true,
      pendingCardIndex: cardIndex,
    }),

  closeColorPicker: () =>
    set({
      showColorPicker: false,
      pendingCardIndex: -1,
      onColorConfirmed: null,
    }),

  confirmColorChoice: (color) => {
    const { onColorConfirmed } = get();
    onColorConfirmed?.(color);
    set({
      showColorPicker: false,
      pendingCardIndex: -1,
      onColorConfirmed: null,
    });
  },

  // Preferencias
  gameMode: '1v1',
  setGameMode: (gameMode) => set({ gameMode }),

  // Toasts
  toasts: [],
  addToast: (toast) => {
    const id = crypto.randomUUID();
    set((state) => ({
      toasts: [...state.toasts, { ...toast, id }],
    }));
    // Auto-remove después de la duración
    setTimeout(() => {
      set((state) => ({
        toasts: state.toasts.filter((t) => t.id !== id),
      }));
    }, toast.duration ?? 3000);
  },
  removeToast: (id) =>
    set((state) => ({
      toasts: state.toasts.filter((t) => t.id !== id),
    })),

  // Reset
  resetGame: () =>
    set({
      screen: 'home',
      roomId: null,
      gameId: null,
      selectedCardIndex: -1,
      showColorPicker: false,
      pendingCardIndex: -1,
      toasts: [],
    }),
}));
