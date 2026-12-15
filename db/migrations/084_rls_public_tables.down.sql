-- Restores the previous (insecure) state; only for rollback testing.
ALTER TABLE shared_decks  DISABLE ROW LEVEL SECURITY;
ALTER TABLE card_balance  DISABLE ROW LEVEL SECURITY;
ALTER TABLE gfx_config    DISABLE ROW LEVEL SECURITY;
ALTER TABLE avatars       DISABLE ROW LEVEL SECURITY;
ALTER TABLE site_images   DISABLE ROW LEVEL SECURITY;
DO $$ BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN
    GRANT ALL ON shared_decks, card_balance, gfx_config, avatars, site_images TO anon;
  END IF;
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN
    GRANT ALL ON shared_decks, card_balance, gfx_config, avatars, site_images TO authenticated;
  END IF;
END $$;
