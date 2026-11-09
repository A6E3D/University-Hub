-- Setup wizard: profile details collected after first sign-in. All nullable,
-- so this is safe to run while anyone is on older code. Existing profiles have
-- onboarded_at = NULL and go through the wizard once on their next visit.
-- Run once by hand (Supabase Dashboard -> SQL Editor). Safe to re-run.

ALTER TABLE users ADD COLUMN IF NOT EXISTS pronouns varchar;
ALTER TABLE users ADD COLUMN IF NOT EXISTS campus_role varchar;
ALTER TABLE users ADD COLUMN IF NOT EXISTS program varchar;
ALTER TABLE users ADD COLUMN IF NOT EXISTS year_of_study varchar;
ALTER TABLE users ADD COLUMN IF NOT EXISTS interests json NOT NULL DEFAULT '[]';
ALTER TABLE users ADD COLUMN IF NOT EXISTS onboarded_at timestamptz;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'users_campus_role_check') THEN
    ALTER TABLE users ADD CONSTRAINT users_campus_role_check
      CHECK (campus_role IS NULL OR campus_role IN ('student', 'staff', 'faculty', 'other'));
  END IF;
END $$;
