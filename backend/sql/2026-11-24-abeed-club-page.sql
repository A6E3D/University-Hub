-- Club page redesign, step 1 (Club page plan, section 2). Owner: Muhammad Abeed Hassan.
-- Adds the portfolio fields to clubs and the club_media gallery table.
-- Run once by hand (Supabase Dashboard -> SQL Editor). Safe to re-run.
--
-- Every new clubs column is nullable (or has a default) so this is safe while
-- teammates are still on older code, and existing clubs simply render the
-- fallbacks (initials logo, category colour cover).

ALTER TABLE clubs ADD COLUMN IF NOT EXISTS logo_url text;
ALTER TABLE clubs ADD COLUMN IF NOT EXISTS cover_url text;
-- Chosen with the colour wheel when there is no cover image. Cover order on
-- the page: cover_url, then cover_color, then the category colour.
ALTER TABLE clubs ADD COLUMN IF NOT EXISTS cover_color varchar(7);
-- Long "About us" text. `description` stays the short directory-card blurb.
ALTER TABLE clubs ADD COLUMN IF NOT EXISTS about text;
ALTER TABLE clubs ADD COLUMN IF NOT EXISTS instagram_url text;
ALTER TABLE clubs ADD COLUMN IF NOT EXISTS facebook_url text;
ALTER TABLE clubs ADD COLUMN IF NOT EXISTS contact_email text;
ALTER TABLE clubs ADD COLUMN IF NOT EXISTS contact_email_public boolean NOT NULL DEFAULT true;

-- The API validates these too; the CHECKs are the last line of defence for
-- rows written outside the API (seed scripts, the SQL Editor). The regex
-- check lives only here, not in the SQLAlchemy model, because the tests run
-- on SQLite, which has no `~` operator.
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'clubs_cover_color_check') THEN
    ALTER TABLE clubs ADD CONSTRAINT clubs_cover_color_check
      CHECK (cover_color IS NULL OR cover_color ~ '^#[0-9a-fA-F]{6}$');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'clubs_about_length_check') THEN
    ALTER TABLE clubs ADD CONSTRAINT clubs_about_length_check
      CHECK (about IS NULL OR char_length(about) <= 2000);
  END IF;
END $$;

-- Gallery. Every photo belongs to the one club gallery; event_id only tags it
-- to an event (used by "Past events" to show that event's photos), so deleting
-- the event keeps the photo and just clears the tag.
CREATE TABLE IF NOT EXISTS club_media (
  id serial PRIMARY KEY,
  club_id integer NOT NULL REFERENCES clubs(id) ON DELETE CASCADE,
  url text NOT NULL,
  caption varchar(300),
  event_id integer REFERENCES events(id) ON DELETE SET NULL,
  sort_order integer NOT NULL DEFAULT 0,
  created_by uuid REFERENCES users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT club_media_caption_length_check CHECK (caption IS NULL OR char_length(caption) <= 300)
);

CREATE INDEX IF NOT EXISTS club_media_club_order_idx ON club_media (club_id, sort_order, id);
