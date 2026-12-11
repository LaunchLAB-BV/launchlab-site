import pg from "pg";
import { randomUUID } from "node:crypto";
import { closePool } from "@/server/db";
import { getSessionUser, register, verifyEmail, type SessionUser } from "@/server/services/auth";
import { completeOnboarding } from "@/server/services/profile";
import { createPlan } from "@/server/services/plans";
import { dayKey } from "@/lib/format";

/** Eigenaarsverbinding: alleen voor testopzet en inspectie, nooit om autorisatie te bewijzen. */
export const owner = new pg.Pool({ connectionString: process.env.MIGRATION_DATABASE_URL, max: 3 });
/** App-rolverbinding zonder transactiewrapper, voor ruwe RLS-controles. */
export const appPool = new pg.Pool({ connectionString: process.env.DATABASE_URL, max: 3 });

export async function resetData() {
  await owner.query(`TRUNCATE users, plans, reports, admin_audit_log, dev_outbox RESTART IDENTITY CASCADE`);
}

export async function teardown() {
  await owner.end();
  await appPool.end();
  await closePool();
}

let n = 0;
export async function makeUser(name: string, opts: { verify?: boolean; onboard?: boolean; place?: string } = {}) {
  const email = `${name.toLowerCase()}-${++n}-${randomUUID().slice(0, 6)}@test.frendie.eu`;
  const reg = await register({ email, password: "een-lang-wachtwoord" });
  if (opts.verify !== false) {
    const { rows } = await owner.query("SELECT body FROM dev_outbox WHERE to_email = $1 ORDER BY id DESC LIMIT 1", [email]);
    const token = /token=([\w-]+)/.exec(rows[0].body)![1];
    await verifyEmail(token);
  }
  if (opts.onboard !== false) {
    await completeOnboarding(reg.userId, {
      displayName: name, ageConfirmed: true, placeId: opts.place ?? "blauwestad",
      interests: ["livemusic", "coffee"], categories: ["coffee"],
    });
  }
  const user = (await getSessionUser(reg.token)) as SessionUser;
  return { ...user, token: reg.token, email };
}

export async function refresh(u: { token: string }) {
  return (await getSessionUser(u.token)) as SessionUser;
}

export function futureDate(days: number) {
  const d = new Date(Date.now() + days * 86400_000);
  return dayKey(d, "Europe/Amsterdam");
}

export function planInput(over: Record<string, unknown> = {}) {
  return {
    title: "Koffie bij het station",
    description: "Even rustig koffie drinken en kennismaken.",
    category: "coffee",
    tags: ["coffee"],
    date: futureDate(3),
    startTime: "10:00",
    endTime: "11:30",
    placeId: "blauwestad",
    meetingPoint: "Jachthaven Blauwestad, bij het informatiebord",
    capacity: 4,
    costType: "own",
    publish: true,
    ...over,
  };
}

export async function makePlan(user: SessionUser, over: Record<string, unknown> = {}) {
  return createPlan(user, planInput(over));
}

/** Zet een plan (via eigenaarsrol) in het verleden, om tijdsafhankelijke regels te testen. */
export async function movePlanToPast(planId: string, daysAgo = 1) {
  await owner.query(
    `UPDATE plans SET starts_at = now() - make_interval(days => $2) - interval '2 hours',
                      ends_at = now() - make_interval(days => $2) WHERE id = $1`,
    [planId, daysAgo]);
}

export async function expectError(p: Promise<unknown>, code: string) {
  try {
    await p;
  } catch (e) {
    const c = (e as Error).name === "ZodError" ? "invalid_input" : (e as { code?: string }).code;
    if (c !== code) throw new Error(`Verwachtte fout ${code}, kreeg ${c}: ${(e as Error).message}`);
    return e;
  }
  throw new Error(`Verwachtte fout ${code}, maar de actie slaagde`);
}
