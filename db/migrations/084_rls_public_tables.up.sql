-- Audit S-01: five public tables were created without row level security while anon/authenticated hold full grants,
-- so the public PostgREST API could read/write/truncate them. The app connects with the database owner role (bypasses RLS),
-- so enabling RLS with no policy (deny-all for API roles) does not change app behaviour. Also revoke the API roles' grants.
ALTER TABLE shared_decks  ENABLE ROW LEVEL SECURITY;
ALTER TABLE card_balance  ENABLE ROW LEVEL SECURITY;
ALTER TABLE gfx_config    ENABLE ROW LEVEL SECURITY;
ALTER TABLE avatars       ENABLE ROW LEVEL SECURITY;
ALTER TABLE site_images   ENABLE ROW LEVEL SECURITY;
DO $$ BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN
    REVOKE ALL ON shared_decks, card_balance, gfx_config, avatars, site_images FROM anon;
  END IF;
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN
    REVOKE ALL ON shared_decks, card_balance, gfx_config, avatars, site_images FROM authenticated;
  END IF;
END $$;
