-- Story Mode difficulty levels (owner 2026-12-16): the player picks easy / normal / hard. Each level has its own run of the story; finishing a whole run at a level
-- gives one card draw of that level's tier, and the story can then be played again from the start (campaign_run rows of that level are cleared at the claim).
-- campaign_progress stays permanent (items, battle history). Existing progress counts as 'hard' (it was earned against the old fixed decks).
CREATE TABLE campaign_run (
  player_id uuid NOT NULL REFERENCES players(id) ON DELETE CASCADE,
  story_id text NOT NULL,
  level text NOT NULL CHECK (level IN ('easy','normal','hard')),
  duel_id text NOT NULL,
  cleared_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (player_id, story_id, level, duel_id)
);
ALTER TABLE campaign_run ENABLE ROW LEVEL SECURITY;
INSERT INTO campaign_run(player_id, story_id, level, duel_id)
  SELECT p.player_id, p.story_id, 'hard', p.duel_id FROM campaign_progress p
  WHERE NOT EXISTS (SELECT 1 FROM campaign_rewards r WHERE r.player_id=p.player_id AND r.story_id=p.story_id AND r.kind='rare_draw');
ALTER TABLE campaign_rewards ADD COLUMN level text NOT NULL DEFAULT 'hard', ADD COLUMN run int NOT NULL DEFAULT 1;
ALTER TABLE campaign_rewards DROP CONSTRAINT campaign_rewards_pkey;
ALTER TABLE campaign_rewards ADD PRIMARY KEY (player_id, story_id, kind, level, run);
