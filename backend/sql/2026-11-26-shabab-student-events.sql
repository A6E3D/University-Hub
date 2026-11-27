-- Owner: Mir Shabab Hasnat. Lets any student post an event with no hosting club
-- (POST /events/student). Run once by hand (Supabase Dashboard -> SQL Editor).
-- Safe to re-run.
ALTER TABLE events ALTER COLUMN club_id DROP NOT NULL;
