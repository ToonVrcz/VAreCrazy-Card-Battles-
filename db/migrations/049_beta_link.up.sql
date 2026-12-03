-- Beta test link: one row, an on/off switch + the secret token that goes in the link (/play?beta=TOKEN). Admin (super_admin) only can change it.
-- The beta lab is a client-side bot game with any card: no profile, no wallet, no rewards. Additive only.
CREATE TABLE beta_access (
  id smallint PRIMARY KEY CHECK (id = 1),
  enabled boolean NOT NULL DEFAULT false,
  token text NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE beta_access ENABLE ROW LEVEL SECURITY;
INSERT INTO beta_access(id, enabled, token) VALUES (1, false, replace(gen_random_uuid()::text, '-', ''));
