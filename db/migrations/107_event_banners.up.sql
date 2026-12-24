-- Events hub (owner 2026-12-24): an announcement can be a banner (picture), lead somewhere (a game page or an https link) and say what kind it is.
ALTER TABLE play_events ADD COLUMN kind text NOT NULL DEFAULT 'news' CHECK (kind IN ('news','event','card'));
ALTER TABLE play_events ADD COLUMN image_path text NOT NULL DEFAULT '';
ALTER TABLE play_events ADD COLUMN link text NOT NULL DEFAULT '';
