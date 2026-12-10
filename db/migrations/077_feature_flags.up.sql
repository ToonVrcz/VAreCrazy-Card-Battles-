-- On/off switches for features (Story Mode starts OFF: visible only to people who opened /play?story=1 until the owner flips it in Admin).
CREATE TABLE feature_flags (
  key text PRIMARY KEY,
  enabled boolean NOT NULL DEFAULT false,
  updated_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE feature_flags ENABLE ROW LEVEL SECURITY;
INSERT INTO feature_flags(key, enabled) VALUES ('story', false);
