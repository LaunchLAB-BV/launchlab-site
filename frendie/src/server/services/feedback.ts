import { z } from "zod";
import { tx } from "../db";
import { conflict, forbidden, notFound } from "../errors";
import type { SessionUser } from "./auth";

const schema = z.object({
  attended: z.enum(["yes", "no"]).optional().nullable(),
  pleasant: z.enum(["yes", "neutral", "no"]).optional().nullable(),
  wouldJoinAgain: z.enum(["yes", "maybe", "no"]).optional().nullable(),
});

/**
 * Privéfeedback na afloop. Zelfrapportage: wordt nergens openbaar getoond,
 * leidt niet tot een score of automatisch oordeel over personen.
 */
export async function submitFeedback(user: SessionUser, planId: string, raw: unknown) {
  const d = schema.parse(raw);
  if (!z.string().uuid().safeParse(planId).success) throw notFound();
  return tx(user.id, async (db) => {
    const { rows } = await db.query(
      `SELECT p.status, p.ends_at, pa.status AS member FROM plans p
         LEFT JOIN participations pa ON pa.plan_id = p.id AND pa.user_id = $2 WHERE p.id = $1
         AND (p.visibility='public' OR is_circle_member(p.circle_id,$2))`,
      [planId, user.id],
    );
    const r = rows[0];
    if (!r) throw notFound();
    if (r.member !== "active") throw forbidden("Alleen deelnemers kunnen feedback geven.");
    if (r.status === "cancelled" || r.status === "draft" || r.ends_at > new Date()) {
      throw conflict("not_finished", "Feedback kan pas na afloop van het plan.");
    }
    await db.query("SELECT id FROM lock_plan_for_viewer($1)",[planId]);
    const consent=(await db.query("SELECT attended,wants_again FROM plan_reconnections WHERE plan_id=$1 AND user_id=$2",[planId,user.id])).rows[0];
    if(consent&&((d.attended!=null&&d.attended!==(consent.attended?"yes":"no"))
      ||(d.wouldJoinAgain!=null&&d.wouldJoinAgain!==(consent.wants_again?"yes":"no")))){
      throw conflict("use_reconnect","Wijzig je aanwezigheid of toestemming bij ‘Opnieuw afspreken’, zodat je kringkeuze ook wordt bijgewerkt.");
    }
    await db.query(
      `INSERT INTO feedback (plan_id, user_id, attended, pleasant, would_join_again) VALUES ($1, $2, $3, $4, $5)
       ON CONFLICT (plan_id, user_id) DO UPDATE SET
         attended = CASE WHEN $6 THEN EXCLUDED.attended ELSE feedback.attended END,
         pleasant = CASE WHEN $7 THEN EXCLUDED.pleasant ELSE feedback.pleasant END,
         would_join_again = CASE WHEN $8 THEN EXCLUDED.would_join_again ELSE feedback.would_join_again END`,
      [planId, user.id, consent?(consent.attended?"yes":"no"):d.attended??null, d.pleasant??null,
        consent?(consent.wants_again?"yes":"no"):d.wouldJoinAgain??null,
        Boolean(consent)||d.attended!==undefined,d.pleasant!==undefined,Boolean(consent)||d.wouldJoinAgain!==undefined],
    );
    await db.query(
      "UPDATE notifications SET read_at = now() WHERE user_id = $1 AND plan_id = $2 AND type = 'feedback_request' AND read_at IS NULL",
      [user.id, planId],
    );
    return { ok: true };
  });
}
