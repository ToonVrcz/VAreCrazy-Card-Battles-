-- Arena mode (ลานประลอง, owner 2026-12-28): its own card collection and partner. The main inventory and every other mode are untouched.
CREATE TABLE arena_players (
  player_id uuid PRIMARY KEY REFERENCES players(id) ON DELETE CASCADE,
  all_unlocked boolean NOT NULL DEFAULT false,   -- players who joined before the mode: every character is open to them
  partner text,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE arena_cards (
  player_id uuid NOT NULL REFERENCES players(id) ON DELETE CASCADE,
  card_id text NOT NULL,
  qty int NOT NULL CHECK (qty > 0),
  PRIMARY KEY (player_id, card_id)
);
-- bot games started per Bangkok day (the mode's share of the server plan's quota; rooms themselves are deleted after a day)
CREATE TABLE arena_daily (day date PRIMARY KEY, games int NOT NULL DEFAULT 0);
ALTER TABLE arena_daily ENABLE ROW LEVEL SECURITY;
INSERT INTO arena_players(player_id, all_unlocked) SELECT id, true FROM players WHERE NOT is_bot;
ALTER TABLE arena_players ENABLE ROW LEVEL SECURITY;
ALTER TABLE arena_cards ENABLE ROW LEVEL SECURITY;
DO $$ BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN REVOKE ALL ON arena_players, arena_cards FROM anon; END IF;
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN REVOKE ALL ON arena_players, arena_cards FROM authenticated; END IF;
END $$;
DO $$ BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN REVOKE ALL ON arena_daily FROM anon; END IF;
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN REVOKE ALL ON arena_daily FROM authenticated; END IF;
END $$;
