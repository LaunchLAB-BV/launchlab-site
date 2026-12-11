import { z } from "zod";
import { tx, type Db } from "../db";
import { badRequest, forbidden, notFound } from "../errors";
import { publishPlan } from "../realtime";
import type { SessionUser } from "./auth";
import { isModerator } from "./guards";
import { notify } from "./notifications";
import { cancelPlanTx } from "./plans";

/**
 * Minimale moderatie. Beheerrollen staan in admin_roles en zijn alleen via `npm run admin:grant` te zetten;
 * de app-databaserol heeft geen schrijfrechten op die tabel. Elke actie wordt in admin_audit_log vastgelegd.
 */
function requireModerator(user: SessionUser) {
  if (!isModerator(user)) throw forbidden("Alleen het Frendie-moderatieteam heeft hier toegang toe.");
}

async function audit(db: Db, actor: string, action: string, targetType: string, targetId: string, details: object = {}) {
  await db.query(
    "INSERT INTO admin_audit_log (actor_id, action, target_type, target_id, details) VALUES ($1, $2, $3, $4, $5)",
    [actor, action, targetType, targetId, details],
  );
}

export async function listReports(user: SessionUser, status: string | null) {
  requireModerator(user);
  return tx(user.id, async (db) => {
    const { rows } = await db.query(
      `SELECT r.id, r.target_type, r.reason, r.status, r.created_at, tp.display_name AS target_name, pl.title AS plan_title, ap.display_name AS assigned_name
         FROM reports r
         LEFT JOIN profiles tp ON tp.user_id = r.target_user_id
         LEFT JOIN plans pl ON pl.id = r.target_plan_id
         LEFT JOIN profiles ap ON ap.user_id = r.assigned_to
        WHERE ($1::text IS NULL OR r.status = $1)
        ORDER BY (r.status IN ('open','in_review')) DESC, r.created_at DESC LIMIT 200`,
      [status],
    );
    return rows.map((r) => ({
      id: r.id as string, targetType: r.target_type as string, reason: r.reason as string, status: r.status as string,
      createdAt: r.created_at.toISOString() as string, targetName: r.target_name as string | null, planTitle: r.plan_title as string | null,
      assignedName: r.assigned_name as string | null,
    }));
  });
}

export async function getReport(user: SessionUser, id: string) {
  requireModerator(user);
  if (!z.string().uuid().safeParse(id).success) throw notFound();
  return tx(user.id, async (db) => {
    const { rows } = await db.query(
      `SELECT r.*, rp.display_name AS reporter_name, tp.display_name AS target_name, tu.restricted_at AS target_restricted, ap.display_name AS assigned_name,
              (SELECT count(*)::int FROM reports x WHERE x.target_user_id = r.target_user_id) AS reports_against_target,
              pl.title AS plan_title, pl.status AS plan_status, pl.hidden_at AS plan_hidden, pl.starts_at AS plan_starts
         FROM reports r
         LEFT JOIN profiles rp ON rp.user_id = r.reporter_id
         LEFT JOIN profiles tp ON tp.user_id = r.target_user_id
         LEFT JOIN users tu ON tu.id = r.target_user_id
         LEFT JOIN plans pl ON pl.id = r.target_plan_id
         LEFT JOIN profiles ap ON ap.user_id = r.assigned_to
        WHERE r.id = $1`,
      [id],
    );
    const r = rows[0];
    if (!r) throw notFound();
    const log = await db.query(
      `SELECT l.action, l.details, l.created_at, p.display_name AS actor FROM admin_audit_log l
         LEFT JOIN profiles p ON p.user_id = l.actor_id
        WHERE (l.target_type = 'report' AND l.target_id = $1)
           OR (l.target_type = 'user' AND l.target_id = $2) OR (l.target_type = 'plan' AND l.target_id = $3)
        ORDER BY l.created_at DESC LIMIT 50`,
      [id, r.target_user_id ?? "", r.target_plan_id ?? ""],
    );
    return {
      id: r.id as string, targetType: r.target_type as string, reason: r.reason as string, details: r.details as string | null,
      evidence: r.evidence as Record<string, unknown> | null, evidencePurged: Boolean(r.evidence_purged_at),
      status: r.status as string, resolutionNote: r.resolution_note as string | null, createdAt: r.created_at.toISOString() as string,
      assignedTo: r.assigned_to as string | null, assignedName: r.assigned_name as string | null,
      reporterName: (r.reporter_name ?? (r.reporter_id ? "Onbekend" : "Verwijderd account")) as string,
      target: {
        userId: r.target_user_id as string | null, name: r.target_name as string | null,
        restricted: Boolean(r.target_restricted), reportsAgainst: (r.reports_against_target ?? 0) as number,
      },
      plan: r.target_plan_id ? {
        id: r.target_plan_id as string, title: r.plan_title as string, status: r.plan_status as string,
        hidden: Boolean(r.plan_hidden), startsAt: r.plan_starts?.toISOString() as string,
      } : null,
      log: log.rows.map((l) => ({ action: l.action as string, details: l.details, at: l.created_at.toISOString() as string, actor: (l.actor ?? "—") as string })),
    };
  });
}

const actionSchema = z.object({
  action: z.enum(["claim", "release", "in_review", "resolve", "dismiss", "hide_plan", "unhide_plan", "cancel_plan", "restrict_user", "unrestrict_user"]),
  note: z.string().trim().max(500).optional().nullable(),
});

export async function actOnReport(user: SessionUser, reportId: string, raw: unknown) {
  requireModerator(user);
  const d = actionSchema.parse(raw);
  if (!z.string().uuid().safeParse(reportId).success) throw notFound();
  return tx(user.id, async (db) => {
    const { rows } = await db.query("SELECT * FROM reports WHERE id = $1 FOR UPDATE", [reportId]);
    const r = rows[0];
    if (!r) throw notFound();
    const note = d.note || null;
    switch (d.action) {
      case "claim":
        if (r.assigned_to && r.assigned_to !== user.id) throw badRequest("Deze melding is al toegewezen aan een collega. Laat die de melding eerst vrijgeven.");
        await db.query("UPDATE reports SET assigned_to=$2, status=CASE WHEN status='open' THEN 'in_review' ELSE status END, updated_at=now() WHERE id=$1",[reportId,user.id]);
        break;
      case "release":
        if (r.assigned_to !== user.id && user.adminRole !== "admin") throw forbidden("Alleen de behandelaar of een beheerder kan deze melding vrijgeven.");
        await db.query("UPDATE reports SET assigned_to=NULL,updated_at=now() WHERE id=$1",[reportId]);
        break;
      case "in_review":
        await db.query("UPDATE reports SET status = 'in_review', assigned_to=coalesce(assigned_to,$2), updated_at = now() WHERE id = $1", [reportId,user.id]);
        break;
      case "resolve":
      case "dismiss": {
        const status = d.action === "resolve" ? "resolved" : "dismissed";
        await db.query(
          "UPDATE reports SET status = $2, resolution_note = $3, closed_at = now(), updated_at = now() WHERE id = $1",
          [reportId, status, note]);
        if (r.reporter_id) await notify(db, r.reporter_id, "report_update", null, { status });
        break;
      }
      case "hide_plan":
      case "unhide_plan": {
        if (!r.target_plan_id) throw badRequest("Deze melding hoort niet bij een plan.");
        await db.query(`UPDATE plans SET hidden_at = ${d.action === "hide_plan" ? "now()" : "NULL"}, updated_at = now() WHERE id = $1`, [r.target_plan_id]);
        await audit(db, user.id, d.action, "plan", r.target_plan_id, { reportId, note });
        publishPlan(r.target_plan_id, { type: "plan_updated" });
        break;
      }
      case "cancel_plan": {
        if (!r.target_plan_id) throw badRequest("Deze melding hoort niet bij een plan.");
        const p = await db.query("SELECT * FROM plans WHERE id = $1 FOR UPDATE", [r.target_plan_id]);
        if (!p.rows[0]) throw notFound();
        if (p.rows[0].status !== "cancelled") await cancelPlanTx(db, p.rows[0], "Geannuleerd door het Frendie-team");
        await audit(db, user.id, "cancel_plan", "plan", r.target_plan_id, { reportId, note });
        break;
      }
      case "restrict_user":
      case "unrestrict_user": {
        if (!r.target_user_id) throw badRequest("Deze melding hoort niet bij een (bestaand) account.");
        if (r.target_user_id === user.id) throw badRequest("Je kunt je eigen account niet beperken.");
        if (d.action === "restrict_user") {
          await db.query("UPDATE users SET restricted_at = now(), restricted_reason = $2 WHERE id = $1", [r.target_user_id, note]);
        } else {
          await db.query("UPDATE users SET restricted_at = NULL, restricted_reason = NULL WHERE id = $1", [r.target_user_id]);
        }
        await audit(db, user.id, d.action, "user", r.target_user_id, { reportId, note });
        break;
      }
    }
    await audit(db, user.id, d.action, "report", reportId, { note });
    return { ok: true };
  });
}

export async function listAuditLog(user: SessionUser) {
  requireModerator(user);
  return tx(user.id, async (db) => {
    const { rows } = await db.query(
      `SELECT l.id, l.action, l.target_type, l.target_id, l.details, l.created_at, p.display_name AS actor
         FROM admin_audit_log l LEFT JOIN profiles p ON p.user_id = l.actor_id ORDER BY l.created_at DESC LIMIT 200`);
    return rows.map((l) => ({
      id: Number(l.id), action: l.action as string, targetType: l.target_type as string, targetId: l.target_id as string,
      details: l.details, at: l.created_at.toISOString() as string, actor: (l.actor ?? "—") as string,
    }));
  });
}
