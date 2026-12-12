-- Story Mode battle records: one row per finished Story duel of a logged-in player (win or loss). Display only; rewards/progress stay in campaign_progress + economy_ledger.
CREATE TABLE campaign_duel_log (
  id bigserial PRIMARY KEY,
  player_id uuid NOT NULL REFERENCES players(id) ON DELETE CASCADE,
  story_id text NOT NULL,
  duel_id text NOT NULL,
  won boolean NOT NULL,
  turns int NOT NULL DEFAULT 0,
  finished_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX campaign_duel_log_player ON campaign_duel_log (player_id, story_id, finished_at DESC);
ALTER TABLE campaign_duel_log ENABLE ROW LEVEL SECURITY;
