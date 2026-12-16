-- Minimal product funnel events (docs/ux/PLAYER_ANALYTICS_PLAN.md). Pseudonymous: player_id only (nullable), a random per-tab session id,
-- allowlisted event names and a tiny allowlisted props object. No IP, no name, no keys, no deck contents. Pruned after 90 days (lazily, on insert).
-- RLS on, no policies, API roles revoked: only the app (database owner role) reads/writes. The app tolerates the table being absent (events dropped).
CREATE TABLE player_events (
  id bigserial PRIMARY KEY,
  at timestamptz NOT NULL DEFAULT now(),
  player_id uuid REFERENCES players(id) ON DELETE SET NULL,
  session text NOT NULL,
  name text NOT NULL,
  props jsonb NOT NULL DEFAULT '{}'::jsonb
);
CREATE INDEX player_events_at ON player_events(at DESC);
CREATE INDEX player_events_name_at ON player_events(name, at DESC);
CREATE INDEX player_events_player ON player_events(player_id, at DESC);
ALTER TABLE player_events ENABLE ROW LEVEL SECURITY;
DO $$ BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN REVOKE ALL ON player_events FROM anon; END IF;
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN REVOKE ALL ON player_events FROM authenticated; END IF;
END $$;
