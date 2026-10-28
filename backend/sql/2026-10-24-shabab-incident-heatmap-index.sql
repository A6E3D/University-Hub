-- S2: index for the incident heat map / building summary filters (approved
-- reports in a date range). incident_reports already exists, and create_all()
-- never adds indexes to existing tables, so run this once by hand
-- (Supabase Dashboard -> SQL Editor). Safe to re-run. Matches the Index in
-- backend/src/backend/models/incident.py, which covers fresh databases.

CREATE INDEX IF NOT EXISTS ix_incident_reports_moderation_occurred
    ON incident_reports (moderation_status, occurred_at);
