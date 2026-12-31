/**
 * Tipos del dominio CARD MATCH
 * Refleja 1:1 las tablas y enums del schema de Supabase
 */

// === Enums (espejo de los enums de PostgreSQL) ===

export type CardColor = 'red' | 'blue' | 'green' | 'yellow' | 'wild';

export type CardType =
  | 'number'    // 0-9
  | 'skip'      // Salta turno
  | 'reverse'   // Invierte dirección
  | 'draw_two'  // +2
  | 'wild'      // Comodín: elige color
  | 'wild_draw_four' // +4: elige color
  | 'shuffle'   // Especial: mezcla todas las manos
  | 'blank';    // Especial: carta personalizable

export type RoomStatus = 'waiting' | 'playing' | 'finished';
export type GameMode = '1v1' | '2v2' | '3v3' | '4v4';
export type PlayDirection = 'clockwise' | 'counter_clockwise';

// === Modelos de datos ===

/** Representación de una carta individual */
export interface Card {
  color: CardColor;
  type: CardType;
  value: number | null; // 0-9 para números, null para especiales
}

/** Perfil de usuario (tabla profiles) */
export interface Profile {
  id: string;
  username: string;
  avatar_url: string | null;
  games_played: number;
  games_won: number;
  created_at: string;
}

/** Sala de juego (tabla rooms) */
export interface Room {
  id: string;
  code: string;         // Código de invitación de 6 caracteres
  host_id: string;
  status: RoomStatus;
  game_mode: GameMode;
  max_players: number;
  turn_timeout_seconds: number;
  created_at: string;
}

/** Jugador en una sala (tabla room_players) */
export interface RoomPlayer {
  id: string;
  room_id: string;
  player_id: string;
  team: number | null;    // null en 1v1
  seat_index: number;
  is_connected: boolean;
  joined_at: string;
  // Joins
  profile?: Profile;
}

/** Estado del juego (tabla games) */
export interface Game {
  id: string;
  room_id: string;
  status: 'in_progress' | 'finished';
  direction: PlayDirection;
  current_player_id: string;
  discard_pile: Card[];   // Última carta = tope
  draw_pile_count: number;
  current_color: CardColor; // Color activo (puede diferir del tope si es wild)
  winner_id: string | null;
  turn_started_at: string;
  created_at: string;
}

/** Mano de un jugador (tabla player_hands) — solo visible por su dueño */
export interface PlayerHand {
  id: string;
  game_id: string;
  player_id: string;
  cards: Card[];
  said_uno: boolean;
}

/** Movimiento registrado (tabla moves) */
export interface Move {
  id: string;
  game_id: string;
  player_id: string;
  action: 'play' | 'draw' | 'say_uno' | 'timeout';
  card_played: Card | null;
  color_chosen: CardColor | null;
  created_at: string;
}

/** Mensaje de chat (tabla chat_messages) */
export interface ChatMessage {
  id: string;
  room_id: string;
  player_id: string;
  message: string;
  created_at: string;
  // Joins
  profile?: Profile;
}

// === Vista pública del estado (vista public_game_state) ===

export interface PublicPlayerState {
  player_id: string;
  card_count: number;
  said_uno: boolean;
  username: string;
  avatar_url: string | null;
  seat_index: number;
  team: number | null;
  is_connected: boolean;
}

// === Payloads para RPCs ===

export interface CreateRoomParams {
  p_game_mode: GameMode;
  p_max_players: number;
  p_turn_timeout?: number;
}

export interface JoinRoomParams {
  p_code: string;
}

export interface PlayCardParams {
  p_game_id: string;
  p_card_index: number;
  p_chosen_color?: CardColor; // Requerido para wild y wild_draw_four
}

export interface DrawCardParams {
  p_game_id: string;
}

// === Eventos de Realtime ===

export type GameEventType =
  | 'card_played'
  | 'card_drawn'
  | 'uno_called'
  | 'turn_skipped'
  | 'direction_reversed'
  | 'draw_penalty'
  | 'shuffle_hands'
  | 'game_over';

export interface GameEvent {
  type: GameEventType;
  player_id: string;
  data?: Record<string, unknown>;
}
