-- Phase 0: adds the role columns to the pre-existing `users` table.
-- create_all() never alters tables that already exist, so this has to be run
-- once by hand (Supabase Dashboard -> SQL Editor). Safe to re-run.

ALTER TABLE users ADD COLUMN IF NOT EXISTS role varchar NOT NULL DEFAULT 'user';
ALTER TABLE users ADD COLUMN IF NOT EXISTS is_club_admin boolean NOT NULL DEFAULT false;

DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'users_role_check') THEN
        ALTER TABLE users ADD CONSTRAINT users_role_check CHECK (role IN ('user', 'admin'));
    END IF;
END $$;
