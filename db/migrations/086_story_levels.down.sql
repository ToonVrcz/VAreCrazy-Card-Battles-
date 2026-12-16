DELETE FROM campaign_rewards WHERE level <> 'hard' OR run <> 1;
ALTER TABLE campaign_rewards DROP CONSTRAINT campaign_rewards_pkey;
ALTER TABLE campaign_rewards DROP COLUMN level, DROP COLUMN run;
ALTER TABLE campaign_rewards ADD PRIMARY KEY (player_id, story_id, kind);
DROP TABLE campaign_run;
