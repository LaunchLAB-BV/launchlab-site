import { tx } from "../db";
import { createHash } from "node:crypto";
import { AppError } from "../errors";
import { publishPlan } from "../realtime";
import { verifyPassword, type SessionUser } from "./auth";
import { notify } from "./notifications";
import { cancelPlanTx } from "./plans";
import { processWaitlistTx } from "./waitlist";

/** Export van eigen gegevens (JSON). Bevat geen gegevens van anderen behalve wat nodig is voor context. */
export async function exportAccount(user: SessionUser) {
  return tx(user.id, async (db) => {
    const q = async (sql: string, params: unknown[] = [user.id]) => (await db.query(sql, params)).rows;
    const [account] = await q("SELECT email, email_verified_at, created_at FROM users WHERE id = $1");
    const [profile] = await q(
      "SELECT display_name, place_id, bio, interests, music_genres, music_artists, has_avatar, age_confirmed_at, created_at FROM profiles WHERE user_id = $1");
    const [preferences] = await q("SELECT group_size, availability, categories, max_distance_km,preferred_energy,max_budget_cents FROM preferences WHERE user_id = $1");
    const [availability]=await q("SELECT timezone,weekly,date_slots,updated_at FROM availability_profiles WHERE user_id=$1");
    const participationDetails=await q("SELECT plan_id,first_time,confirmed_at,updated_at FROM participation_details WHERE user_id=$1");
    const reconnectionPreferences=await q("SELECT plan_id,attended,wants_again,responded_at FROM plan_reconnections WHERE user_id=$1");
    const waitlist=await q("SELECT plan_id,status,queued_at,offer_expires_at,updated_at FROM plan_waitlist WHERE user_id=$1");
    const circles=await q("SELECT c.id,c.name,c.source_plan_id,m.role,m.joined_at FROM circle_members m JOIN circles c ON c.id=m.circle_id WHERE m.user_id=$1");
    const circleVotes=await q("SELECT poll_id,option_id,created_at FROM circle_poll_votes WHERE user_id=$1");
    const organizedPlans = await q(
      `SELECT p.id, p.title, p.description, p.category, p.tags, p.starts_at, p.ends_at, p.timezone, p.place_id, p.area_label,
              p.capacity, p.cost_type, p.cost_amount_cents, p.status, p.created_at, p.first_timer_friendly,p.welcome_text,p.host_commitment,p.circle_id,p.visibility,
              md.meeting_point, md.practical_info
         FROM plans p LEFT JOIN plan_meeting_details md ON md.plan_id = p.id WHERE p.organizer_id = $1`);
    const participations = await q(
      `SELECT pa.plan_id, pl.title, pa.status, pa.role, pa.joined_at, pa.left_at FROM participations pa
         LEFT JOIN plans pl ON pl.id = pa.plan_id WHERE pa.user_id = $1`);
    const messages = await q("SELECT plan_id, body, created_at FROM messages WHERE sender_id = $1 ORDER BY created_at");
    const blocks = await q("SELECT blocked_id, created_at FROM blocks WHERE blocker_id = $1");
    const reports = await q("SELECT id, target_type, reason, details, status, created_at FROM reports WHERE reporter_id = $1");
    const feedback = await q("SELECT plan_id, attended, pleasant, would_join_again, created_at FROM feedback WHERE user_id = $1");
    const notifications = await q("SELECT type, plan_id, data, read_at, created_at FROM notifications WHERE user_id = $1");
    const [notificationPreferences]=await q("SELECT email,push,reminders,quiet_start,quiet_end,analytics,updated_at FROM notification_preferences WHERE user_id=$1");
    const pushDevices=(await q("SELECT endpoint,created_at FROM push_subscriptions WHERE user_id=$1")).map(r=>({service:new URL(r.endpoint).origin,deviceFingerprint:createHash("sha256").update(r.endpoint).digest("hex"),createdAt:r.created_at}));
    const planNotificationPreferences=await q("SELECT plan_id,muted FROM plan_notification_preferences WHERE user_id=$1");
    const productEvents=await q("SELECT event_type,entity_id,created_at FROM product_events WHERE user_id=$1 ORDER BY created_at");
    const appeals=await q("SELECT id,report_id,reason,status,review_note,created_at,updated_at FROM moderation_appeals WHERE user_id=$1");
    const notificationDeliveries=await q("SELECT notification_id,channel,status,attempts,last_error_code,created_at,updated_at FROM notification_deliveries WHERE user_id=$1");
    return {
      exportedAt: new Date().toISOString(),
      note: "Export van je Frendie-gegevens. Berichten van anderen en de identiteit van mensen die jou hebben gemeld zijn niet opgenomen.",
      account, profile, preferences, organizedPlans, participations, messages, blocks, reports, feedback, notifications,
      availability,participationDetails,reconnectionPreferences,waitlist,circles,circleVotes,
      notificationPreferences,pushDevices,planNotificationPreferences,productEvents,appeals,notificationDeliveries,
    };
  });
}

/**
 * Account verwijderen (zie SPEC.md §Verwijderen):
 *  - eigen toekomstige gepubliceerde plannen: geannuleerd, deelnemers krijgen een melding; plan blijft zonder organisator bestaan;
 *  - eigen concepten: verwijderd;
 *  - deelnames, berichten, notificaties, blokkades, feedback, profiel, foto, sessies: verwijderd (cascade);
 *  - meldingen die je deed: blijven voor moderatie, zonder koppeling aan jou;
 *  - meldingen over jou: blijven inclusief bewijs-momentopname tot de bewaartermijn verloopt.
 */
export async function deleteAccount(user: SessionUser, password: string) {
  const affected = await tx(user.id, async (db) => {
    const { rows } = await db.query("SELECT password_hash FROM users WHERE id = $1", [user.id]);
    if (!rows[0] || !(await verifyPassword(String(password ?? ""), rows[0].password_hash))) {
      throw new AppError(400, "wrong_password", "Dit wachtwoord klopt niet. Je account is niet verwijderd.", { password: "Onjuist wachtwoord." });
    }
    const own = await db.query(
      "SELECT * FROM plans WHERE organizer_id = $1 AND status = 'published' AND ends_at > now() FOR UPDATE", [user.id]);
    for (const plan of own.rows) await cancelPlanTx(db, plan, "De organisator heeft het account verwijderd.");
    await db.query("DELETE FROM plans WHERE organizer_id = $1 AND status = 'draft'", [user.id]);
    const joined = await db.query(
      `SELECT p.id, p.title, p.organizer_id FROM participations pa JOIN plans p ON p.id = pa.plan_id
        WHERE pa.user_id = $1 AND pa.status = 'active' AND pa.role = 'participant' AND p.status = 'published' AND p.starts_at > now()`,
      [user.id]);
    for (const p of joined.rows) {
      if (p.organizer_id) await notify(db, p.organizer_id, "participant_left", p.id, { title: p.title, name: "Een deelnemer" });
    }
    const offered=await db.query("SELECT plan_id FROM plan_waitlist WHERE user_id=$1 AND status IN ('waiting','offered')",[user.id]);
    await db.query("DELETE FROM users WHERE id = $1", [user.id]);
    return [...new Set([...own.rows.map((r) => r.id as string), ...joined.rows.map((r) => r.id as string),...offered.rows.map(r=>r.plan_id as string)])];
  });
  for (const planId of affected) {
    // The deleted account no longer has a context; the bounded function rechecks every candidate.
    // A temporary refresh failure must not report a committed deletion as unsuccessful.
    // Persisted pending queue rows are retried by the regular worker and every subsequent join.
    await tx(null,db=>processWaitlistTx(db,planId)).catch(()=>{});
    publishPlan(planId, { type: "membership", userId: user.id });
  }
  return { deleted: true };
}
