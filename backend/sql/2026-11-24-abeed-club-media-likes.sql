-- Club page: likes and saves on gallery photos (Instagram-style).
-- Owner: Muhammad Abeed Hassan. Run once in your Supabase SQL Editor, after
-- 2026-11-24-abeed-club-page.sql. Safe to re-run.
--
-- One row per (photo, user): liking/saving twice can't double count, and the
-- primary key doubles as the lookup index. Rows disappear with the photo or
-- the user (ON DELETE CASCADE). Saves are private to the user who saved.

CREATE TABLE IF NOT EXISTS club_media_likes (
  media_id integer NOT NULL REFERENCES club_media(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (media_id, user_id)
);

CREATE TABLE IF NOT EXISTS club_media_saves (
  media_id integer NOT NULL REFERENCES club_media(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (media_id, user_id)
);

-- "Photos I saved", newest first (for the profile page later).
CREATE INDEX IF NOT EXISTS club_media_saves_user_idx ON club_media_saves (user_id, created_at DESC);
