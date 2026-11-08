-- Club admins no longer need a flag: any executive of an approved club manages
-- that club. Drops the now-unused column. Run once by hand (Supabase Dashboard ->
-- SQL Editor). Safe to re-run.

ALTER TABLE users DROP COLUMN IF EXISTS is_club_admin;
