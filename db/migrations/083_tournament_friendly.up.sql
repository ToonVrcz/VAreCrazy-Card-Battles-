-- Tournament rooms made by players (owner 2026-12-15): friendly = no prizes, host starts when full and everybody is ready.
-- `season` is the admin's label shown in the Ranking hall of fame.
ALTER TABLE tournaments ADD COLUMN kind text NOT NULL DEFAULT 'official' CHECK (kind IN ('official','friendly'));
ALTER TABLE tournaments ADD COLUMN season text;
ALTER TABLE tournaments ADD COLUMN host_player_id uuid REFERENCES players(id) ON DELETE SET NULL;
CREATE INDEX tournaments_kind_status ON tournaments(kind, status);
