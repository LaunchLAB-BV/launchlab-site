-- The public web role may inspect migration history for readiness, but only
-- the separate owner/migration process may change it.
REVOKE ALL ON schema_migrations FROM frendie_app;
GRANT SELECT ON schema_migrations TO frendie_app;

-- Keep untrusted objects out of the search path used by security-definer
-- functions, including on databases upgraded from an older PostgreSQL setup.
REVOKE CREATE ON SCHEMA public FROM PUBLIC, frendie_app;
