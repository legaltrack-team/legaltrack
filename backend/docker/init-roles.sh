#!/bin/sh
# Runs ONCE on an empty Postgres data volume (docker-entrypoint-initdb.d), connected to $POSTGRES_DB.
# Roles (ADR-001 §10):
#   migrator - owns the database and schema, used ONLY by `prisma migrate`; NOT a superuser.
#   app_role - used by the application; DML only, cannot change the schema.
set -e

psql -v ON_ERROR_STOP=1 --username "$POSTGRES_USER" --dbname "$POSTGRES_DB" \
  -v migrator_pw="$MIGRATOR_PASSWORD" \
  -v app_pw="$APP_ROLE_PASSWORD" \
  -v dbname="$POSTGRES_DB" <<'SQL'

-- CREATEDB: `prisma migrate dev` creates a shadow database (dev only; prod has no such need)
CREATE ROLE migrator LOGIN PASSWORD :'migrator_pw' CREATEDB;
CREATE ROLE app_role LOGIN PASSWORD :'app_pw';

-- migrator owns the database and the schema -> it may create/alter objects
ALTER DATABASE :"dbname" OWNER TO migrator;
ALTER SCHEMA public OWNER TO migrator;

-- app_role: connect and use the schema, but NO CREATE on it
GRANT CONNECT ON DATABASE :"dbname" TO app_role;
GRANT USAGE ON SCHEMA public TO app_role;

-- Tables/sequences created LATER by migrator become available to app_role automatically
ALTER DEFAULT PRIVILEGES FOR ROLE migrator IN SCHEMA public
  GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO app_role;
ALTER DEFAULT PRIVILEGES FOR ROLE migrator IN SCHEMA public
  GRANT USAGE, SELECT, UPDATE ON SEQUENCES TO app_role;

SQL
