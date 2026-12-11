import type pg from "pg";
import { validateRuntimeConfiguration } from "./config";

export const REQUIRED_MIGRATIONS = [
  "001_init.sql", "002_nextlevel.sql", "003_operations.sql",
  "004_draft_meeting_point.sql", "005_operational_safety.sql",
];

const protectedTables = [
  "messages", "plan_meeting_details", "plans", "circle_members", "notification_preferences",
];

/** The app is ready only when its own restricted connection can safely work. */
export async function assertReady(db: Pick<pg.Pool, "query">): Promise<void> {
  validateRuntimeConfiguration();
  const role = await db.query<{ safe: boolean }>(`
    SELECT current_user = 'frendie_app'
       AND NOT (rolsuper OR rolbypassrls OR rolcreaterole OR rolcreatedb OR rolreplication)
       AND NOT pg_has_role(current_user, 'frendie_owner', 'MEMBER')
       AND NOT has_schema_privilege(current_user, 'public', 'CREATE') AS safe
    FROM pg_roles WHERE rolname = current_user
  `);
  if (!role.rows[0]?.safe) throw new Error("readiness_database_role");

  const migrations = await db.query<{ name: string }>(
    "SELECT name FROM schema_migrations WHERE name = ANY($1::text[])", [REQUIRED_MIGRATIONS],
  );
  if (migrations.rows.length !== REQUIRED_MIGRATIONS.length) throw new Error("readiness_migrations");

  const permissions = await db.query<{ safe: boolean }>(`
    SELECT NOT has_table_privilege(current_user, 'schema_migrations', 'INSERT,UPDATE,DELETE,TRUNCATE')
       AND NOT has_table_privilege(current_user, 'admin_roles', 'INSERT,UPDATE,DELETE,TRUNCATE') AS safe
  `);
  if (!permissions.rows[0]?.safe) throw new Error("readiness_permissions");

  const rls = await db.query<{ name: string; active: boolean }>(`
    SELECT c.relname AS name, row_security_active(c.oid) AS active
    FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE n.nspname = 'public' AND c.relname = ANY($1::text[])
  `, [protectedTables]);
  if (rls.rows.length !== protectedTables.length || rls.rows.some(row => !row.active)) {
    throw new Error("readiness_row_security");
  }
}
