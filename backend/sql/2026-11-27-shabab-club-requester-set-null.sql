-- Inspection finding L1. Owner: Mir Shabab Hasnat (coordinated with Muhammad Abeed Hassan).
-- clubs.requested_by was ON DELETE CASCADE: deleting the founder's account
-- deleted the whole club, and through club_members and events (both CASCADE
-- on club_id) every membership and event, even for an approved club with
-- other executives. Make it nullable and SET NULL instead; the API shows a
-- NULL requester as "Former member".
-- Run once by hand (Supabase Dashboard -> SQL Editor). Safe to re-run.

ALTER TABLE clubs ALTER COLUMN requested_by DROP NOT NULL;
ALTER TABLE clubs DROP CONSTRAINT IF EXISTS clubs_requested_by_fkey;
ALTER TABLE clubs ADD CONSTRAINT clubs_requested_by_fkey
  FOREIGN KEY (requested_by) REFERENCES users(id) ON DELETE SET NULL;
