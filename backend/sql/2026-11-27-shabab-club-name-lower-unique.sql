-- Inspection finding L4. Owner: Mir Shabab Hasnat (coordinated with Muhammad Abeed Hassan).
-- Club names are checked case-insensitively in the API, but UNIQUE(name) is
-- case-sensitive, so two requests at the same moment for "Chess Club" and
-- "chess club" could both be saved. This index makes the database refuse the
-- second one; the API already turns that into a 409.
-- Run once by hand (Supabase Dashboard -> SQL Editor). Safe to re-run.
-- If it fails with "could not create unique index", two clubs already share a
-- name in different case: rename one, then run this again. To find them:
--   SELECT lower(name), array_agg(name) FROM clubs GROUP BY 1 HAVING count(*) > 1;

CREATE UNIQUE INDEX IF NOT EXISTS clubs_name_lower_key ON clubs (lower(name));
