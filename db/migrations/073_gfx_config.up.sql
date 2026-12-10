-- Graphic engine colour overrides, editable in the Admin CMS (replaces editing public/gfx/gfx-config.json + web deploy). One row; empty overrides = built-in defaults.
CREATE TABLE gfx_config (
  id int PRIMARY KEY CHECK (id = 1),
  config jsonb NOT NULL DEFAULT '{"version":1,"elements":{},"environments":{}}'::jsonb,
  updated_at timestamptz NOT NULL DEFAULT now(),
  updated_by text
);
INSERT INTO gfx_config(id) VALUES (1);
