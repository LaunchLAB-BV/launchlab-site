import { z } from "zod";
import { tx, type Db } from "../db";
import { AppError, forbidden, notFound } from "../errors";
import { rateLimit } from "../ratelimit";
import { publishPlan } from "../realtime";
import type { SessionUser } from "./auth";
import { assertCanParticipate } from "./guards";
import { markChatRead, notifyChatActivity } from "./notifications";

export type ChatMessage = {
  id: number;
  clientId: string;
  senderId: string;
  senderName: string;
  body: string;
  createdAt: string;
};

export type ChatAccess = {
  read: boolean;
  write: boolean;
  reason: string | null;
  planTitle: string;
  timezone: string;
};

/**
 * Toegangsregels planchat:
 *  - lezen: actieve deelnemer (incl. organisator) van een niet-concept plan;
 *  - schrijven: daarnaast plan gepubliceerd, niet verborgen, niet afgelopen, en account niet beperkt.
 *  Na eindtijd of annulering: alleen-lezen voor resterende deelnemers.
 */
export async function chatAccess(db: Db, userId: string, planId: string): Promise<ChatAccess> {
  if (!z.string().uuid().safeParse(planId).success) throw notFound();
  const { rows } = await db.query(
    `SELECT p.title, p.status, p.hidden_at, p.ends_at, p.timezone,p.visibility,is_circle_member(p.circle_id,$2) AS circle_member,pa.status AS member_status, u.restricted_at
       FROM plans p
       LEFT JOIN participations pa ON pa.plan_id = p.id AND pa.user_id = $2
       LEFT JOIN users u ON u.id = $2
      WHERE p.id = $1`,
    [planId, userId],
  );
  const r = rows[0];
  if (!r) throw notFound();
  if(r.visibility==='circle'&&!r.circle_member)throw notFound();
  const read = r.member_status === "active" && r.status !== "draft" && (r.visibility==='public'||r.circle_member);
  if (!read) return { read: false, write: false, reason: "Alleen deelnemers kunnen deze chat lezen.", planTitle: r.title, timezone: r.timezone };
  let reason: string | null = null;
  if (r.status === "cancelled") reason = "Dit plan is geannuleerd. De chat is alleen nog te lezen.";
  else if (r.hidden_at) reason = "Dit plan is verborgen door het Frendie-team. De chat is alleen nog te lezen.";
  else if (r.ends_at <= new Date()) reason = "Dit plan is voorbij. De chat is alleen nog te lezen.";
  else if (r.restricted_at) reason = "Je account is tijdelijk beperkt; je kunt nu geen berichten sturen.";
  return { read, write: reason === null, reason, planTitle: r.title, timezone: r.timezone };
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const toMessage = (r: any): ChatMessage => ({
  id: Number(r.id), clientId: r.client_id, senderId: r.sender_id, senderName: r.display_name ?? "Verwijderd account",
  body: r.body, createdAt: r.created_at.toISOString(),
});

export async function listMessages(user: SessionUser, planId: string, opts: { afterId?: number; beforeId?: number; limit?: number } = {}) {
  const { afterId, beforeId, limit } = z.object({
    afterId: z.number().int().nonnegative().max(Number.MAX_SAFE_INTEGER).optional(),
    beforeId: z.number().int().positive().max(Number.MAX_SAFE_INTEGER).optional(),
    limit: z.number().int().min(1).max(200).default(100),
  }).refine((p) => p.afterId === undefined || p.beforeId === undefined, "Kies één richting om berichten te laden.").parse(opts);
  return tx(user.id, async (db) => {
    const access = await chatAccess(db, user.id, planId);
    if (!access.read) throw forbidden(access.reason ?? undefined);
    // RLS filtert berichten van mensen die deze gebruiker heeft geblokkeerd.
    const { rows } = afterId !== undefined
      ? await db.query(
          `SELECT m.*, pf.display_name FROM messages m LEFT JOIN profiles pf ON pf.user_id = m.sender_id
            WHERE m.plan_id = $1 AND m.id > $2 ORDER BY m.id LIMIT $3`,
          [planId, afterId, limit + 1])
      : await db.query(
          `SELECT m.*, pf.display_name FROM messages m LEFT JOIN profiles pf ON pf.user_id = m.sender_id
            WHERE m.plan_id = $1 AND ($2::bigint IS NULL OR m.id < $2) ORDER BY m.id DESC LIMIT $3`,
          [planId, beforeId ?? null, limit + 1]);
    await markChatRead(db, user.id, planId);
    const hasMore = afterId !== undefined && rows.length > limit;
    const hasMoreOlder = afterId === undefined && rows.length > limit;
    const page = rows.slice(0, limit);
    if (afterId === undefined) page.reverse();
    return { messages: page.map(toMessage), access, hasMore, hasMoreOlder };
  });
}

const postSchema = z.object({
  clientId: z.string().uuid("Ongeldige berichtsleutel."),
  body: z.string().trim().min(1, "Je bericht is leeg.").max(2000, "Je bericht is te lang (max. 2000 tekens)."),
});

/** Idempotent: dezelfde clientId van dezelfde afzender levert hetzelfde opgeslagen bericht op. */
export async function postMessage(user: SessionUser, planId: string, raw: unknown) {
  assertCanParticipate(user);
  const d = postSchema.parse(raw);
  await rateLimit(`msg:${user.id}`, 30, 60_000);
  const result = await tx(user.id, async (db) => {
    const access = await chatAccess(db, user.id, planId);
    if (!access.read) throw forbidden(access.reason ?? undefined);
    if (!access.write) throw new AppError(409, "chat_read_only", access.reason ?? "Deze chat is alleen-lezen.");
    const ins = await db.query(
      `INSERT INTO messages (plan_id, sender_id, client_id, body) VALUES ($1, $2, $3, $4)
       ON CONFLICT (plan_id, sender_id, client_id) DO NOTHING RETURNING *`,
      [planId, user.id, d.clientId, d.body],
    );
    if (!ins.rows[0]) {
      const ex = await db.query(
        "SELECT * FROM messages WHERE plan_id = $1 AND sender_id = $2 AND client_id = $3", [planId, user.id, d.clientId]);
      return { message: toMessage({ ...ex.rows[0], display_name: user.displayName }), duplicate: true };
    }
    // Melding naar andere actieve deelnemers, behalve wie de afzender heeft geblokkeerd.
    const { rows: recips } = await db.query(
      `SELECT pa.user_id FROM participations pa
        WHERE pa.plan_id = $1 AND pa.status = 'active' AND pa.user_id <> $2
          AND NOT EXISTS (SELECT 1 FROM blocks b WHERE b.blocker_id = pa.user_id AND b.blocked_id = $2)`,
      [planId, user.id],
    );
    await notifyChatActivity(db, recips.map((r) => r.user_id), planId, access.planTitle);
    return { message: toMessage({ ...ins.rows[0], display_name: user.displayName }), duplicate: false };
  });
  if (!result.duplicate) publishPlan(planId, { type: "message", messageId: result.message.id, senderId: user.id });
  return result;
}

/** Eén bericht ophalen namens een kijker (RLS + blokkades). Voor realtime-doorgifte. */
export async function getMessageForViewer(userId: string, planId: string, messageId: number): Promise<ChatMessage | null> {
  return tx(userId, async (db) => {
    try { if(!(await chatAccess(db,userId,planId)).read)return null; } catch(e) { if(e instanceof AppError&&e.status===404)return null;throw e; }
    const { rows } = await db.query(
      `SELECT m.*, pf.display_name FROM messages m LEFT JOIN profiles pf ON pf.user_id = m.sender_id
        WHERE m.id = $1 AND m.plan_id = $2`,
      [messageId, planId],
    );
    return rows[0] ? toMessage(rows[0]) : null;
  });
}

export async function readAccess(userId: string, planId: string) {
  return tx(userId, (db) => chatAccess(db, userId, planId));
}

/** Overzicht van planchats voor "Berichten". */
export async function listChats(user: SessionUser) {
  return tx(user.id, async (db) => {
    const { rows } = await db.query(
      `SELECT p.id, p.title, p.category, p.starts_at, p.ends_at, p.timezone, p.status,
              lm.body AS last_body, lm.created_at AS last_at, lpf.display_name AS last_name, lm.sender_id AS last_sender,
              coalesce((n.data->>'count')::int, 0) AS unread
         FROM participations pa
         JOIN plans p ON p.id = pa.plan_id AND p.status <> 'draft'
         LEFT JOIN LATERAL (
           SELECT m.body, m.created_at, m.sender_id FROM messages m WHERE m.plan_id = p.id ORDER BY m.id DESC LIMIT 1
         ) lm ON true
         LEFT JOIN profiles lpf ON lpf.user_id = lm.sender_id
         LEFT JOIN notifications n ON n.user_id = $1 AND n.dedupe_key = 'chat:' || p.id::text AND n.read_at IS NULL
        WHERE pa.user_id = $1 AND pa.status = 'active' AND (p.visibility='public' OR is_circle_member(p.circle_id,$1))
        ORDER BY coalesce(lm.created_at, p.starts_at) DESC`,
      [user.id],
    );
    return rows.map((r) => ({
      planId: r.id as string, title: r.title as string, category: r.category as string,
      startsAt: r.starts_at.toISOString() as string, endsAt: r.ends_at.toISOString() as string, timezone: r.timezone as string,
      status: (r.status === "published" && r.ends_at <= new Date() ? "completed" : r.status) as string,
      last: r.last_at ? { body: r.last_body as string, at: r.last_at.toISOString() as string, name: (r.last_sender === user.id ? "Jij" : r.last_name ?? "Iemand") as string } : null,
      unread: r.unread as number,
    }));
  });
}
