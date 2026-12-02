-- In-game bug / feedback reports (replaces the external Google Form). Text only; the player id is stored only when the sender has a profile.
CREATE TABLE bug_reports (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  created_at timestamptz NOT NULL DEFAULT now(),
  player_id uuid REFERENCES players(id) ON DELETE SET NULL,
  category text NOT NULL CHECK (category IN ('bug', 'card', 'idea', 'other')),
  message text NOT NULL,
  page text NOT NULL DEFAULT '',
  status text NOT NULL DEFAULT 'new' CHECK (status IN ('new', 'done'))
);
CREATE INDEX bug_reports_created ON bug_reports(created_at DESC);
ALTER TABLE bug_reports ENABLE ROW LEVEL SECURITY;
