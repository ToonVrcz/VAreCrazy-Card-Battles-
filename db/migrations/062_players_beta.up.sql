-- Beta test link v2 (owner 2026-12-09): a player who joins through the beta link is flagged; while the beta switch is ON the flagged profile owns every published card (3 copies). Everything else behaves like the real game.
ALTER TABLE players ADD COLUMN IF NOT EXISTS beta boolean NOT NULL DEFAULT false;
