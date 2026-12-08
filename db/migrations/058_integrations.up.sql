-- Server-side integration settings (e.g. the Discord webhook for player reports). RLS on with no policies = only the service role / edge function can read it. Values are set directly in the DB, never in the repo.
CREATE TABLE IF NOT EXISTS integrations (key text PRIMARY KEY, value text NOT NULL, updated_at timestamptz NOT NULL DEFAULT now());
ALTER TABLE integrations ENABLE ROW LEVEL SECURITY;
