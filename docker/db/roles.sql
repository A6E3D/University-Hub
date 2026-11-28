-- Gives the Supabase service users (auth, storage, ...) the database password.
-- Local-only password, never use in production.
-- Only roles that exist in this Postgres image get it (newer images dropped
-- some, e.g. supabase_functions_admin, and a missing role must not stop startup).
\set pgpass `echo "$POSTGRES_PASSWORD"`

SELECT format('ALTER USER %I WITH PASSWORD %L', rolname, :'pgpass')
FROM pg_roles
WHERE rolname IN ('authenticator', 'pgbouncer', 'supabase_auth_admin', 'supabase_functions_admin', 'supabase_storage_admin')
\gexec
