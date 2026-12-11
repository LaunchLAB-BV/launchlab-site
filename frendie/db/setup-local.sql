-- Eenmalige lokale setup (uitvoeren als PostgreSQL-superuser, bv. `sudo -u postgres psql -f db/setup-local.sql`).
-- Twee rollen:
--   frendie_owner  eigenaar van het schema; draait migraties en achtergrondtaken (opruimen).
--   frendie_app    rol van de webapplicatie; GEEN eigenaar, dus Row Level Security is op deze rol van toepassing.
-- Wachtwoorden hieronder zijn alleen voor lokale ontwikkeling.

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'frendie_owner') THEN
    CREATE ROLE frendie_owner LOGIN PASSWORD 'frendie_owner_dev';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'frendie_app') THEN
    CREATE ROLE frendie_app LOGIN PASSWORD 'frendie_app_dev' NOSUPERUSER NOBYPASSRLS;
  END IF;
END $$;

SELECT 'CREATE DATABASE frendie OWNER frendie_owner'
WHERE NOT EXISTS (SELECT 1 FROM pg_database WHERE datname = 'frendie') \gexec
SELECT 'CREATE DATABASE frendie_test OWNER frendie_owner'
WHERE NOT EXISTS (SELECT 1 FROM pg_database WHERE datname = 'frendie_test') \gexec

\c frendie
CREATE EXTENSION IF NOT EXISTS citext;
\c frendie_test
CREATE EXTENSION IF NOT EXISTS citext;
