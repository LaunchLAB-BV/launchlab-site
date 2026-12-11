import { createHash, randomBytes, scrypt as scryptCb, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
import { z } from "zod";
import { config } from "../config";
import { tx, type Db } from "../db";
import { AppError, badRequest } from "../errors";
import { sendMail } from "../mail";

const scrypt = promisify(scryptCb) as (pw: string, salt: Buffer, len: number, opts: object) => Promise<Buffer>;
const SCRYPT = { N: 16384, r: 8, p: 1, maxmem: 64 * 1024 * 1024 };

export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16);
  const hash = await scrypt(password, salt, 64, SCRYPT);
  return `scrypt$${SCRYPT.N}$${SCRYPT.r}$${SCRYPT.p}$${salt.toString("base64")}$${hash.toString("base64")}`;
}

export async function verifyPassword(password: string, stored: string): Promise<boolean> {
  const [alg, N, r, p, saltB64, hashB64] = stored.split("$");
  if (alg !== "scrypt" || !saltB64 || !hashB64) return false;
  const expected = Buffer.from(hashB64, "base64");
  const actual = await scrypt(password, Buffer.from(saltB64, "base64"), expected.length, {
    N: Number(N), r: Number(r), p: Number(p), maxmem: SCRYPT.maxmem,
  });
  return actual.length === expected.length && timingSafeEqual(actual, expected);
}

export const sha256 = (s: string) => createHash("sha256").update(s).digest("hex");
const newToken = () => randomBytes(32).toString("base64url");

export const emailSchema = z.string().trim().toLowerCase().email("Vul een geldig e-mailadres in.").max(200);
export const passwordSchema = z
  .string()
  .min(10, "Kies een wachtwoord van minimaal 10 tekens.")
  .max(200, "Dit wachtwoord is te lang.");

export type SessionUser = {
  id: string;
  email: string;
  emailVerified: boolean;
  restricted: boolean;
  adminRole: "moderator" | "admin" | null;
  onboarded: boolean;
  displayName: string | null;
  hasAvatar: boolean;
};

// ---------- Sessies ----------
export async function createSession(db: Db, userId: string): Promise<{ token: string; expiresAt: Date }> {
  const token = newToken();
  const expiresAt = new Date(Date.now() + config.sessionDays() * 86400_000);
  await db.query("INSERT INTO sessions (token_hash, user_id, expires_at) VALUES ($1, $2, $3)", [
    sha256(token), userId, expiresAt,
  ]);
  return { token, expiresAt };
}

export async function getSessionUser(token: string | undefined | null): Promise<SessionUser | null> {
  if (!token || token.length > 100) return null;
  return tx(null, async (db) => {
    const { rows } = await db.query(
      `SELECT u.id, u.email, u.email_verified_at, u.restricted_at, a.role AS admin_role,
              p.onboarding_completed_at, p.display_name, coalesce(p.has_avatar, false) AS has_avatar,
              s.last_seen_at
         FROM sessions s
         JOIN users u ON u.id = s.user_id
         LEFT JOIN profiles p ON p.user_id = u.id
         LEFT JOIN admin_roles a ON a.user_id = u.id
        WHERE s.token_hash = $1 AND s.expires_at > now()`,
      [sha256(token)],
    );
    const r = rows[0];
    if (!r) return null;
    // Glijdende verlenging, hooguit één keer per uur geschreven.
    if (Date.now() - new Date(r.last_seen_at).getTime() > 3600_000) {
      await db.query(
        "UPDATE sessions SET last_seen_at = now(), expires_at = now() + make_interval(days => $2) WHERE token_hash = $1",
        [sha256(token), config.sessionDays()],
      );
    }
    return {
      id: r.id,
      email: r.email,
      emailVerified: Boolean(r.email_verified_at),
      restricted: Boolean(r.restricted_at),
      adminRole: r.admin_role ?? null,
      onboarded: Boolean(r.onboarding_completed_at),
      displayName: r.display_name ?? null,
      hasAvatar: r.has_avatar,
    };
  });
}

export async function deleteSession(token: string) {
  await tx(null, (db) => db.query("DELETE FROM sessions WHERE token_hash = $1", [sha256(token)]));
}

// ---------- Registratie / login ----------
async function issueEmailToken(db: Db, userId: string, purpose: "verify" | "reset", hours: number) {
  const token = newToken();
  await db.query(
    "INSERT INTO email_tokens (user_id, purpose, token_hash, expires_at) VALUES ($1, $2, $3, now() + make_interval(hours => $4))",
    [userId, purpose, sha256(token), hours],
  );
  return token;
}

async function sendVerification(db: Db, userId: string, email: string) {
  const token = await issueEmailToken(db, userId, "verify", 48);
  const link = `${config.appUrl()}/verifieer?token=${token}`;
  await sendMail(db, {
    to: email,
    subject: "Bevestig je e-mailadres voor Frendie",
    text: `Hoi!\n\nBevestig je e-mailadres om plannen te maken en mee te doen:\n${link}\n\nDeze link is 48 uur geldig. Heb je je niet aangemeld? Dan kun je deze mail negeren.\n\nGroet,\nFrendie`,
  });
}

export async function register(input: { email: string; password: string }) {
  const { email, password } = z.object({ email: emailSchema, password: passwordSchema }).parse(input);
  const hash = await hashPassword(password);
  return tx(null, async (db) => {
    // De unieke index beslist ook bij twee gelijktijdige registratieverzoeken.
    const { rows } = await db.query(
      "INSERT INTO users (email, password_hash) VALUES ($1, $2) ON CONFLICT (email) DO NOTHING RETURNING id",
      [email, hash],
    );
    if (!rows[0]) {
      throw new AppError(409, "email_taken", "Er bestaat al een account met dit e-mailadres. Log in of herstel je wachtwoord.", {
        email: "Dit e-mailadres is al in gebruik.",
      });
    }
    const userId = rows[0].id as string;
    if (config.publicDemo()) {
      await db.query("UPDATE users SET email_verified_at = now() WHERE id = $1", [userId]);
    } else {
      await sendVerification(db, userId, email);
    }
    const session = await createSession(db, userId);
    return { userId, ...session };
  });
}

export async function login(input: { email: string; password: string }) {
  const email = emailSchema.safeParse(input.email);
  const invalid = new AppError(401, "invalid_credentials", "Dit e-mailadres en wachtwoord horen niet bij elkaar. Controleer ze of herstel je wachtwoord.");
  if (!email.success || typeof input.password !== "string" || input.password.length > 200) throw invalid;
  return tx(null, async (db) => {
    const { rows } = await db.query("SELECT id, password_hash FROM users WHERE email = $1", [email.data]);
    // Altijd een hash-vergelijking doen, zodat de responstijd niet verraadt of een account bestaat.
    const ok = await verifyPassword(input.password, rows[0]?.password_hash ?? (await dummyHash()));
    if (!rows[0] || !ok) throw invalid;
    return { userId: rows[0].id as string, ...(await createSession(db, rows[0].id)) };
  });
}

let _dummy: string | null = null;
async function dummyHash() {
  return (_dummy ??= await hashPassword("dummy-password-for-timing"));
}

export async function verifyEmail(token: string) {
  if (!token) throw badRequest("Deze bevestigingslink is ongeldig.");
  return tx(null, async (db) => {
    const { rows } = await db.query(
      `UPDATE email_tokens SET used_at = now()
        WHERE token_hash = $1 AND purpose = 'verify' AND used_at IS NULL AND expires_at > now()
        RETURNING user_id`,
      [sha256(token)],
    );
    if (!rows[0]) throw new AppError(400, "token_invalid", "Deze bevestigingslink is verlopen of al gebruikt. Vraag een nieuwe link aan.");
    await db.query("UPDATE users SET email_verified_at = coalesce(email_verified_at, now()) WHERE id = $1", [rows[0].user_id]);
    return { userId: rows[0].user_id as string };
  });
}

export async function resendVerification(userId: string) {
  return tx(userId, async (db) => {
    const { rows } = await db.query("SELECT email, email_verified_at FROM users WHERE id = $1", [userId]);
    if (!rows[0]) throw badRequest("Account niet gevonden.");
    if (rows[0].email_verified_at) return { alreadyVerified: true };
    await sendVerification(db, userId, rows[0].email);
    return { alreadyVerified: false };
  });
}

/** Geeft altijd hetzelfde antwoord, of het account nu bestaat of niet. */
export async function requestPasswordReset(rawEmail: string) {
  const email = emailSchema.safeParse(rawEmail);
  if (!email.success) throw badRequest("Vul een geldig e-mailadres in.", { email: "Vul een geldig e-mailadres in." });
  await tx(null, async (db) => {
    const { rows } = await db.query("SELECT id FROM users WHERE email = $1", [email.data]);
    if (!rows[0]) return;
    const token = await issueEmailToken(db, rows[0].id, "reset", 2);
    await sendMail(db, {
      to: email.data,
      subject: "Nieuw wachtwoord instellen voor Frendie",
      text: `Hoi!\n\nStel via deze link een nieuw wachtwoord in:\n${config.appUrl()}/wachtwoord-herstellen?token=${token}\n\nDe link is 2 uur geldig. Heb je dit niet aangevraagd? Dan hoef je niets te doen.\n\nGroet,\nFrendie`,
    });
  });
}

export async function resetPassword(token: string, newPassword: string) {
  const { password } = z.object({ password: passwordSchema }).parse({ password: newPassword });
  const hash = await hashPassword(password);
  return tx(null, async (db) => {
    const invalid = () => new AppError(400, "token_invalid", "Deze herstellink is verlopen of al gebruikt. Vraag een nieuwe aan.");
    const candidate = await db.query(
      "SELECT user_id FROM email_tokens WHERE token_hash = $1 AND purpose = 'reset' AND used_at IS NULL AND expires_at > now()",
      [sha256(token || "")],
    );
    if (!candidate.rows[0]) throw invalid();
    // Serialiseer herstelpogingen voor hetzelfde account, ook met verschillende links.
    // Controleer de token daarna opnieuw, want een andere poging kan hem intussen intrekken.
    await db.query("SELECT id FROM users WHERE id = $1 FOR UPDATE", [candidate.rows[0].user_id]);
    const { rows } = await db.query(
      `UPDATE email_tokens SET used_at = now()
        WHERE token_hash = $1 AND purpose = 'reset' AND used_at IS NULL AND expires_at > now()
        RETURNING user_id`,
      [sha256(token || "")],
    );
    if (!rows[0]) throw invalid();
    const userId = rows[0].user_id as string;
    await db.query("UPDATE users SET password_hash = $2 WHERE id = $1", [userId, hash]);
    await db.query("UPDATE email_tokens SET used_at = now() WHERE user_id = $1 AND purpose = 'reset' AND used_at IS NULL", [userId]);
    // Alle bestaande sessies ongeldig maken; het herstellen van een wachtwoord bevestigt ook het e-mailadres.
    await db.query("DELETE FROM sessions WHERE user_id = $1", [userId]);
    await db.query("UPDATE users SET email_verified_at = coalesce(email_verified_at, now()) WHERE id = $1", [userId]);
    return { userId, ...(await createSession(db, userId)) };
  });
}
