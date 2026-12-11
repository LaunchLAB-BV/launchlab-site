import type pg from "pg";

/**
 * Periodieke opruimtaak. Draait met de EIGENAARSROL (MIGRATION_DATABASE_URL), buiten de webapp.
 * Aanroepen: `npm run jobs:cleanup` (bijvoorbeeld elk uur via cron of een geplande taak).
 */
export async function runCleanup(
  db: pg.ClientBase,
  opts: { chatRetentionDays: number; evidenceRetentionDays: number },
) {
  const out: Record<string, number> = {};
  await db.query("BEGIN");
  try {
    // 1. Afgelopen plannen afronden en privé om feedback vragen.
    const done = await db.query(
      `UPDATE plans SET status = 'completed', updated_at = now()
        WHERE status = 'published' AND ends_at <= now() RETURNING id, title`);
    out.plansCompleted = done.rowCount ?? 0;
    for (const p of done.rows) {
      await db.query(
        `INSERT INTO notifications (user_id, type, plan_id, data, dedupe_key)
         SELECT pa.user_id, 'feedback_request', $1::uuid, jsonb_build_object('title', $2::text), 'feedback:' || $1::uuid::text
           FROM participations pa WHERE pa.plan_id = $1::uuid AND pa.status = 'active'
         ON CONFLICT (user_id, dedupe_key) WHERE dedupe_key IS NOT NULL DO NOTHING`,
        [p.id, p.title]);
    }
    // 2. Chatinhoud verwijderen na de bewaartermijn (gerekend vanaf eindtijd of annulering, wat eerder is).
    const msgs = await db.query(
      `DELETE FROM messages m USING plans p
        WHERE m.plan_id = p.id
          AND least(p.ends_at, coalesce(p.cancelled_at, p.ends_at)) < now() - make_interval(days => $1)`,
      [opts.chatRetentionDays]);
    out.messagesDeleted = msgs.rowCount ?? 0;
    // 3. Bewijs bij afgehandelde meldingen wissen na de aparte bewaartermijn.
    const ev = await db.query(
      `UPDATE reports SET evidence = NULL, evidence_purged_at = now()
        WHERE evidence IS NOT NULL AND closed_at IS NOT NULL AND closed_at < now() - make_interval(days => $1)`,
      [opts.evidenceRetentionDays]);
    out.evidencePurged = ev.rowCount ?? 0;
    // 4. Verlopen sessies, tokens, dev-mails en oude notificaties.
    out.sessionsDeleted = (await db.query("DELETE FROM sessions WHERE expires_at < now()")).rowCount ?? 0;
    out.tokensDeleted = (await db.query("DELETE FROM email_tokens WHERE expires_at < now() - interval '1 day' OR used_at < now() - interval '1 day'")).rowCount ?? 0;
    out.devMailsDeleted = (await db.query("DELETE FROM dev_outbox WHERE created_at < now() - interval '7 days'")).rowCount ?? 0;
    out.notificationsDeleted = (await db.query("DELETE FROM notifications WHERE updated_at < now() - interval '90 days'")).rowCount ?? 0;
    await db.query("COMMIT");
  } catch (e) {
    await db.query("ROLLBACK");
    throw e;
  }
  return out;
}
