-- Tournaments (owner 2026-12-15): admin-created single-elimination events played on the online rooms.
-- Rounds are drawn one at a time (random pairing, an odd player out gets a bye). Prizes are paid once (primary key on tournament_prizes).
CREATE TABLE tournaments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  status text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','registration','checkin','running','finished','cancelled')),
  size int NOT NULL CHECK (size IN (4,6,8,10,12,16,18,24,32)),
  config jsonb NOT NULL DEFAULT '{}'::jsonb,
  rounds int,
  current_round int NOT NULL DEFAULT 0,
  created_by text,
  created_at timestamptz NOT NULL DEFAULT now(),
  started_at timestamptz,
  finished_at timestamptz,
  champion_player_id uuid
);
CREATE TABLE tournament_entries (
  tournament_id uuid NOT NULL REFERENCES tournaments(id) ON DELETE CASCADE,
  player_id uuid NOT NULL REFERENCES players(id) ON DELETE CASCADE,
  registered_at timestamptz NOT NULL DEFAULT now(),
  checked_in_at timestamptz,
  deck jsonb,
  evo jsonb,
  had_bye boolean NOT NULL DEFAULT false,
  status text NOT NULL DEFAULT 'registered' CHECK (status IN ('registered','checked_in','active','eliminated','removed','dq','winner')),
  final_place int,
  PRIMARY KEY (tournament_id, player_id)
);
CREATE TABLE tournament_matches (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tournament_id uuid NOT NULL REFERENCES tournaments(id) ON DELETE CASCADE,
  round int NOT NULL,
  slot int NOT NULL,
  best_of int NOT NULL CHECK (best_of IN (1,3)),
  p0 uuid,
  p1 uuid,
  status text NOT NULL DEFAULT 'prep' CHECK (status IN ('prep','playing','done')),
  game_no int NOT NULL DEFAULT 1,
  wins int[] NOT NULL DEFAULT '{0,0}',
  games jsonb NOT NULL DEFAULT '[]'::jsonb,
  ready boolean[] NOT NULL DEFAULT '{false,false}',
  room_code text,
  prep_deadline timestamptz,
  winner_player_id uuid,
  result_reason text CHECK (result_reason IN ('played','walkover','dq','admin','bye')),
  UNIQUE (tournament_id, round, slot)
);
CREATE TABLE tournament_prizes (
  tournament_id uuid NOT NULL REFERENCES tournaments(id) ON DELETE CASCADE,
  player_id uuid NOT NULL REFERENCES players(id) ON DELETE CASCADE,
  place int NOT NULL,
  points int NOT NULL DEFAULT 0,
  coin int NOT NULL DEFAULT 0,
  paid_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (tournament_id, player_id)
);
ALTER TABLE tournaments ENABLE ROW LEVEL SECURITY;
ALTER TABLE tournament_entries ENABLE ROW LEVEL SECURITY;
ALTER TABLE tournament_matches ENABLE ROW LEVEL SECURITY;
ALTER TABLE tournament_prizes ENABLE ROW LEVEL SECURITY;
INSERT INTO feature_flags(key, enabled) VALUES ('tournament', false) ON CONFLICT (key) DO NOTHING;
