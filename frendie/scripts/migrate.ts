/** Ordered, transactional migrations with cross-process locking and change detection. */
import { createHash } from "node:crypto";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import pg from "pg";

const quiet = process.argv.includes("--quiet");
const log = (...args: unknown[]) => { if (!quiet) console.log(...args); };
const LOCK_ID = "52780042061001";

class MigrationError extends Error {}

async function main() {
  const url = process.env.MIGRATION_DATABASE_URL;
  if (!url) throw new MigrationError("MIGRATION_DATABASE_URL ontbreekt.");
  const reset = process.argv.includes("--reset");
  let database: string;
  try { database = decodeURIComponent(new URL(url).pathname.slice(1)); }
  catch { throw new MigrationError("MIGRATION_DATABASE_URL is geen geldige database-URL."); }
  // An accidental NODE_ENV change must never make the real database disposable.
  if (reset && (process.env.NODE_ENV === "production" || !database.endsWith("_test"))) {
    throw new MigrationError("--reset is alleen toegestaan buiten productie op een database waarvan de naam eindigt op _test.");
  }

  const dir = join(process.cwd(), "db", "migrations");
  const files = readdirSync(dir).filter((file) => /^\d{3}_[a-z0-9_]+\.sql$/.test(file)).sort();
  if (!files.length) throw new MigrationError("Geen genummerde migraties gevonden in db/migrations.");
  const migrations = files.map((name) => {
    const sql = readFileSync(join(dir, name), "utf8");
    // Checkout line endings do not change the meaning of a SQL migration.
    const checksum = createHash("sha256").update(sql.replace(/\r\n/g, "\n")).digest("hex");
    return { name, sql, checksum };
  });
  const client = new pg.Client({
    connectionString: url,
    connectionTimeoutMillis: 10000,
    application_name: "frendie-migrate",
  });
  await client.connect();
  try {
    const { rows: roles } = await client.query(`SELECT current_user AS name, r.rolsuper, r.rolbypassrls,
      current_user = pg_get_userbyid(d.datdba) AS owns_database
      FROM pg_roles r CROSS JOIN pg_database d
      WHERE r.rolname = current_user AND d.datname = current_database()`);
    const role = roles[0];
    if (!role || role.name !== "frendie_owner" || !role.owns_database || role.rolsuper || role.rolbypassrls) {
      throw new MigrationError("Migraties vereisen de afzonderlijke frendie_owner-rol als database-eigenaar, zonder superuser of BYPASSRLS.");
    }

    // Serialize the entire history check and application, including concurrent Compose starts.
    await client.query("SET lock_timeout = '60s'");
    await client.query("SELECT pg_advisory_lock($1::bigint)", [LOCK_ID]);
    if (reset) {
      await client.query("BEGIN");
      try {
        await client.query("DROP SCHEMA public CASCADE; CREATE SCHEMA public;");
        await client.query("COMMIT");
      } catch (error) {
        await client.query("ROLLBACK");
        throw error;
      }
      log("Testschema leeggemaakt.");
    }
    await client.query(`CREATE TABLE IF NOT EXISTS schema_migrations (
      name text PRIMARY KEY, applied_at timestamptz NOT NULL DEFAULT now(), checksum_sha256 text)`);
    await client.query("ALTER TABLE schema_migrations ADD COLUMN IF NOT EXISTS checksum_sha256 text");
    const { rows } = await client.query<{ name: string; checksum_sha256: string | null }>(
      "SELECT name, checksum_sha256 FROM schema_migrations ORDER BY name",
    );
    const history = new Map(rows.map((row) => [row.name, row.checksum_sha256]));
    for (const row of rows) {
      const source = migrations.find((migration) => migration.name === row.name);
      if (!source) throw new MigrationError(`Toegepaste migratie ontbreekt in deze release: ${row.name}. Start geen oudere release op deze database.`);
      if (row.checksum_sha256 && row.checksum_sha256 !== source.checksum) {
        throw new MigrationError(`Toegepaste migratie is gewijzigd: ${row.name}. Herstel het oorspronkelijke bestand en voeg een nieuwe migratie toe.`);
      }
    }
    // Older releases had names only. Record their baseline once, without reapplying SQL.
    for (const migration of migrations) {
      if (history.has(migration.name)) {
        if (!history.get(migration.name)) {
          await client.query("UPDATE schema_migrations SET checksum_sha256 = $2 WHERE name = $1 AND checksum_sha256 IS NULL", [migration.name, migration.checksum]);
          log(`Controlewaarde vastgelegd voor bestaande migratie: ${migration.name}`);
        }
        continue;
      }
      await client.query("BEGIN");
      try {
        await client.query(migration.sql);
        await client.query("INSERT INTO schema_migrations(name, checksum_sha256) VALUES ($1, $2)", [migration.name, migration.checksum]);
        await client.query("COMMIT");
        log(`Toegepast: ${migration.name}`);
      } catch (error) {
        await client.query("ROLLBACK").catch(() => {});
        console.error(`Migratie mislukt en teruggedraaid: ${migration.name}`);
        throw error;
      }
    }
    log("Migraties up-to-date.");
  } finally {
    // Session advisory locks are released even if SQL failed or the connection closed.
    await client.end();
  }
}

main().catch((error: unknown) => {
  if (error instanceof MigrationError) console.error(error.message);
  else {
    const code = error && typeof error === "object" && "code" in error ? String(error.code) : "unknown";
    console.error(`Migratie kon niet worden voltooid (${/^[A-Z0-9_]+$/i.test(code) ? code : "unknown"}). Controleer databasebereikbaarheid, rechten en de SQL-migraties.`);
  }
  process.exitCode = 1;
});
