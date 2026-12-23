-- Card prizes of friendly tournament rooms (owner 2026-12-23): one row per copy the host put up. 'held' copies are out of the host's collection
-- until the champion gets them ('awarded') or they go back ('returned').
CREATE TABLE tournament_escrow (
  id bigserial PRIMARY KEY,
  tournament_id uuid NOT NULL REFERENCES tournaments(id) ON DELETE CASCADE,
  host_player_id uuid NOT NULL REFERENCES players(id) ON DELETE CASCADE,
  card_id text NOT NULL,
  status text NOT NULL DEFAULT 'held' CHECK (status IN ('held','awarded','returned')),
  winner_player_id uuid REFERENCES players(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX tournament_escrow_tid ON tournament_escrow(tournament_id);
CREATE INDEX tournament_escrow_winner ON tournament_escrow(winner_player_id);
ALTER TABLE tournament_escrow ENABLE ROW LEVEL SECURITY;
