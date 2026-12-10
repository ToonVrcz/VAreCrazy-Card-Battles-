-- Story Mode: which story duels a player has beaten (first win time + win count). Items are derived from cleared duels; Point payouts live in economy_ledger (kind 'story').
CREATE TABLE campaign_progress (
  player_id uuid NOT NULL REFERENCES players(id) ON DELETE CASCADE,
  story_id text NOT NULL,
  duel_id text NOT NULL,
  first_win_at timestamptz NOT NULL DEFAULT now(),
  wins int NOT NULL DEFAULT 1,
  PRIMARY KEY (player_id, story_id, duel_id)
);
ALTER TABLE campaign_progress ENABLE ROW LEVEL SECURITY;
