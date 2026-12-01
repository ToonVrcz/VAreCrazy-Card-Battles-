-- Daily missions: progress is derived from pvp_match_players (no extra state); only the claim is stored so a reward is paid once per day.
CREATE TABLE mission_claims (
  player_id uuid NOT NULL REFERENCES players(id) ON DELETE CASCADE,
  claim_day date NOT NULL,                       -- Asia/Bangkok day
  mission text NOT NULL,
  claimed_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (player_id, claim_day, mission)
);
ALTER TABLE mission_claims ENABLE ROW LEVEL SECURITY;
