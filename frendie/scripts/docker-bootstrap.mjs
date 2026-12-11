/** Idempotent role/database bootstrap. Administrator credentials never reach web. */
import pg from "pg";

function password(name) {
  const value = process.env[name] || "";
  // The administrator connection uses separate pg fields, not a composed URI.
  // Preserve support for existing strong passwords containing punctuation.
  if (name === "POSTGRES_ADMIN_PASSWORD") {
    if (value.length < 16 || value.length > 256 || value.includes("\0")) {
      throw new Error("POSTGRES_ADMIN_PASSWORD: gebruik 16-256 tekens; de setup maakt automatisch een sterk wachtwoord.");
    }
    return value;
  }
  // Compose builds connection URLs from these values, so reject URI metacharacters.
  if (!/^[A-Za-z0-9_-]{32,128}$/.test(value)) {
    throw new Error(`${name}: gebruik 32-128 URL-veilige tekens; de setup maakt deze automatisch.`);
  }
  return value;
}

export async function bootstrap() {
  const adminPassword = password("POSTGRES_ADMIN_PASSWORD");
  const ownerPassword = password("POSTGRES_OWNER_PASSWORD");
  const appPassword = password("POSTGRES_APP_PASSWORD");
  if (new Set([adminPassword, ownerPassword, appPassword]).size !== 3) {
    throw new Error("Gebruik drie verschillende databasewachtwoorden.");
  }
  const settings = {
    host: process.env.POSTGRES_HOST || "db",
    port: Number(process.env.POSTGRES_PORT || 5432),
    user: "postgres",
    password: adminPassword,
    connectionTimeoutMillis: 10000,
    statement_timeout: 30000,
  };
  const admin = new pg.Client({ ...settings, database: "postgres" });
  await admin.connect();
  try {
    await admin.query("SELECT pg_advisory_lock(182483, 1)");
    const database = await admin.query(
      "SELECT r.rolname AS owner FROM pg_database d JOIN pg_roles r ON r.oid=d.datdba WHERE d.datname='frendie'",
    );
    if (database.rowCount && database.rows[0].owner !== "frendie_owner") {
      throw new Error("De bestaande database frendie heeft een andere eigenaar. Automatische overname is geweigerd.");
    }
    // Validate all existing identities before changing either role's credentials.
    for (const name of ["frendie_owner", "frendie_app"]) {
      // Do not silently adopt a role with memberships that could bypass RLS.
      const membership = await admin.query(
        "SELECT 1 FROM pg_auth_members m JOIN pg_roles r ON r.oid=m.member WHERE r.rolname=$1 LIMIT 1",
        [name],
      );
      if (membership.rowCount) throw new Error("Een Frendie-rol heeft onverwachte rolrechten; laat een databasebeheerder deze controleren.");
    }
    await admin.query("BEGIN");
    try {
      for (const [name, secret] of [["frendie_owner", ownerPassword], ["frendie_app", appPassword]]) {
        const existing = await admin.query("SELECT 1 FROM pg_roles WHERE rolname=$1", [name]);
        const verb = existing.rowCount ? "ALTER" : "CREATE";
        await admin.query(`${verb} ROLE ${pg.escapeIdentifier(name)} WITH LOGIN NOINHERIT NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS PASSWORD ${pg.escapeLiteral(secret)}`);
      }
      await admin.query("COMMIT");
    } catch (error) {
      await admin.query("ROLLBACK").catch(() => {});
      throw error;
    }
    if (!database.rowCount) {
      await admin.query("CREATE DATABASE frendie OWNER frendie_owner");
    }
    await admin.query("REVOKE ALL ON DATABASE frendie FROM PUBLIC");
    await admin.query("GRANT CONNECT ON DATABASE frendie TO frendie_owner, frendie_app");
    const databaseClient = new pg.Client({ ...settings, database: "frendie" });
    await databaseClient.connect();
    try {
      await databaseClient.query("ALTER SCHEMA public OWNER TO frendie_owner");
      await databaseClient.query("REVOKE ALL ON SCHEMA public FROM PUBLIC");
      await databaseClient.query("GRANT USAGE ON SCHEMA public TO frendie_app");
    } finally {
      await databaseClient.end();
    }
    console.log("Database en afzonderlijke Frendie-rollen zijn gereed. Bestaande gegevens zijn behouden.");
  } finally {
    await admin.query("SELECT pg_advisory_unlock(182483, 1)").catch(() => {});
    await admin.end();
  }
}

bootstrap().catch((error) => {
  // Do not print PostgreSQL diagnostics: they can include query text and credentials.
  const safe = error?.message?.startsWith("POSTGRES_") ||
    error?.message?.startsWith("Gebruik drie") ||
    error?.message?.startsWith("Een Frendie-rol") ||
    error?.message?.startsWith("De bestaande database");
  console.error(safe ? error.message : "Database-initialisatie mislukt. Controleer de databaseverbinding en of de bestaande wachtwoorden bij het datavolume horen.");
  process.exitCode = 1;
});
