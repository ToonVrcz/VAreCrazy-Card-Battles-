-- Story Mode: one-time rewards a player has claimed (owner 2026-12-14: after finishing the story the player gets ONE rare-tier card draw, once only).
-- The primary key makes a second claim impossible. card_id = the card that was drawn.
CREATE TABLE campaign_rewards (
  player_id uuid NOT NULL REFERENCES players(id) ON DELETE CASCADE,
  story_id text NOT NULL,
  kind text NOT NULL,
  card_id text,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (player_id, story_id, kind)
);
ALTER TABLE campaign_rewards ENABLE ROW LEVEL SECURITY;
