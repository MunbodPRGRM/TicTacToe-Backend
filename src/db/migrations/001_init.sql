CREATE TABLE users (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  username varchar(32) UNIQUE NOT NULL,
  password_hash varchar NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TYPE match_mode AS ENUM ('pvp', 'ai');
CREATE TYPE match_winner AS ENUM ('x', 'o', 'draw');
CREATE TYPE player_symbol AS ENUM ('x', 'o');

CREATE TABLE matches (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  mode match_mode NOT NULL,
  player_x_id uuid REFERENCES users(id),
  player_o_id uuid REFERENCES users(id),
  winner match_winner,
  started_at timestamptz NOT NULL DEFAULT now(),
  finished_at timestamptz
);

CREATE TABLE moves (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  match_id uuid NOT NULL REFERENCES matches(id),
  player player_symbol NOT NULL,
  cell_index smallint NOT NULL CHECK (cell_index BETWEEN 0 AND 8),
  move_number smallint NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_matches_player_x ON matches(player_x_id);
CREATE INDEX idx_matches_player_o ON matches(player_o_id);
CREATE INDEX idx_moves_match_id ON moves(match_id);
