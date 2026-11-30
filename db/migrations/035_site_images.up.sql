-- Site images: admin-managed pictures for fixed slots in the game UI (lobby headline, event banners, ...), each with an optional link.
-- Additive only. The slot ids are validated in code (src/server/site-images.ts); no row = the built-in default art.
CREATE TABLE site_images (
  slot text PRIMARY KEY,
  media_id uuid NOT NULL REFERENCES media_assets(id),
  title text NOT NULL DEFAULT '',
  subtitle text NOT NULL DEFAULT '',
  link text NOT NULL DEFAULT '',
  active boolean NOT NULL DEFAULT true,
  updated_at timestamptz NOT NULL DEFAULT now()
);
