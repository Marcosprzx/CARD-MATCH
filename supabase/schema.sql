-- =============================================================
-- CARD MATCH - Esquema de base de datos para Supabase
-- Juego de cartas multijugador estilo UNO
-- =============================================================

-- Habilitar extensiones necesarias
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- =============================================================
-- TIPOS ENUMERADOS
-- =============================================================

-- Colores de cartas (incluye 'wild' para comodines)
CREATE TYPE card_color AS ENUM ('red', 'blue', 'green', 'yellow', 'wild');

-- Tipos de carta
CREATE TYPE card_type AS ENUM (
  'number',     -- Cartas numéricas 0-9
  'skip',       -- Salto de turno
  'reverse',    -- Cambio de sentido
  'draw_two',   -- +2
  'wild',       -- Comodín (elegir color)
  'wild_draw_four', -- Comodín +4
  'shuffle',    -- Especial: intercambiar manos
  'blank'       -- Especial: regla personalizada
);

-- Estado de la sala
CREATE TYPE room_status AS ENUM ('waiting', 'playing', 'finished');

-- Modo de juego
CREATE TYPE game_mode AS ENUM ('1v1', '2v2', '3v3', '4v4');

-- Dirección del juego
CREATE TYPE play_direction AS ENUM ('clockwise', 'counterclockwise');

-- =============================================================
-- TABLA: profiles
-- Perfil público del jugador (sincronizado con auth.users)
-- =============================================================
CREATE TABLE profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  username TEXT NOT NULL,
  avatar_url TEXT,
  games_played INTEGER DEFAULT 0,
  games_won INTEGER DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW(),

  CONSTRAINT username_length CHECK (char_length(username) BETWEEN 2 AND 30)
);

-- Índice para búsqueda por nombre
CREATE INDEX idx_profiles_username ON profiles(username);

-- RLS: Cualquiera puede ver perfiles, solo el dueño puede editar
ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;

CREATE POLICY "profiles_select_all" ON profiles
  FOR SELECT USING (true);

CREATE POLICY "profiles_update_own" ON profiles
  FOR UPDATE USING (auth.uid() = id);

CREATE POLICY "profiles_insert_own" ON profiles
  FOR INSERT WITH CHECK (auth.uid() = id);

-- =============================================================
-- TABLA: rooms
-- Salas de juego (lobby)
-- =============================================================
CREATE TABLE rooms (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  code TEXT NOT NULL UNIQUE,  -- Código de invitación (ej: "ABCD12")
  host_id UUID NOT NULL REFERENCES profiles(id),
  status room_status DEFAULT 'waiting',
  game_mode game_mode NOT NULL DEFAULT '1v1',
  max_players INTEGER NOT NULL DEFAULT 2,

  -- Configuración de la partida
  turn_timeout_seconds INTEGER DEFAULT 30,  -- Tiempo máximo por turno
  allow_stacking BOOLEAN DEFAULT false,     -- ¿Se pueden apilar +2/+4?
  custom_rules JSONB DEFAULT '{}',          -- Reglas especiales (blank card)

  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW(),

  CONSTRAINT valid_max_players CHECK (max_players IN (2, 4, 6, 8)),
  CONSTRAINT valid_timeout CHECK (turn_timeout_seconds BETWEEN 10 AND 120)
);

-- Índices
CREATE INDEX idx_rooms_code ON rooms(code);
CREATE INDEX idx_rooms_status ON rooms(status);

-- RLS
ALTER TABLE rooms ENABLE ROW LEVEL SECURITY;

-- Cualquiera autenticado puede ver salas en espera
CREATE POLICY "rooms_select_authenticated" ON rooms
  FOR SELECT USING (auth.uid() IS NOT NULL);

-- Solo usuarios autenticados pueden crear salas
CREATE POLICY "rooms_insert_authenticated" ON rooms
  FOR INSERT WITH CHECK (auth.uid() = host_id);

-- Solo el host puede actualizar configuración de la sala
CREATE POLICY "rooms_update_host" ON rooms
  FOR UPDATE USING (auth.uid() = host_id);

-- =============================================================
-- TABLA: room_players
-- Jugadores dentro de una sala (con asignación de equipo)
-- =============================================================
CREATE TABLE room_players (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  room_id UUID NOT NULL REFERENCES rooms(id) ON DELETE CASCADE,
  player_id UUID NOT NULL REFERENCES profiles(id),
  team INTEGER,              -- NULL para 1v1, 1 o 2 para equipos
  seat_position INTEGER NOT NULL,  -- Orden de asiento (0-7)
  is_ready BOOLEAN DEFAULT false,
  is_connected BOOLEAN DEFAULT true,
  last_seen_at TIMESTAMPTZ DEFAULT NOW(),
  joined_at TIMESTAMPTZ DEFAULT NOW(),

  CONSTRAINT unique_player_in_room UNIQUE (room_id, player_id),
  CONSTRAINT unique_seat_in_room UNIQUE (room_id, seat_position),
  CONSTRAINT valid_team CHECK (team IS NULL OR team IN (1, 2)),
  CONSTRAINT valid_seat CHECK (seat_position BETWEEN 0 AND 7)
);

-- Índices
CREATE INDEX idx_room_players_room ON room_players(room_id);
CREATE INDEX idx_room_players_player ON room_players(player_id);

-- RLS
ALTER TABLE room_players ENABLE ROW LEVEL SECURITY;

-- Los jugadores de la sala pueden ver a todos los de esa sala
CREATE POLICY "room_players_select" ON room_players
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM room_players rp
      WHERE rp.room_id = room_players.room_id
      AND rp.player_id = auth.uid()
    )
  );

-- Solo uno mismo puede insertarse (vía RPC join_room)
CREATE POLICY "room_players_insert" ON room_players
  FOR INSERT WITH CHECK (auth.uid() = player_id);

-- Solo uno mismo puede actualizar su estado (ready, connected)
CREATE POLICY "room_players_update_own" ON room_players
  FOR UPDATE USING (auth.uid() = player_id);

-- =============================================================
-- TABLA: games
-- Partida activa (una por sala cuando status='playing')
-- =============================================================
CREATE TABLE games (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  room_id UUID NOT NULL REFERENCES rooms(id) ON DELETE CASCADE,

  -- Estado del juego
  status TEXT NOT NULL DEFAULT 'in_progress'
    CHECK (status IN ('in_progress', 'finished', 'abandoned')),
  direction play_direction DEFAULT 'clockwise',
  current_player_id UUID REFERENCES profiles(id),
  current_color card_color,        -- Color activo (tras comodín)

  -- Pila de descarte (última carta visible)
  discard_top JSONB,  -- {color, type, value}

  -- Barajas (arrays de cartas como JSONB)
  draw_pile JSONB NOT NULL DEFAULT '[]',  -- Mazo de robo
  discard_pile JSONB NOT NULL DEFAULT '[]',  -- Pila de descarte completa

  -- Control de turno
  turn_number INTEGER DEFAULT 0,
  turn_started_at TIMESTAMPTZ DEFAULT NOW(),
  cards_to_draw INTEGER DEFAULT 0,  -- Acumulador para +2/+4 apilados

  -- Resultado
  winner_id UUID REFERENCES profiles(id),
  winner_team INTEGER,

  -- Flags de estado
  has_said_uno JSONB DEFAULT '{}',  -- {player_id: true/false}

  started_at TIMESTAMPTZ DEFAULT NOW(),
  finished_at TIMESTAMPTZ,

  CONSTRAINT one_active_game_per_room UNIQUE (room_id, status)
);

-- Índices
CREATE INDEX idx_games_room ON games(room_id);
CREATE INDEX idx_games_current_player ON games(current_player_id);

-- RLS
ALTER TABLE games ENABLE ROW LEVEL SECURITY;

-- Los jugadores de la sala pueden ver el juego
CREATE POLICY "games_select_room_players" ON games
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM room_players rp
      WHERE rp.room_id = games.room_id
      AND rp.player_id = auth.uid()
    )
  );

-- Solo el servidor (via RPC/Edge Function con service_role) puede modificar
-- Los jugadores interactúan SOLO vía RPCs que validan las jugadas

-- =============================================================
-- TABLA: player_hands
-- Mano de cada jugador (separada para control de visibilidad)
-- =============================================================
CREATE TABLE player_hands (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  game_id UUID NOT NULL REFERENCES games(id) ON DELETE CASCADE,
  player_id UUID NOT NULL REFERENCES profiles(id),
  cards JSONB NOT NULL DEFAULT '[]',  -- [{color, type, value}, ...]
  card_count INTEGER GENERATED ALWAYS AS (jsonb_array_length(cards)) STORED,

  CONSTRAINT unique_hand_per_game UNIQUE (game_id, player_id)
);

-- Índices
CREATE INDEX idx_player_hands_game ON player_hands(game_id);
CREATE INDEX idx_player_hands_player ON player_hands(player_id);

-- RLS: Solo puedes ver TU propia mano (crítico para evitar trampas)
ALTER TABLE player_hands ENABLE ROW LEVEL SECURITY;

CREATE POLICY "hands_select_own" ON player_hands
  FOR SELECT USING (auth.uid() = player_id);

-- Para que otros jugadores vean CUÁNTAS cartas tienes (no cuáles)
-- se usa card_count vía una vista o función RPC

-- =============================================================
-- TABLA: moves
-- Historial de jugadas (log inmutable para replay y anti-trampas)
-- =============================================================
CREATE TABLE moves (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  game_id UUID NOT NULL REFERENCES games(id) ON DELETE CASCADE,
  player_id UUID NOT NULL REFERENCES profiles(id),
  turn_number INTEGER NOT NULL,

  -- Tipo de acción
  action TEXT NOT NULL CHECK (action IN (
    'play_card',    -- Jugar una carta
    'draw_card',    -- Robar del mazo
    'say_uno',      -- Decir UNO
    'challenge_uno', -- Retar a quien no dijo UNO
    'choose_color', -- Elegir color tras comodín
    'timeout',      -- Se acabó el tiempo del turno
    'shuffle_swap',  -- Carta especial: intercambiar
    'custom_rule'   -- Carta especial: regla personalizada
  )),

  -- Datos de la jugada
  card_played JSONB,         -- Carta jugada (si aplica)
  chosen_color card_color,   -- Color elegido (si comodín)
  target_player_id UUID REFERENCES profiles(id),  -- Objetivo (shuffle)
  metadata JSONB DEFAULT '{}',  -- Datos extra

  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Índices
CREATE INDEX idx_moves_game ON moves(game_id);
CREATE INDEX idx_moves_game_turn ON moves(game_id, turn_number);

-- RLS: Los jugadores de la partida pueden ver el historial
ALTER TABLE moves ENABLE ROW LEVEL SECURITY;

CREATE POLICY "moves_select_game_players" ON moves
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM games g
      JOIN room_players rp ON rp.room_id = g.room_id
      WHERE g.id = moves.game_id
      AND rp.player_id = auth.uid()
    )
  );

-- =============================================================
-- TABLA: chat_messages
-- Chat de la sala (antes, durante y después de la partida)
-- =============================================================
CREATE TABLE chat_messages (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  room_id UUID NOT NULL REFERENCES rooms(id) ON DELETE CASCADE,
  player_id UUID NOT NULL REFERENCES profiles(id),
  message TEXT NOT NULL,
  is_system BOOLEAN DEFAULT false,  -- Mensajes del sistema ("Juan jugó +4")
  created_at TIMESTAMPTZ DEFAULT NOW(),

  CONSTRAINT message_length CHECK (char_length(message) BETWEEN 1 AND 500)
);

-- Índice para ordenar por tiempo
CREATE INDEX idx_chat_room_time ON chat_messages(room_id, created_at);

-- RLS
ALTER TABLE chat_messages ENABLE ROW LEVEL SECURITY;

CREATE POLICY "chat_select_room_players" ON chat_messages
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM room_players rp
      WHERE rp.room_id = chat_messages.room_id
      AND rp.player_id = auth.uid()
    )
  );

CREATE POLICY "chat_insert_room_players" ON chat_messages
  FOR INSERT WITH CHECK (
    auth.uid() = player_id
    AND EXISTS (
      SELECT 1 FROM room_players rp
      WHERE rp.room_id = chat_messages.room_id
      AND rp.player_id = auth.uid()
    )
  );

-- =============================================================
-- FUNCIONES RPC PRINCIPALES
-- =============================================================

-- -------------------------------------------------
-- RPC: create_room
-- Crea una sala y agrega al host como primer jugador
-- -------------------------------------------------
CREATE OR REPLACE FUNCTION create_room(
  p_game_mode game_mode DEFAULT '1v1',
  p_turn_timeout INTEGER DEFAULT 30
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER  -- Se ejecuta con permisos del servidor
AS $$
DECLARE
  v_room_id UUID;
  v_code TEXT;
  v_max_players INTEGER;
BEGIN
  -- Determinar máximo de jugadores según modo
  v_max_players := CASE p_game_mode
    WHEN '1v1' THEN 2
    WHEN '2v2' THEN 4
    WHEN '3v3' THEN 6
    WHEN '4v4' THEN 8
  END;

  -- Generar código único de 6 caracteres
  LOOP
    v_code := upper(substr(md5(random()::text), 1, 6));
    EXIT WHEN NOT EXISTS (
      SELECT 1 FROM rooms WHERE code = v_code AND status = 'waiting'
    );
  END LOOP;

  -- Crear la sala
  INSERT INTO rooms (id, code, host_id, game_mode, max_players, turn_timeout_seconds)
  VALUES (uuid_generate_v4(), v_code, auth.uid(), p_game_mode, v_max_players, p_turn_timeout)
  RETURNING id INTO v_room_id;

  -- Agregar al host como primer jugador (seat 0, team 1 si aplica)
  INSERT INTO room_players (room_id, player_id, seat_position, team, is_ready)
  VALUES (
    v_room_id,
    auth.uid(),
    0,
    CASE WHEN p_game_mode != '1v1' THEN 1 ELSE NULL END,
    true
  );

  RETURN jsonb_build_object(
    'room_id', v_room_id,
    'code', v_code,
    'game_mode', p_game_mode,
    'max_players', v_max_players
  );
END;
$$;

-- -------------------------------------------------
-- RPC: join_room
-- Un jugador se une a una sala con código de invitación
-- -------------------------------------------------
CREATE OR REPLACE FUNCTION join_room(p_code TEXT)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_room RECORD;
  v_current_count INTEGER;
  v_seat INTEGER;
  v_team INTEGER;
BEGIN
  -- Buscar la sala
  SELECT * INTO v_room
  FROM rooms
  WHERE code = upper(p_code) AND status = 'waiting';

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Sala no encontrada o ya comenzó';
  END IF;

  -- Verificar que no esté ya en la sala
  IF EXISTS (
    SELECT 1 FROM room_players
    WHERE room_id = v_room.id AND player_id = auth.uid()
  ) THEN
    RAISE EXCEPTION 'Ya estás en esta sala';
  END IF;

  -- Contar jugadores actuales
  SELECT COUNT(*) INTO v_current_count
  FROM room_players WHERE room_id = v_room.id;

  IF v_current_count >= v_room.max_players THEN
    RAISE EXCEPTION 'La sala está llena';
  END IF;

  -- Asignar seat (siguiente disponible)
  v_seat := v_current_count;

  -- Asignar equipo (alternado: 1,2,1,2,...)
  IF v_room.game_mode != '1v1' THEN
    v_team := CASE WHEN v_seat % 2 = 0 THEN 1 ELSE 2 END;
  END IF;

  -- Insertar jugador
  INSERT INTO room_players (room_id, player_id, seat_position, team)
  VALUES (v_room.id, auth.uid(), v_seat, v_team);

  RETURN jsonb_build_object(
    'room_id', v_room.id,
    'seat', v_seat,
    'team', v_team,
    'players_count', v_current_count + 1,
    'max_players', v_room.max_players
  );
END;
$$;

-- -------------------------------------------------
-- RPC: start_game
-- El host inicia la partida: baraja, reparte 7 cartas,
-- voltea primera carta del mazo
-- -------------------------------------------------
CREATE OR REPLACE FUNCTION start_game(p_room_id UUID)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_room RECORD;
  v_players RECORD;
  v_deck JSONB;
  v_card JSONB;
  v_hand JSONB;
  v_game_id UUID;
  v_first_card JSONB;
  v_player_ids UUID[];
  v_current_idx INTEGER;
  v_i INTEGER;
  v_j INTEGER;
BEGIN
  -- Verificar que el caller es el host
  SELECT * INTO v_room FROM rooms WHERE id = p_room_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Sala no encontrada';
  END IF;

  IF v_room.host_id != auth.uid() THEN
    RAISE EXCEPTION 'Solo el host puede iniciar la partida';
  END IF;

  IF v_room.status != 'waiting' THEN
    RAISE EXCEPTION 'La partida ya comenzó';
  END IF;

  -- Obtener IDs de jugadores en orden de asiento
  SELECT array_agg(player_id ORDER BY seat_position) INTO v_player_ids
  FROM room_players WHERE room_id = p_room_id;

  IF array_length(v_player_ids, 1) < 2 THEN
    RAISE EXCEPTION 'Se necesitan al menos 2 jugadores';
  END IF;

  -- Construir la baraja estándar de 108 + 2 cartas especiales
  v_deck := build_deck();

  -- Barajar (Fisher-Yates en JSONB)
  v_deck := shuffle_deck(v_deck);

  -- Crear el game
  INSERT INTO games (room_id, current_player_id, draw_pile)
  VALUES (p_room_id, v_player_ids[1], v_deck)
  RETURNING id INTO v_game_id;

  -- Repartir 7 cartas a cada jugador
  FOR v_i IN 1..array_length(v_player_ids, 1) LOOP
    v_hand := '[]'::jsonb;
    FOR v_j IN 1..7 LOOP
      -- Sacar carta del tope del mazo
      v_card := v_deck->0;
      v_deck := v_deck - 0;  -- Quitar primera carta
      v_hand := v_hand || jsonb_build_array(v_card);
    END LOOP;

    -- Insertar mano del jugador
    INSERT INTO player_hands (game_id, player_id, cards)
    VALUES (v_game_id, v_player_ids[v_i], v_hand);
  END LOOP;

  -- Voltear primera carta del mazo (si es comodín, re-voltear)
  LOOP
    v_first_card := v_deck->0;
    v_deck := v_deck - 0;
    EXIT WHEN (v_first_card->>'type') NOT IN ('wild', 'wild_draw_four');
    -- Si sale comodín, se devuelve al fondo y se saca otra
    v_deck := v_deck || jsonb_build_array(v_first_card);
  END LOOP;

  -- Actualizar el game con el mazo restante y la primera carta
  UPDATE games SET
    draw_pile = v_deck,
    discard_top = v_first_card,
    discard_pile = jsonb_build_array(v_first_card),
    current_color = (v_first_card->>'color')::card_color,
    turn_started_at = NOW()
  WHERE id = v_game_id;

  -- Aplicar efecto de la primera carta (skip, reverse, +2)
  PERFORM apply_first_card_effect(v_game_id, v_first_card, v_player_ids);

  -- Marcar sala como jugando
  UPDATE rooms SET status = 'playing', updated_at = NOW()
  WHERE id = p_room_id;

  RETURN jsonb_build_object(
    'game_id', v_game_id,
    'first_card', v_first_card,
    'player_count', array_length(v_player_ids, 1)
  );
END;
$$;

-- -------------------------------------------------
-- RPC: play_card
-- Un jugador intenta jugar una carta de su mano
-- -------------------------------------------------
CREATE OR REPLACE FUNCTION play_card(
  p_game_id UUID,
  p_card_index INTEGER,       -- Índice de la carta en la mano
  p_chosen_color card_color DEFAULT NULL  -- Para comodines
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_game RECORD;
  v_hand RECORD;
  v_card JSONB;
  v_card_type TEXT;
  v_card_color TEXT;
  v_next_player UUID;
  v_player_ids UUID[];
  v_remaining_cards INTEGER;
BEGIN
  -- Obtener estado del juego con lock para evitar race conditions
  SELECT * INTO v_game FROM games WHERE id = p_game_id FOR UPDATE;

  IF NOT FOUND OR v_game.status != 'in_progress' THEN
    RAISE EXCEPTION 'Partida no encontrada o finalizada';
  END IF;

  -- Verificar que es el turno del jugador
  IF v_game.current_player_id != auth.uid() THEN
    RAISE EXCEPTION 'No es tu turno';
  END IF;

  -- Obtener la mano del jugador
  SELECT * INTO v_hand FROM player_hands
  WHERE game_id = p_game_id AND player_id = auth.uid() FOR UPDATE;

  -- Validar índice de carta
  IF p_card_index < 0 OR p_card_index >= jsonb_array_length(v_hand.cards) THEN
    RAISE EXCEPTION 'Índice de carta inválido';
  END IF;

  -- Obtener la carta seleccionada
  v_card := v_hand.cards->p_card_index;
  v_card_type := v_card->>'type';
  v_card_color := v_card->>'color';

  -- Validar que la carta es jugable
  IF NOT is_card_playable(v_card, v_game.discard_top, v_game.current_color) THEN
    RAISE EXCEPTION 'Carta no jugable: no coincide en color, número ni tipo';
  END IF;

  -- Validar que los comodines tienen color elegido
  IF v_card_type IN ('wild', 'wild_draw_four') AND p_chosen_color IS NULL THEN
    RAISE EXCEPTION 'Debes elegir un color para el comodín';
  END IF;
  IF v_card_type IN ('wild', 'wild_draw_four') AND p_chosen_color = 'wild' THEN
    RAISE EXCEPTION 'El color elegido no puede ser wild';
  END IF;

  -- Remover carta de la mano
  UPDATE player_hands SET
    cards = cards - p_card_index
  WHERE game_id = p_game_id AND player_id = auth.uid();

  v_remaining_cards := jsonb_array_length(v_hand.cards) - 1;

  -- Registrar la jugada en el historial
  INSERT INTO moves (game_id, player_id, turn_number, action, card_played, chosen_color)
  VALUES (p_game_id, auth.uid(), v_game.turn_number, 'play_card', v_card, p_chosen_color);

  -- Determinar el nuevo color activo
  -- (el color de la carta, o el elegido si es comodín)

  -- Obtener lista de jugadores para calcular siguiente turno
  SELECT array_agg(rp.player_id ORDER BY rp.seat_position) INTO v_player_ids
  FROM room_players rp WHERE rp.room_id = v_game.room_id;

  -- Aplicar efecto de la carta y avanzar turno
  PERFORM apply_card_effect(
    p_game_id, v_card, p_chosen_color, v_player_ids, v_game
  );

  -- Verificar si el jugador ganó (0 cartas)
  IF v_remaining_cards = 0 THEN
    PERFORM finish_game(p_game_id, auth.uid());
  END IF;

  -- Verificar UNO: si queda 1 carta y no ha dicho UNO → penalización
  -- (se verifica en un challenge posterior)

  RETURN jsonb_build_object(
    'success', true,
    'card_played', v_card,
    'remaining_cards', v_remaining_cards
  );
END;
$$;

-- -------------------------------------------------
-- RPC: draw_card
-- El jugador roba una carta del mazo
-- -------------------------------------------------
CREATE OR REPLACE FUNCTION draw_card(p_game_id UUID)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_game RECORD;
  v_card JSONB;
  v_new_draw_pile JSONB;
  v_cards_to_draw INTEGER;
  v_drawn_cards JSONB := '[]'::jsonb;
  v_i INTEGER;
BEGIN
  SELECT * INTO v_game FROM games WHERE id = p_game_id FOR UPDATE;

  IF v_game.current_player_id != auth.uid() THEN
    RAISE EXCEPTION 'No es tu turno';
  END IF;

  -- Determinar cuántas cartas robar (1 normal, o N por +2/+4 acumulados)
  v_cards_to_draw := GREATEST(1, v_game.cards_to_draw);
  v_new_draw_pile := v_game.draw_pile;

  FOR v_i IN 1..v_cards_to_draw LOOP
    -- Si el mazo está vacío, reciclar la pila de descarte
    IF jsonb_array_length(v_new_draw_pile) = 0 THEN
      v_new_draw_pile := shuffle_deck(
        v_game.discard_pile - (jsonb_array_length(v_game.discard_pile) - 1)
      );
      -- Dejar solo la última carta en descarte
      UPDATE games SET discard_pile = jsonb_build_array(v_game.discard_top)
      WHERE id = p_game_id;
    END IF;

    v_card := v_new_draw_pile->0;
    v_new_draw_pile := v_new_draw_pile - 0;
    v_drawn_cards := v_drawn_cards || jsonb_build_array(v_card);
  END LOOP;

  -- Agregar cartas a la mano del jugador
  UPDATE player_hands SET
    cards = cards || v_drawn_cards
  WHERE game_id = p_game_id AND player_id = auth.uid();

  -- Actualizar mazo y resetear acumulador
  UPDATE games SET
    draw_pile = v_new_draw_pile,
    cards_to_draw = 0,
    turn_number = turn_number + 1,
    turn_started_at = NOW()
  WHERE id = p_game_id;

  -- Avanzar al siguiente jugador (si robó por +2/+4, pierde turno)
  IF v_game.cards_to_draw > 0 THEN
    PERFORM advance_turn(p_game_id);
  END IF;

  -- Registrar jugada
  INSERT INTO moves (game_id, player_id, turn_number, action, metadata)
  VALUES (p_game_id, auth.uid(), v_game.turn_number, 'draw_card',
    jsonb_build_object('count', v_cards_to_draw));

  RETURN jsonb_build_object(
    'success', true,
    'cards_drawn', v_drawn_cards,
    'count', v_cards_to_draw
  );
END;
$$;

-- -------------------------------------------------
-- RPC: say_uno
-- El jugador dice UNO cuando le queda 1 carta
-- -------------------------------------------------
CREATE OR REPLACE FUNCTION say_uno(p_game_id UUID)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_hand RECORD;
BEGIN
  SELECT * INTO v_hand FROM player_hands
  WHERE game_id = p_game_id AND player_id = auth.uid();

  IF v_hand.card_count != 1 THEN
    RAISE EXCEPTION 'Solo puedes decir UNO cuando tienes 1 carta';
  END IF;

  -- Marcar que dijo UNO
  UPDATE games SET
    has_said_uno = has_said_uno || jsonb_build_object(auth.uid()::text, true)
  WHERE id = p_game_id;

  INSERT INTO moves (game_id, player_id, turn_number, action)
  SELECT p_game_id, auth.uid(), turn_number, 'say_uno'
  FROM games WHERE id = p_game_id;

  RETURN jsonb_build_object('success', true);
END;
$$;

-- =============================================================
-- FUNCIONES AUXILIARES
-- =============================================================

-- Construir baraja de 110 cartas (108 estándar + 2 especiales)
CREATE OR REPLACE FUNCTION build_deck()
RETURNS JSONB
LANGUAGE plpgsql
AS $$
DECLARE
  v_deck JSONB := '[]'::jsonb;
  v_colors TEXT[] := ARRAY['red', 'blue', 'green', 'yellow'];
  v_color TEXT;
  v_i INTEGER;
BEGIN
  FOREACH v_color IN ARRAY v_colors LOOP
    -- Un 0 por color
    v_deck := v_deck || jsonb_build_array(
      jsonb_build_object('color', v_color, 'type', 'number', 'value', 0)
    );

    -- Dos de cada número 1-9 por color
    FOR v_i IN 1..9 LOOP
      v_deck := v_deck || jsonb_build_array(
        jsonb_build_object('color', v_color, 'type', 'number', 'value', v_i),
        jsonb_build_object('color', v_color, 'type', 'number', 'value', v_i)
      );
    END LOOP;

    -- Dos Skip, Reverse, Draw Two por color
    v_deck := v_deck || jsonb_build_array(
      jsonb_build_object('color', v_color, 'type', 'skip', 'value', null),
      jsonb_build_object('color', v_color, 'type', 'skip', 'value', null),
      jsonb_build_object('color', v_color, 'type', 'reverse', 'value', null),
      jsonb_build_object('color', v_color, 'type', 'reverse', 'value', null),
      jsonb_build_object('color', v_color, 'type', 'draw_two', 'value', null),
      jsonb_build_object('color', v_color, 'type', 'draw_two', 'value', null)
    );
  END LOOP;

  -- 4 Wild y 4 Wild +4
  FOR v_i IN 1..4 LOOP
    v_deck := v_deck || jsonb_build_array(
      jsonb_build_object('color', 'wild', 'type', 'wild', 'value', null),
      jsonb_build_object('color', 'wild', 'type', 'wild_draw_four', 'value', null)
    );
  END LOOP;

  -- 2 cartas especiales personalizadas
  v_deck := v_deck || jsonb_build_array(
    jsonb_build_object('color', 'wild', 'type', 'shuffle', 'value', null),
    jsonb_build_object('color', 'wild', 'type', 'blank', 'value', null)
  );

  RETURN v_deck;
END;
$$;

-- Barajar un deck JSONB usando Fisher-Yates
CREATE OR REPLACE FUNCTION shuffle_deck(p_deck JSONB)
RETURNS JSONB
LANGUAGE plpgsql
AS $$
DECLARE
  v_len INTEGER := jsonb_array_length(p_deck);
  v_arr JSONB[] := ARRAY[]::JSONB[];
  v_i INTEGER;
  v_j INTEGER;
  v_temp JSONB;
BEGIN
  -- Convertir a array nativo para eficiencia
  FOR v_i IN 0..v_len-1 LOOP
    v_arr := v_arr || p_deck->v_i;
  END LOOP;

  -- Fisher-Yates shuffle
  FOR v_i IN REVERSE v_len-1..1 LOOP
    v_j := floor(random() * (v_i + 1))::integer;
    v_temp := v_arr[v_i + 1];
    v_arr[v_i + 1] := v_arr[v_j + 1];
    v_arr[v_j + 1] := v_temp;
  END LOOP;

  -- Reconstruir JSONB array
  p_deck := '[]'::jsonb;
  FOR v_i IN 1..v_len LOOP
    p_deck := p_deck || jsonb_build_array(v_arr[v_i]);
  END LOOP;

  RETURN p_deck;
END;
$$;

-- Verificar si una carta es jugable sobre el descarte actual
CREATE OR REPLACE FUNCTION is_card_playable(
  p_card JSONB,
  p_discard_top JSONB,
  p_current_color card_color
)
RETURNS BOOLEAN
LANGUAGE plpgsql
AS $$
DECLARE
  v_card_type TEXT := p_card->>'type';
  v_card_color TEXT := p_card->>'color';
  v_discard_type TEXT := p_discard_top->>'type';
BEGIN
  -- Los comodines siempre son jugables
  IF v_card_type IN ('wild', 'wild_draw_four', 'shuffle', 'blank') THEN
    RETURN true;
  END IF;

  -- Coincide en color (con el color activo, no el de la carta del descarte)
  IF v_card_color = p_current_color::text THEN
    RETURN true;
  END IF;

  -- Coincide en número (solo numéricas)
  IF v_card_type = 'number' AND v_discard_type = 'number'
     AND (p_card->>'value') = (p_discard_top->>'value') THEN
    RETURN true;
  END IF;

  -- Coincide en tipo de acción (skip sobre skip, reverse sobre reverse, etc.)
  IF v_card_type = v_discard_type AND v_card_type != 'number' THEN
    RETURN true;
  END IF;

  RETURN false;
END;
$$;

-- Avanzar al siguiente jugador en el turno
CREATE OR REPLACE FUNCTION advance_turn(p_game_id UUID)
RETURNS VOID
LANGUAGE plpgsql
AS $$
DECLARE
  v_game RECORD;
  v_player_ids UUID[];
  v_current_idx INTEGER;
  v_next_idx INTEGER;
  v_len INTEGER;
BEGIN
  SELECT * INTO v_game FROM games WHERE id = p_game_id;

  SELECT array_agg(player_id ORDER BY seat_position) INTO v_player_ids
  FROM room_players WHERE room_id = v_game.room_id;

  v_len := array_length(v_player_ids, 1);

  -- Encontrar índice actual
  FOR v_current_idx IN 1..v_len LOOP
    EXIT WHEN v_player_ids[v_current_idx] = v_game.current_player_id;
  END LOOP;

  -- Calcular siguiente según dirección
  IF v_game.direction = 'clockwise' THEN
    v_next_idx := ((v_current_idx) % v_len) + 1;
  ELSE
    v_next_idx := ((v_current_idx - 2 + v_len) % v_len) + 1;
  END IF;

  UPDATE games SET
    current_player_id = v_player_ids[v_next_idx],
    turn_number = turn_number + 1,
    turn_started_at = NOW()
  WHERE id = p_game_id;
END;
$$;

-- Aplicar efecto de una carta jugada
CREATE OR REPLACE FUNCTION apply_card_effect(
  p_game_id UUID,
  p_card JSONB,
  p_chosen_color card_color,
  p_player_ids UUID[],
  p_game RECORD
)
RETURNS VOID
LANGUAGE plpgsql
AS $$
DECLARE
  v_card_type TEXT := p_card->>'type';
  v_new_color card_color;
BEGIN
  -- Determinar nuevo color
  IF v_card_type IN ('wild', 'wild_draw_four', 'shuffle', 'blank') THEN
    v_new_color := p_chosen_color;
  ELSE
    v_new_color := (p_card->>'color')::card_color;
  END IF;

  -- Actualizar descarte y color
  UPDATE games SET
    discard_top = p_card,
    discard_pile = discard_pile || jsonb_build_array(p_card),
    current_color = v_new_color
  WHERE id = p_game_id;

  -- Aplicar efecto según tipo
  CASE v_card_type
    WHEN 'skip' THEN
      -- Avanzar dos turnos (saltar al siguiente)
      PERFORM advance_turn(p_game_id);
      PERFORM advance_turn(p_game_id);

    WHEN 'reverse' THEN
      -- Cambiar dirección
      UPDATE games SET
        direction = CASE direction
          WHEN 'clockwise' THEN 'counterclockwise'::play_direction
          ELSE 'clockwise'::play_direction
        END
      WHERE id = p_game_id;
      -- En 1v1, reverse actúa como skip
      IF array_length(p_player_ids, 1) = 2 THEN
        PERFORM advance_turn(p_game_id);
        PERFORM advance_turn(p_game_id);
      ELSE
        PERFORM advance_turn(p_game_id);
      END IF;

    WHEN 'draw_two' THEN
      -- Acumular +2 y avanzar
      UPDATE games SET cards_to_draw = cards_to_draw + 2
      WHERE id = p_game_id;
      PERFORM advance_turn(p_game_id);

    WHEN 'wild_draw_four' THEN
      -- Acumular +4 y avanzar
      UPDATE games SET cards_to_draw = cards_to_draw + 4
      WHERE id = p_game_id;
      PERFORM advance_turn(p_game_id);

    WHEN 'wild' THEN
      -- Solo cambia de color, ya aplicado arriba
      PERFORM advance_turn(p_game_id);

    WHEN 'number' THEN
      -- Carta numérica: solo avanza turno
      PERFORM advance_turn(p_game_id);

    ELSE
      -- shuffle, blank → avanzar turno (lógica extra se maneja en frontend)
      PERFORM advance_turn(p_game_id);
  END CASE;
END;
$$;

-- Aplicar efecto de la primera carta volteada
CREATE OR REPLACE FUNCTION apply_first_card_effect(
  p_game_id UUID,
  p_card JSONB,
  p_player_ids UUID[]
)
RETURNS VOID
LANGUAGE plpgsql
AS $$
DECLARE
  v_card_type TEXT := p_card->>'type';
BEGIN
  CASE v_card_type
    WHEN 'skip' THEN
      -- El primer jugador pierde su turno
      PERFORM advance_turn(p_game_id);
    WHEN 'reverse' THEN
      -- Cambiar dirección, el último jugador empieza
      UPDATE games SET direction = 'counterclockwise' WHERE id = p_game_id;
      PERFORM advance_turn(p_game_id);
    WHEN 'draw_two' THEN
      -- El primer jugador roba 2
      UPDATE games SET cards_to_draw = 2 WHERE id = p_game_id;
    ELSE
      -- Numéricas: sin efecto especial
      NULL;
  END CASE;
END;
$$;

-- Finalizar partida
CREATE OR REPLACE FUNCTION finish_game(
  p_game_id UUID,
  p_winner_id UUID
)
RETURNS VOID
LANGUAGE plpgsql
AS $$
DECLARE
  v_game RECORD;
  v_winner_team INTEGER;
BEGIN
  SELECT * INTO v_game FROM games WHERE id = p_game_id;

  -- Determinar equipo ganador si aplica
  SELECT team INTO v_winner_team
  FROM room_players
  WHERE room_id = v_game.room_id AND player_id = p_winner_id;

  -- Marcar partida como finalizada
  UPDATE games SET
    status = 'finished',
    winner_id = p_winner_id,
    winner_team = v_winner_team,
    finished_at = NOW()
  WHERE id = p_game_id;

  -- Marcar sala como finalizada
  UPDATE rooms SET status = 'finished', updated_at = NOW()
  WHERE id = v_game.room_id;

  -- Actualizar estadísticas de los jugadores
  UPDATE profiles SET games_played = games_played + 1
  WHERE id IN (
    SELECT player_id FROM room_players WHERE room_id = v_game.room_id
  );

  UPDATE profiles SET games_won = games_won + 1
  WHERE id = p_winner_id;
END;
$$;

-- =============================================================
-- REALTIME: Habilitar publicaciones para las tablas clave
-- =============================================================
-- Estas tablas emitirán eventos via Realtime (CDC)
ALTER PUBLICATION supabase_realtime ADD TABLE games;
ALTER PUBLICATION supabase_realtime ADD TABLE room_players;
ALTER PUBLICATION supabase_realtime ADD TABLE chat_messages;
ALTER PUBLICATION supabase_realtime ADD TABLE moves;

-- NOTA: player_hands NO se publica por Realtime para evitar
-- exponer cartas de otros jugadores. Se usa una vista/RPC
-- que solo devuelve card_count de los rivales.

-- =============================================================
-- VISTA: Estado público del juego (lo que todos ven)
-- =============================================================
CREATE OR REPLACE VIEW public_game_state AS
SELECT
  g.id AS game_id,
  g.room_id,
  g.status,
  g.direction,
  g.current_player_id,
  g.current_color,
  g.discard_top,
  g.turn_number,
  g.turn_started_at,
  g.cards_to_draw,
  g.winner_id,
  g.winner_team,
  g.has_said_uno,
  jsonb_array_length(g.draw_pile) AS draw_pile_count,
  -- Conteo de cartas por jugador (sin revelar cuáles son)
  (
    SELECT jsonb_object_agg(ph.player_id::text, ph.card_count)
    FROM player_hands ph WHERE ph.game_id = g.id
  ) AS player_card_counts
FROM games g;

-- =============================================================
-- TRIGGER: Crear perfil automáticamente al registrarse
-- =============================================================
CREATE OR REPLACE FUNCTION handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  INSERT INTO profiles (id, username)
  VALUES (
    NEW.id,
    COALESCE(
      NEW.raw_user_meta_data->>'username',
      'Jugador_' || substr(NEW.id::text, 1, 8)
    )
  );
  RETURN NEW;
END;
$$;

CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION handle_new_user();
