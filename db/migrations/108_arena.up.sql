-- Arena mode (ลานประลอง, owner 2026-12-28/29). One inventory for every mode (player_cards).
-- free_base: accounts from before the mode keep the free starter cards; newer accounts own only what they were given or drew.
ALTER TABLE players ADD COLUMN free_base boolean NOT NULL DEFAULT true;
ALTER TABLE players ADD COLUMN war_ready boolean NOT NULL DEFAULT false;
UPDATE players SET war_ready = true;
CREATE TABLE arena_players (
  player_id uuid PRIMARY KEY REFERENCES players(id) ON DELETE CASCADE,
  partner text,
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE arena_players ENABLE ROW LEVEL SECURITY;
DO $$ BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN REVOKE ALL ON arena_players FROM anon; END IF;
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN REVOKE ALL ON arena_players FROM authenticated; END IF;
END $$;
-- bot games started per Bangkok day (the mode's share of the server plan's quota; rooms themselves are deleted after a day)
CREATE TABLE arena_daily (day date PRIMARY KEY, games int NOT NULL DEFAULT 0);
ALTER TABLE arena_daily ENABLE ROW LEVEL SECURITY;
DO $$ BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN REVOKE ALL ON arena_players FROM anon; END IF;
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN REVOKE ALL ON arena_players FROM authenticated; END IF;
END $$;
DO $$ BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN REVOKE ALL ON arena_daily FROM anon; END IF;
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN REVOKE ALL ON arena_daily FROM authenticated; END IF;
END $$;
