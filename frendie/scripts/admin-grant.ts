/* Beheerrol toekennen of intrekken. Alleen server-side met de eigenaarsrol.
 *   npm run admin:grant -- persoon@voorbeeld.nl [moderator|admin]
 *   npm run admin:grant -- persoon@voorbeeld.nl --revoke
 */
import pg from "pg";

async function main() {
  const [email, roleArg] = process.argv.slice(2);
  if (!email) throw new Error("Gebruik: npm run admin:grant -- <email> [moderator|admin|--revoke]");
  const client = new pg.Client({ connectionString: process.env.MIGRATION_DATABASE_URL });
  await client.connect();
  try {
    const { rows } = await client.query("SELECT id FROM users WHERE email = $1", [email.toLowerCase()]);
    if (!rows[0]) throw new Error(`Geen account met e-mail ${email}`);
    if (roleArg === "--revoke") {
      await client.query("DELETE FROM admin_roles WHERE user_id = $1", [rows[0].id]);
      await client.query("INSERT INTO admin_audit_log (action, target_type, target_id, details) VALUES ('revoke_role', 'user', $1, '{\"via\":\"cli\"}')", [rows[0].id]);
      console.log(`Beheerrol ingetrokken voor ${email}`);
      return;
    }
    const role = roleArg === "admin" ? "admin" : "moderator";
    await client.query(
      `INSERT INTO admin_roles (user_id, role, granted_by) VALUES ($1, $2, 'cli')
       ON CONFLICT (user_id) DO UPDATE SET role = $2, granted_at = now(), granted_by = 'cli'`,
      [rows[0].id, role]);
    await client.query("INSERT INTO admin_audit_log (action, target_type, target_id, details) VALUES ('grant_role', 'user', $1, $2)", [rows[0].id, { role, via: "cli" }]);
    console.log(`Rol ${role} toegekend aan ${email}`);
  } finally {
    await client.end();
  }
}
main().catch((e) => { console.error(e.message); process.exit(1); });
