-- Additive: optional English name. No data changes.
ALTER TABLE cards ADD COLUMN IF NOT EXISTS name_en text;
ALTER TABLE cards ADD CONSTRAINT cards_name_en_len CHECK (name_en IS NULL OR length(name_en) <= 120);
