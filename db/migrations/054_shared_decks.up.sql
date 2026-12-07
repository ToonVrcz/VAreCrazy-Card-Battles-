-- "Deck แนะนำ": players publish a copy of one of their decks; everyone can browse and copy it. Max 3 active per player (enforced in the service).
CREATE TABLE shared_decks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  player_id uuid REFERENCES players(id) ON DELETE CASCADE,
  author text NOT NULL DEFAULT 'ผู้เล่น',
  name text NOT NULL,
  cards jsonb NOT NULL,
  evo jsonb,
  copies int NOT NULL DEFAULT 0,
  official boolean NOT NULL DEFAULT false,
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active','hidden')),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX shared_decks_list ON shared_decks(status, official DESC, created_at DESC);
CREATE INDEX shared_decks_player ON shared_decks(player_id);
