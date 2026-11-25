-- Club page: Supabase Storage bucket for club logos, covers and gallery photos.
-- Owner: Muhammad Abeed Hassan. Run once in YOUR Supabase project
-- (Dashboard -> SQL Editor), after 2026-11-24-abeed-club-page.sql.
-- Safe to re-run.
--
-- How uploads work (decisions in docs/club-page-decisions.md):
-- - The browser uploads the file straight to this bucket with the signed-in
--   user's Supabase session, then saves the resulting public https URL
--   through our API (PATCH /clubs/{id}/page or POST /clubs/{id}/media).
--   Files never pass through FastAPI, so the backend needs no new dependency
--   (no python-multipart) and no service-role key.
-- - Files live under clubs/<club id>/<logo|cover|gallery>/<random name>.
-- - Anyone can VIEW (the bucket is public, like the club page itself).
-- - Only an executive of that approved club can upload, replace or delete
--   files in its folder. Same rule as the API, enforced here by Postgres too,
--   so a signed-in student can't upload into another club's folder directly.

-- 5 MB per file and images only; Storage itself rejects anything else.
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES ('club-media', 'club-media', true, 5242880,
        ARRAY['image/jpeg', 'image/png', 'image/webp', 'image/gif'])
ON CONFLICT (id) DO UPDATE
SET public = EXCLUDED.public,
    file_size_limit = EXCLUDED.file_size_limit,
    allowed_mime_types = EXCLUDED.allowed_mime_types;

-- True when the caller is an executive of the approved club named by the
-- object's path (clubs/<id>/...). SECURITY DEFINER so the check can read
-- club_members whatever that table's own row-level security says. The CASE
-- makes sure a non-numeric folder never reaches the ::int cast.
CREATE OR REPLACE FUNCTION public.can_manage_club_media(object_name text)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT CASE
    WHEN (storage.foldername(object_name))[1] = 'clubs'
     AND (storage.foldername(object_name))[2] ~ '^[0-9]+$'
    THEN EXISTS (
      SELECT 1
      FROM club_members m
      JOIN clubs c ON c.id = m.club_id
      WHERE m.club_id = ((storage.foldername(object_name))[2])::int
        AND m.user_id = auth.uid()
        AND m.role = 'executive'
        AND c.status = 'approved'
    )
    ELSE false
  END
$$;

DROP POLICY IF EXISTS "club-media: anyone can view" ON storage.objects;
CREATE POLICY "club-media: anyone can view" ON storage.objects
  FOR SELECT USING (bucket_id = 'club-media');

DROP POLICY IF EXISTS "club-media: executives upload" ON storage.objects;
CREATE POLICY "club-media: executives upload" ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'club-media' AND public.can_manage_club_media(name));

DROP POLICY IF EXISTS "club-media: executives replace" ON storage.objects;
CREATE POLICY "club-media: executives replace" ON storage.objects
  FOR UPDATE TO authenticated
  USING (bucket_id = 'club-media' AND public.can_manage_club_media(name))
  WITH CHECK (bucket_id = 'club-media' AND public.can_manage_club_media(name));

DROP POLICY IF EXISTS "club-media: executives delete" ON storage.objects;
CREATE POLICY "club-media: executives delete" ON storage.objects
  FOR DELETE TO authenticated
  USING (bucket_id = 'club-media' AND public.can_manage_club_media(name));
