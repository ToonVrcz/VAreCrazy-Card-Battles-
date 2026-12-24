-- Audit ADM-02 / SEC-05: suspending a player, and admin login failures counted per (email, caller) instead of per email only.
ALTER TABLE players ADD COLUMN banned_at timestamptz;
ALTER TABLE admin_login_failures ADD COLUMN client text NOT NULL DEFAULT '';
ALTER TABLE admin_login_failures ADD COLUMN peer text NOT NULL DEFAULT '';
