-- Bots for friendly tournament rooms (owner 2026-12-23). The fixed set of bot accounts is created by the server on first use; 'bot:n' is not a hash, so no player key can ever sign in as one.
ALTER TABLE players ADD COLUMN is_bot boolean NOT NULL DEFAULT false;
ALTER TABLE tournament_entries ADD COLUMN bot_level text CHECK (bot_level IN ('easy','normal','hard'));
