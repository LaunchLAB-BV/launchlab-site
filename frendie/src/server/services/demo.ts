import "server-only";
import { config } from "../config";
import { tx } from "../db";
import { notFound } from "../errors";
import { login } from "./auth";

/** Lokale ontwikkeling of een expliciete openbare demo (DEMO_PUBLIC), altijd met demodata aan. */
export function demoEntryEnabled() {
  return (process.env.NODE_ENV === "development" || config.publicDemo()) && config.demoMode();
}

/** Vaste, niet-bevoorrechte seedgebruiker; accepteert geen invoer van de bezoeker. */
export async function createDemoSession() {
  if (!demoEntryEnabled()) throw notFound();
  const email = "chantal@demo.frendie.eu";
  const seeded = await tx(null, async (db) => {
    const result = await db.query(
      `SELECT 1 FROM users u WHERE u.email = $1 AND u.is_demo = true
        AND NOT EXISTS (SELECT 1 FROM admin_roles a WHERE a.user_id = u.id)`,
      [email],
    );
    return Boolean(result.rowCount);
  });
  if (!seeded) throw notFound();
  // Gebruik de normale wachtwoordcontrole en sessieaanmaak, met het openbare seedwachtwoord.
  return login({ email, password: "frendie-demo-2026" });
}
