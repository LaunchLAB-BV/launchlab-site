import { tx, type Db } from "../db";
import { publishUser } from "../realtime";

export type NotificationType =
  | "participant_joined"
  | "participant_left"
  | "removed_from_plan"
  | "plan_changed"
  | "plan_cancelled"
  | "chat_activity"
  | "feedback_request"
  | "report_update"
  | "waitlist_offer" | "waitlist_expired" | "circle_created" | "circle_poll"
  | "participation_confirmed" | "plan_reminder" | "appeal_update";

export async function notify(
  db: Db,
  userId: string,
  type: NotificationType,
  planId: string | null,
  data: Record<string, unknown> = {},
) {
  await db.query("INSERT INTO notifications (user_id, type, plan_id, data) VALUES ($1, $2, $3, $4)", [
    userId, type, planId, data,
  ]);
  publishUser(userId, { type: "notification" });
}

/** Chatactiviteit wordt per plan samengevoegd tot één (ongelezen) melding met teller. */
export async function notifyChatActivity(db: Db, userIds: string[], planId: string, planTitle: string) {
  for (const userId of userIds) {
    await db.query(
      `INSERT INTO notifications (user_id, type, plan_id, data, dedupe_key)
       VALUES ($1, 'chat_activity', $2::uuid, jsonb_build_object('count', 1, 'title', $3::text), 'chat:' || $2::text)
       ON CONFLICT (user_id, dedupe_key) WHERE dedupe_key IS NOT NULL DO UPDATE SET
         data = jsonb_build_object(
           'count', CASE WHEN notifications.read_at IS NULL THEN coalesce((notifications.data->>'count')::int, 0) + 1 ELSE 1 END,
           'title', $3::text),
         read_at = NULL,
         updated_at = now()`,
      [userId, planId, planTitle],
    );
    publishUser(userId, { type: "notification" });
  }
}

export type NotificationDto = {
  id: number;
  type: NotificationType;
  planId: string | null;
  data: Record<string, unknown>;
  read: boolean;
  at: string;
};

export async function listNotifications(userId: string, limit = 50): Promise<NotificationDto[]> {
  return tx(userId, async (db) => {
    const { rows } = await db.query(
      `SELECT id, type, plan_id, data, read_at, updated_at FROM notifications
        WHERE user_id = $1 ORDER BY updated_at DESC LIMIT $2`,
      [userId, limit],
    );
    return rows.map((r) => ({
      id: Number(r.id), type: r.type, planId: r.plan_id, data: r.data, read: Boolean(r.read_at), at: r.updated_at.toISOString(),
    }));
  });
}

export async function unreadCount(userId: string): Promise<number> {
  return tx(userId, async (db) => {
    const { rows } = await db.query("SELECT count(*)::int AS n FROM notifications WHERE user_id = $1 AND read_at IS NULL", [userId]);
    return rows[0].n;
  });
}

export async function markRead(userId: string, ids: number[] | "all") {
  await tx(userId, async (db) => {
    if (ids === "all") {
      await db.query("UPDATE notifications SET read_at = now() WHERE user_id = $1 AND read_at IS NULL", [userId]);
    } else {
      await db.query("UPDATE notifications SET read_at = now() WHERE user_id = $1 AND id = ANY($2::bigint[])", [userId, ids]);
    }
  });
}

/** Markeer chatmelding voor een plan als gelezen (bij openen van de chat). */
export async function markChatRead(db: Db, userId: string, planId: string) {
  await db.query(
    "UPDATE notifications SET read_at = now() WHERE user_id = $1 AND dedupe_key = 'chat:' || $2::text AND read_at IS NULL",
    [userId, planId],
  );
}
