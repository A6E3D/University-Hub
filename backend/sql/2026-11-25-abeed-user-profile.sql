-- Profile page (/profile). Owner: Muhammad Abeed Hassan. Changes Shabab's
-- `users` table (agreed with him; listed in docs/profile-decisions.md).
-- Run once (Dashboard -> SQL Editor), after 2026-11-24-abeed-club-media-storage.sql.
-- Safe to re-run.

-- 1) Profile fields. Both nullable, so existing profiles keep working and
--    the page shows initials / a plain cover until the user sets them.
ALTER TABLE users ADD COLUMN IF NOT EXISTS avatar_url text;
ALTER TABLE users ADD COLUMN IF NOT EXISTS cover_url text;
-- An earlier draft also added a `bio` column; dropped because the profile is
-- private (only its author would ever read it). Removes it if you ran that
-- draft; does nothing otherwise.
ALTER TABLE users DROP COLUMN IF EXISTS bio;

-- 2) Uploads. Profile pictures and covers go in the same `club-media`
--    bucket, under users/<your user id>/<avatar|cover>/<random name>.
--    Anyone can view them (the bucket is public, and the picture shows in the
--    top bar). Only YOU can upload, replace or delete files in your own
--    folder: the folder name must equal your signed-in user id (auth.uid()).
CREATE OR REPLACE FUNCTION public.is_own_user_media(object_name text)
RETURNS boolean
LANGUAGE sql
STABLE
AS $$
  SELECT (storage.foldername(object_name))[1] = 'users'
     AND (storage.foldername(object_name))[2] = auth.uid()::text
$$;

DROP POLICY IF EXISTS "club-media: users upload own profile images" ON storage.objects;
CREATE POLICY "club-media: users upload own profile images" ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'club-media' AND public.is_own_user_media(name));

DROP POLICY IF EXISTS "club-media: users replace own profile images" ON storage.objects;
CREATE POLICY "club-media: users replace own profile images" ON storage.objects
  FOR UPDATE TO authenticated
  USING (bucket_id = 'club-media' AND public.is_own_user_media(name))
  WITH CHECK (bucket_id = 'club-media' AND public.is_own_user_media(name));

DROP POLICY IF EXISTS "club-media: users delete own profile images" ON storage.objects;
CREATE POLICY "club-media: users delete own profile images" ON storage.objects
  FOR DELETE TO authenticated
  USING (bucket_id = 'club-media' AND public.is_own_user_media(name));
