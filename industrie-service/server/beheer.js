// Beheer vanaf de server zelf (ook als niemand meer kan inloggen).
//   docker compose exec industrie-service node server/beheer.js lijst
//   docker compose exec industrie-service node server/beheer.js wachtwoord <e-mail> <nieuw-wachtwoord>
import { DatabaseSync } from "node:sqlite";
import crypto from "node:crypto";
import path from "node:path";
import { hashWachtwoord } from "./workspace.js";

const db = new DatabaseSync(path.join(process.env.DATA_DIR || "data", "workspace.db"));
const [opdracht, email, wachtwoord] = process.argv.slice(2);

if (opdracht === "lijst") {
  const rijen = db.prepare("SELECT email, rol, klant_id, actief FROM gebruikers ORDER BY rol, email").all();
  if (!rijen.length) console.log("Nog geen gebruikers. Zet WORKSPACE_ADMIN_PASSWORD of DEMO_ACCOUNTS=1 in .env en herstart.");
  for (const r of rijen) console.log(`${r.actief ? " " : "x"} ${r.rol.padEnd(18)} ${r.email}${r.klant_id ? `  (klant: ${r.klant_id})` : ""}`);
} else if (opdracht === "wachtwoord" && email && wachtwoord) {
  if (wachtwoord.length < 12) { console.error("Wachtwoord moet minimaal 12 tekens bevatten."); process.exit(1); }
  const u = db.prepare("SELECT id FROM gebruikers WHERE email = ?").get(email.toLowerCase());
  if (!u) { console.error(`Geen gebruiker met e-mailadres ${email}. Bekijk de lijst met: node server/beheer.js lijst`); process.exit(1); }
  const salt = crypto.randomBytes(16).toString("hex");
  db.prepare("UPDATE gebruikers SET salt = ?, hash = ?, actief = 1 WHERE id = ?").run(salt, hashWachtwoord(wachtwoord, salt), u.id);
  db.prepare("DELETE FROM sessies WHERE gebruiker_id = ?").run(u.id);
  console.log(`Wachtwoord van ${email} is gewijzigd.`);
} else {
  console.log("Gebruik:\n  node server/beheer.js lijst\n  node server/beheer.js wachtwoord <e-mail> <nieuw-wachtwoord>");
  process.exit(opdracht ? 1 : 0);
}
