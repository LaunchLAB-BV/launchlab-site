import { z } from "zod";
import { REPORT_REASON_IDS } from "@/config/catalog";
import { tx } from "../db";
import { badRequest, notFound } from "../errors";
import { rateLimit } from "../ratelimit";
import { publishPlan } from "../realtime";
import type { SessionUser } from "./auth";

const uuid = z.string().uuid();

/**
 * Blokkeren:
 *  - voorkomt nieuwe gezamenlijke deelname (in beide richtingen);
 *  - de blokker ontvangt/ziet geen berichten meer van de geblokkeerde persoon (ook via de API, afgedwongen met RLS);
 *  - niemand wordt stilzwijgend uit een bestaande groep verwijderd.
 */
export async function blockUser(user: SessionUser, targetId: string) {
  if (!uuid.safeParse(targetId).success) throw notFound();
  if (targetId === user.id) throw badRequest("Je kunt jezelf niet blokkeren.");
  await rateLimit(`block:${user.id}`, 30, 3600_000);
  const shared = await tx(user.id, async (db) => {
    const t = await db.query("SELECT 1 FROM users WHERE id = $1", [targetId]);
    if (!t.rowCount) throw notFound("Deze persoon bestaat niet (meer).");
    await db.query("INSERT INTO blocks (blocker_id, blocked_id) VALUES ($1, $2) ON CONFLICT DO NOTHING", [user.id, targetId]);
    const { rows } = await db.query(
      `SELECT a.plan_id FROM participations a JOIN participations b ON b.plan_id = a.plan_id
        WHERE a.user_id = $1 AND b.user_id = $2 AND a.status = 'active' AND b.status = 'active'`,
      [user.id, targetId],
    );
    return rows.map((r) => r.plan_id as string);
  });
  for (const planId of shared) publishPlan(planId, { type: "blocks_changed", userId: user.id });
  return { blocked: true, sharedPlanIds: shared };
}

export async function unblockUser(user: SessionUser, targetId: string) {
  if (!uuid.safeParse(targetId).success) throw notFound();
  await tx(user.id, (db) => db.query("DELETE FROM blocks WHERE blocker_id = $1 AND blocked_id = $2", [user.id, targetId]));
  return { blocked: false };
}

export async function listBlocks(user: SessionUser) {
  return tx(user.id, async (db) => {
    const { rows } = await db.query(
      `SELECT b.blocked_id, b.created_at, p.display_name FROM blocks b LEFT JOIN profiles p ON p.user_id = b.blocked_id
        WHERE b.blocker_id = $1 ORDER BY b.created_at DESC`,
      [user.id],
    );
    return rows.map((r) => ({ userId: r.blocked_id as string, displayName: (r.display_name ?? "Onbekend") as string, at: r.created_at.toISOString() as string }));
  });
}

const reportSchema = z.object({
  targetType: z.enum(["user", "plan", "message"]),
  targetId: z.union([z.string(), z.number()]),
  reason: z.string().refine((v) => REPORT_REASON_IDS.includes(v), "Kies een reden."),
  details: z.string().trim().max(1000, "Gebruik maximaal 1000 tekens.").optional().nullable(),
});

/**
 * Melding maken. De identiteit van de melder wordt nooit aan de gemelde persoon getoond.
 * Bij een bericht wordt een momentopname als bewijs bewaard (apart bewaarbeleid, zie jobs).
 */
export async function createReport(user: SessionUser, raw: unknown) {
  const d = reportSchema.parse(raw);
  await rateLimit(`report:${user.id}`, 10, 3600_000);
  return tx(user.id, async (db) => {
    let targetUser: string | null = null;
    let targetPlan: string | null = null;
    let targetMessage: number | null = null;
    let evidence: Record<string, unknown> | null = null;

    if (d.targetType === "message") {
      const id = Number(d.targetId);
      if (!Number.isSafeInteger(id)) throw notFound();
      // RLS: je kunt alleen berichten melden die je zelf mag lezen.
      const { rows } = await db.query("SELECT id, plan_id, sender_id, body, created_at FROM messages WHERE id = $1", [id]);
      if (!rows[0]) throw notFound("Dit bericht is niet (meer) beschikbaar.");
      targetMessage = id;
      targetUser = rows[0].sender_id;
      targetPlan = rows[0].plan_id;
      evidence = { kind: "message", body: rows[0].body, sentAt: rows[0].created_at.toISOString() };
    } else if (d.targetType === "plan") {
      const id = String(d.targetId);
      if (!uuid.safeParse(id).success) throw notFound();
      const { rows } = await db.query(
        `SELECT p.id, p.title, p.description, p.organizer_id FROM plans p
          WHERE p.id = $1 AND (p.status <> 'draft' OR p.organizer_id = $2)`, [id, user.id]);
      if (!rows[0]) throw notFound();
      targetPlan = id;
      targetUser = rows[0].organizer_id;
      evidence = { kind: "plan", title: rows[0].title, description: rows[0].description };
    } else {
      const id = String(d.targetId);
      if (!uuid.safeParse(id).success) throw notFound();
      const { rows } = await db.query("SELECT user_id, display_name, bio FROM profiles WHERE user_id = $1", [id]);
      if (!rows[0]) throw notFound();
      targetUser = id;
      evidence = { kind: "profile", displayName: rows[0].display_name, bio: rows[0].bio };
    }
    if (targetUser === user.id && d.targetType !== "plan") throw badRequest("Je kunt jezelf niet melden.");

    const { rows } = await db.query(
      `INSERT INTO reports (reporter_id, target_type, target_user_id, target_plan_id, target_message_id, reason, details, evidence)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8) RETURNING id, status, created_at`,
      [user.id, d.targetType, targetUser, targetPlan, targetMessage, d.reason, d.details || null, evidence],
    );
    return { id: rows[0].id as string, status: rows[0].status as string, createdAt: rows[0].created_at.toISOString() as string };
  });
}

export async function listMyReports(user: SessionUser) {
  return tx(user.id, async (db) => {
    const { rows } = await db.query(
      "SELECT id, target_type, reason, status, created_at, updated_at FROM reports WHERE reporter_id = $1 ORDER BY created_at DESC",
      [user.id],
    );
    return rows.map((r) => ({
      id: r.id as string, targetType: r.target_type as string, reason: r.reason as string, status: r.status as string,
      createdAt: r.created_at.toISOString() as string, updatedAt: r.updated_at.toISOString() as string,
    }));
  });
}
