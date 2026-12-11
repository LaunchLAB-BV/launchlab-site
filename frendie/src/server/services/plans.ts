import { z } from "zod";
import {
  AVAILABILITY, CATEGORY_IDS, DEFAULT_TIMEZONE, INTEREST_IDS, MUSIC_GENRES, PLAN_LIMITS,
  categoryLabel, interestLabel,
} from "@/config/catalog";
import { distanceKm, isValidPlace, placeById } from "@/config/pilot";
import { dayKey, zonedToUtcIso } from "@/lib/format";
import { scorePlan, type TimeSlot } from "@/lib/ranking";
import type { PlanMetadata, AvailabilityDto } from "@/lib/nextlevel-types";
import { availabilityMatch } from "@/lib/availability";
import { config } from "../config";
import { tx, type Db } from "../db";
import { AppError, badRequest, conflict, forbidden, notFound } from "../errors";
import { rateLimit } from "../ratelimit";
import { publishPlan } from "../realtime";
import type { SessionUser } from "./auth";
import { assertCanParticipate } from "./guards";
import { notify } from "./notifications";
import { processWaitlistTx } from "./waitlist";

// ---------- Invoer ----------
const TAG_IDS = [...INTEREST_IDS, ...MUSIC_GENRES];
const dateStr = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Kies een datum.");
const timeStr = z.string().regex(/^\d{2}:\d{2}$/, "Kies een tijd.");
const meetingPointRequired = "Vul een openbare ontmoetingsplek in (bv. ‘ingang van het station’).";

export const planInputSchema = z.object({
  title: z.string().trim().min(3, "Geef je plan een titel van minimaal 3 tekens.").max(80, "Gebruik maximaal 80 tekens."),
  description: z.string().trim().min(10, "Vertel in minimaal 10 tekens wat jullie gaan doen.").max(1000, "Gebruik maximaal 1000 tekens."),
  category: z.string().refine((v) => CATEGORY_IDS.includes(v), "Kies een categorie."),
  tags: z.array(z.string().refine((v) => TAG_IDS.includes(v))).max(6, "Kies maximaal 6 interesses.").default([]),
  date: dateStr,
  startTime: timeStr,
  endDate: dateStr.optional().nullable(),
  endTime: timeStr,
  timezone: z.string().default(DEFAULT_TIMEZONE).refine((tz) => {
    try { new Intl.DateTimeFormat("nl-NL", { timeZone: tz }); return true; } catch { return false; }
  }, "Onbekende tijdzone."),
  placeId: z.string().refine(isValidPlace, "Kies een plaats in het pilotgebied."),
  areaLabel: z.string().trim().max(60, "Gebruik maximaal 60 tekens.").optional().nullable(),
  meetingPoint: z.string().trim().max(200).default(""),
  practicalInfo: z.string().trim().max(500).optional().nullable(),
  capacity: z.coerce.number().int().min(PLAN_LIMITS.minCapacity, "Minimaal 2 personen.").max(PLAN_LIMITS.maxCapacity, "Maximaal 8 personen."),
  costType: z.enum(["free", "own", "amount"]),
  costAmount: z.union([z.string(), z.number()]).optional().nullable(),
  energyLevel: z.enum(["calm", "medium", "active"]).default("medium"),
  publish: z.boolean().default(true),
  firstTimerFriendly: z.boolean().default(false),
  welcomeText: z.string().trim().max(400).optional().nullable(),
  hostCommitment: z.boolean().default(false),
  circleId: z.string().uuid().optional().nullable(),
  visibility: z.enum(["public","circle"]).default("public"),
}).superRefine((d,ctx)=>{
  if((d.publish || d.meetingPoint.length > 0) && d.meetingPoint.length < 3)ctx.addIssue({code:"custom",path:["meetingPoint"],message:meetingPointRequired});
  if(d.visibility==="circle"&&!d.circleId)ctx.addIssue({code:"custom",path:["circleId"],message:"Kies een kring voor een besloten plan."});
  if(d.firstTimerFriendly){
    if(d.capacity>5)ctx.addIssue({code:"custom",path:["capacity"],message:"Een warm welkom is voor maximaal 5 personen."});
    if(!d.hostCommitment)ctx.addIssue({code:"custom",path:["hostCommitment"],message:"Bevestig dat je nieuwe deelnemers persoonlijk verwelkomt."});
    if((d.welcomeText?.length??0)<10)ctx.addIssue({code:"custom",path:["welcomeText"],message:"Vertel in minimaal 10 tekens hoe je iedereen welkom heet."});
  }
});
export type PlanInput = z.input<typeof planInputSchema>;

function normalizePlanInput(raw: unknown, now = new Date()) {
  if(raw&&typeof raw==="object"&&"circleId" in raw&&raw.circleId&&!("visibility" in raw))throw badRequest("Kies expliciet of dit kringplan openbaar of besloten is.",{visibility:"Kies de zichtbaarheid."});
  const d = planInputSchema.parse(raw);
  let startsAt: string, endsAt: string;
  try {
    startsAt = zonedToUtcIso(d.date, d.startTime, d.timezone);
    endsAt = zonedToUtcIso(d.endDate || d.date, d.endTime, d.timezone);
  } catch {
    throw badRequest("Controleer de datum en tijden.", { date: "Ongeldige datum of tijd." });
  }
  if (new Date(startsAt) <= now) throw badRequest("Kies een begintijd in de toekomst.", { startTime: "Deze tijd is al voorbij." });
  if (new Date(endsAt) <= new Date(startsAt)) throw badRequest("De eindtijd moet na de begintijd liggen.", { endTime: "Moet na de begintijd liggen." });
  if (new Date(endsAt).getTime() - new Date(startsAt).getTime() > 24 * 3600_000) {
    throw badRequest("Een plan duurt maximaal 24 uur.", { endTime: "Maximaal 24 uur na de start." });
  }
  if (new Date(startsAt).getTime() - now.getTime() > 183 * 86400_000) {
    throw badRequest("Plan maximaal een half jaar vooruit.", { date: "Kies een datum binnen een half jaar." });
  }
  let costCents: number | null = null;
  if (d.costType === "amount") {
    const amount = String(d.costAmount ?? "").trim().replace(",", ".");
    const n = Number(amount);
    if (!amount || !Number.isFinite(n) || n < 0 || n > 1000) throw badRequest("Vul een bedrag tussen € 0 en € 1000 in.", { costAmount: "Ongeldig bedrag." });
    costCents = Math.round(n * 100);
  }
  return { ...d, startsAt, endsAt, costCents };
}

// ---------- DTO's ----------
export type EffectiveStatus = "draft" | "published" | "cancelled" | "completed";

export type PlanCard = PlanMetadata & {
  id: string;
  title: string;
  description: string;
  category: string;
  tags: string[];
  startsAt: string;
  endsAt: string;
  timezone: string;
  placeId: string;
  placeName: string;
  areaLabel: string | null;
  capacity: number;
  participantCount: number;
  spotsLeft: number;
  costType: "free" | "own" | "amount";
  costAmountCents: number | null;
  energyLevel: "calm" | "medium" | "active";
  status: EffectiveStatus;
  hidden: boolean;
  isDemo: boolean;
  viewerIsMember: boolean;
  viewerIsOrganizer: boolean;
  distanceKm: number | null;
  reasons: string[];
};

export type PlanDetail = PlanCard & {
  organizer: { id: string; displayName: string; hasAvatar: boolean } | null;
  cancelReason: string | null;
  materialChange: { at: string; fields: string[] } | null;
  viewer: {
    loggedIn: boolean;
    participation: "active" | "left" | "removed" | null;
    canJoin: boolean;
    joinBlockedReason: string | null;
    blockedMemberIds: string[];
    feedbackDue: boolean;
  };
  participants: { id: string; displayName: string; hasAvatar: boolean; role: "organizer" | "participant"; firstTime?: boolean; confirmedAt?: string | null }[] | null;
  meeting: { meetingPoint: string; practicalInfo: string | null } | null;
};

function effectiveStatus(row: { status: string; ends_at: Date }, now = new Date()): EffectiveStatus {
  if (row.status === "published" && row.ends_at <= now) return "completed";
  return row.status as EffectiveStatus;
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function toCard(r: any, viewerId: string | null): PlanCard {
  const count = Number(r.participant_count ?? 0);
  return {
    id: r.id, title: r.title, description: r.description, category: r.category, tags: r.tags,
    startsAt: r.starts_at.toISOString(), endsAt: r.ends_at.toISOString(), timezone: r.timezone,
    placeId: r.place_id, placeName: placeById(r.place_id)?.name ?? r.place_id, areaLabel: r.area_label,
    capacity: r.capacity, participantCount: count, spotsLeft: Math.max(0, r.capacity - count - Number(r.reserved_places??0)),
    costType: r.cost_type, costAmountCents: r.cost_amount_cents, energyLevel: r.energy_level,
    status: effectiveStatus(r), hidden: Boolean(r.hidden_at), isDemo: r.is_demo,
    viewerIsMember: Boolean(r.viewer_is_member), viewerIsOrganizer: viewerId != null && r.organizer_id === viewerId,
    distanceKm: null, reasons: [],
    firstTimerFriendly:Boolean(r.first_timer_friendly),welcomeText:r.welcome_text??null,hostCommitment:Boolean(r.host_commitment),circleId:r.circle_id??null,visibility:r.visibility??"public",
  };
}

const PLAN_COLUMNS = `p.id, p.organizer_id, p.title, p.description, p.category, p.tags, p.starts_at, p.ends_at, p.timezone,
  p.place_id, p.area_label, p.capacity, p.cost_type, p.cost_amount_cents, p.energy_level, p.status, p.is_demo,
  p.hidden_at, p.cancelled_at, p.cancel_reason, p.material_change_at, p.material_change_fields,
  p.first_timer_friendly,p.welcome_text,p.host_commitment,p.circle_id,p.visibility,plan_reserved_places(p.id) AS reserved_places,
  (SELECT count(*) FROM participations x WHERE x.plan_id = p.id AND x.status = 'active') AS participant_count`;

async function lockPlan(db: Db, planId: string) {
  if (!z.string().uuid().safeParse(planId).success) throw notFound();
  const { rows } = await db.query("SELECT * FROM lock_plan_for_viewer($1)", [planId]);
  if (!rows[0]) throw notFound();
  return rows[0];
}

async function activeMemberIds(db: Db, planId: string): Promise<string[]> {
  const { rows } = await db.query("SELECT user_id FROM participations WHERE plan_id = $1 AND status = 'active'", [planId]);
  return rows.map((r) => r.user_id);
}

async function hasBlockWithAnyMember(db: Db, planId: string, userId: string): Promise<boolean> {
  const { rows } = await db.query(
    `SELECT 1 FROM participations pa JOIN blocks b
         ON (b.blocker_id = $2 AND b.blocked_id = pa.user_id) OR (b.blocked_id = $2 AND b.blocker_id = pa.user_id)
      WHERE pa.plan_id = $1 AND pa.status = 'active' LIMIT 1`,
    [planId, userId],
  );
  return rows.length > 0;
}

async function assertCircleScope(db:Db,userId:string,d:{circleId?:string|null;visibility:string},planId?:string){
  if(!d.circleId)return;
  const c=(await db.query("SELECT id,archived FROM lock_circle_for_member($1)",[d.circleId])).rows[0];
  if(!c||c.archived)throw forbidden("Deze kring is niet beschikbaar om een plan te maken.");
  if(planId&&d.visibility==="circle"){
    const outside=await db.query("SELECT 1 FROM participations WHERE plan_id=$1 AND status='active' AND NOT is_circle_member($2,user_id) LIMIT 1",[planId,d.circleId]);
    if(outside.rowCount)throw conflict("members_outside_circle","Er doen mensen buiten deze kring mee. Dit plan kan niet besloten worden.");
  }
}

// ---------- Aanmaken / wijzigen ----------
export async function createPlan(user: SessionUser, raw: unknown): Promise<{ id: string; status: string }> {
  assertCanParticipate(user);
  await rateLimit(`plan-create:${user.id}`, 10, 3600_000);
  const d = normalizePlanInput(raw);
  return tx(user.id, async (db) => {
    await assertCircleScope(db,user.id,d);
    const status = d.publish ? "published" : "draft";
    const { rows } = await db.query(
      `INSERT INTO plans (organizer_id, title, description, category, tags, starts_at, ends_at, timezone, place_id, area_label,
                          capacity, cost_type, cost_amount_cents, energy_level, status, published_at,first_timer_friendly,welcome_text,host_commitment,circle_id,visibility)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15, CASE WHEN $15 = 'published' THEN now() END,$16,$17,$18,$19,$20)
       RETURNING id`,
      [user.id, d.title, d.description, d.category, d.tags, d.startsAt, d.endsAt, d.timezone, d.placeId, d.areaLabel || null,
        d.capacity, d.costType, d.costCents, d.energyLevel, status,d.firstTimerFriendly,d.welcomeText||null,d.hostCommitment,d.circleId??null,d.visibility],
    );
    const id = rows[0].id as string;
    await db.query("INSERT INTO plan_meeting_details (plan_id, meeting_point, practical_info) VALUES ($1, $2, $3)", [
      id, d.meetingPoint, d.practicalInfo || null,
    ]);
    if (status === "published") {
      await db.query(
        "INSERT INTO participations (plan_id, user_id, status, role) VALUES ($1, $2, 'active', 'organizer')",
        [id, user.id],
      );
    }
    return { id, status };
  });
}

export async function updatePlan(user: SessionUser, planId: string, raw: unknown) {
  assertCanParticipate(user);
  const d = normalizePlanInput(raw);
  return tx(user.id, async (db) => {
    // Keep circle/source locks ahead of the plan lock, also when moving between circles.
    if (!z.string().uuid().safeParse(planId).success) throw notFound();
    const oldCircle=(await db.query("SELECT circle_id FROM plans WHERE id=$1 AND organizer_id=$2",[planId,user.id])).rows[0]?.circle_id;
    for (const id of [...new Set([oldCircle,d.circleId].filter((v):v is string=>Boolean(v)))].sort()) {
      if(!(await db.query("SELECT id FROM lock_circle_for_member($1)",[id])).rowCount)throw forbidden("Deze kring is niet beschikbaar.");
    }
    const plan = await lockPlan(db, planId);
    if (plan.organizer_id !== user.id) throw forbidden("Alleen de organisator kan dit plan wijzigen.");
    await assertCircleScope(db,user.id,d,planId);
    if (plan.hidden_at) throw forbidden("Dit plan is verborgen door het Frendie-team en kan niet worden gewijzigd.");
    if (plan.status === "cancelled") throw conflict("plan_cancelled", "Dit plan is geannuleerd en kan niet meer worden gewijzigd.");
    if (plan.status === "completed" || plan.starts_at <= new Date()) {
      throw conflict("plan_started", "Dit plan is al begonnen of voorbij en kan niet meer worden gewijzigd.");
    }
    // A caller cannot turn a published plan into an incomplete draft by sending publish:false.
    if (plan.status === "published" && d.meetingPoint.length < 3) {
      throw badRequest(meetingPointRequired, { meetingPoint: meetingPointRequired });
    }
    const count = (await activeMemberIds(db, planId)).length;
    await processWaitlistTx(db,planId);
    const reserved=(await db.query("SELECT plan_reserved_places($1) AS n",[planId])).rows[0].n;
    if (d.capacity < count+reserved) {
      throw badRequest(`Er zijn ${count} deelnemers en ${reserved} gereserveerde plekken. De groepsgrootte kan niet lager dan ${count+reserved}.`, { capacity: `Minimaal ${count+reserved}.` });
    }
    const { rows: md } = await db.query("SELECT meeting_point FROM plan_meeting_details WHERE plan_id = $1", [planId]);
    const changed: string[] = [];
    if (plan.starts_at.toISOString() !== d.startsAt || plan.ends_at.toISOString() !== d.endsAt) changed.push("tijd");
    if (plan.place_id !== d.placeId) changed.push("plaats");
    if ((md[0]?.meeting_point ?? "") !== d.meetingPoint) changed.push("ontmoetingsplek");

    const publishNow = plan.status === "draft" && d.publish;
    const material = plan.status === "published" && changed.length > 0;
    await db.query(
      `UPDATE plans SET title=$2, description=$3, category=$4, tags=$5, starts_at=$6, ends_at=$7, timezone=$8, place_id=$9,
         area_label=$10, capacity=$11, cost_type=$12, cost_amount_cents=$13, energy_level=$14,
         status = CASE WHEN $15 THEN 'published' ELSE status END,
         published_at = CASE WHEN $15 THEN now() ELSE published_at END,
         material_change_at = CASE WHEN $16 THEN now() ELSE material_change_at END,
         material_change_fields = CASE WHEN $16 THEN $17::text[] ELSE material_change_fields END,
         first_timer_friendly=$18,welcome_text=$19,host_commitment=$20,circle_id=$21,visibility=$22,
         updated_at = now()
       WHERE id = $1`,
      [planId, d.title, d.description, d.category, d.tags, d.startsAt, d.endsAt, d.timezone, d.placeId, d.areaLabel || null,
        d.capacity, d.costType, d.costCents, d.energyLevel, publishNow, material, changed,d.firstTimerFriendly,d.welcomeText||null,d.hostCommitment,d.circleId??null,d.visibility],
    );
    await db.query(
      `INSERT INTO plan_meeting_details (plan_id, meeting_point, practical_info) VALUES ($1, $2, $3)
       ON CONFLICT (plan_id) DO UPDATE SET meeting_point = $2, practical_info = $3, updated_at = now()`,
      [planId, d.meetingPoint, d.practicalInfo || null],
    );
    if (publishNow) {
      await db.query(
        `INSERT INTO participations (plan_id, user_id, status, role) VALUES ($1, $2, 'active', 'organizer')
         ON CONFLICT (plan_id, user_id) DO UPDATE SET status = 'active'`,
        [planId, user.id],
      );
    }
    if (material) {
      for (const uid of await activeMemberIds(db, planId)) {
        if (uid !== user.id) await notify(db, uid, "plan_changed", planId, { title: d.title, fields: changed });
      }
    }
    await processWaitlistTx(db,planId);
    publishPlan(planId, { type: "plan_updated" });
    return { id: planId, changed: material ? changed : [], published: publishNow || plan.status === "published" };
  });
}

export async function cancelPlan(user: SessionUser, planId: string, reason?: string) {
  const r = z.string().trim().max(300).optional().parse(reason || undefined);
  return tx(user.id, async (db) => {
    const plan = await lockPlan(db, planId);
    if (plan.organizer_id !== user.id) throw forbidden("Alleen de organisator kan dit plan annuleren.");
    if (plan.status === "cancelled") return { already: true };
    if (plan.ends_at <= new Date()) throw conflict("plan_ended", "Dit plan is al voorbij.");
    await cancelPlanTx(db, plan, r ?? null);
    return { already: false };
  });
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export async function cancelPlanTx(db: Db, plan: any, reason: string | null) {
  await db.query(
    "UPDATE plans SET status = 'cancelled', cancelled_at = now(), cancel_reason = $2, updated_at = now() WHERE id = $1",
    [plan.id, reason],
  );
  for (const uid of await activeMemberIds(db, plan.id)) {
    if (uid !== plan.organizer_id) await notify(db, uid, "plan_cancelled", plan.id, { title: plan.title, reason });
  }
  await processWaitlistTx(db,plan.id);
  publishPlan(plan.id, { type: "plan_updated" });
}

// ---------- Deelname ----------
export async function joinPlan(user: SessionUser, planId: string) {
  assertCanParticipate(user);
  await rateLimit(`join:${user.id}`, 30, 600_000);
  return tx(user.id, async (db) => {
    // FOR UPDATE op de planrij serialiseert gelijktijdige aanmeldingen voor hetzelfde plan.
    const plan = await lockPlan(db, planId);
    if (plan.is_demo && !config.demoMode()) throw notFound();
    if(plan.visibility==="circle"&&!(await db.query("SELECT is_circle_member($1,$2) AS ok",[plan.circle_id,user.id])).rows[0].ok)throw notFound();
    const { rows: existing } = await db.query(
      "SELECT status FROM participations WHERE plan_id = $1 AND user_id = $2", [planId, user.id]);
    if (existing[0]?.status === "active") return { joined: true, already: true };
    if (existing[0]?.status === "removed") throw forbidden("Je kunt niet meer aan dit plan deelnemen.");
    if (plan.status === "cancelled") throw conflict("plan_cancelled", "Dit plan is geannuleerd. Bekijk andere plannen of maak zelf een plan.");
    if (plan.status !== "published" || plan.hidden_at) throw notFound();
    if (plan.starts_at <= new Date()) throw conflict("plan_started", "Aanmelden is gesloten: dit plan is al begonnen of voorbij.");
    if (await hasBlockWithAnyMember(db, planId, user.id)) throw forbidden("Je kunt niet aan dit plan deelnemen.");
    await processWaitlistTx(db,planId);
    const ownOffer=(await db.query("SELECT 1 FROM plan_waitlist WHERE plan_id=$1 AND user_id=$2 AND status='offered' AND offer_expires_at>now()",[planId,user.id])).rowCount;
    if(ownOffer)throw conflict("offer_accept_required","Er staat een plek voor je klaar. Bevestig het aanbod via je wachtlijst.");
    const count = (await activeMemberIds(db, planId)).length;
    const reserved=(await db.query("SELECT plan_reserved_places($1) AS n",[planId])).rows[0].n;
    if (count+reserved >= plan.capacity) throw conflict("plan_full", "Dit plan is vol of de laatste plek is gereserveerd. Je kunt op de wachtlijst.");
    await db.query(
      `INSERT INTO participations (plan_id, user_id, status, role) VALUES ($1, $2, 'active', 'participant')
       ON CONFLICT (plan_id, user_id) DO UPDATE SET status = 'active', joined_at = now(), left_at = NULL
       WHERE participations.status = 'left'`,
      [planId, user.id],
    );
    if (plan.organizer_id && plan.organizer_id !== user.id) {
      await notify(db, plan.organizer_id, "participant_joined", planId, { title: plan.title, name: user.displayName });
    }
    publishPlan(planId, { type: "membership", userId: user.id });
    return { joined: true, already: false };
  });
}

export async function leavePlan(user: SessionUser, planId: string) {
  return tx(user.id, async (db) => {
    const plan = await lockPlan(db, planId);
    const { rows } = await db.query(
      "SELECT status, role FROM participations WHERE plan_id = $1 AND user_id = $2", [planId, user.id]);
    if (!rows[0] || rows[0].status !== "active") return { left: true, already: true };
    if (rows[0].role === "organizer") {
      throw badRequest("Als organisator kun je je niet uitschrijven. Annuleer het plan als je niet meer meegaat.");
    }
    await db.query("UPDATE participations SET status = 'left', left_at = now() WHERE plan_id = $1 AND user_id = $2", [planId, user.id]);
    if (plan.organizer_id && plan.status === "published" && plan.starts_at > new Date()) {
      await notify(db, plan.organizer_id, "participant_left", planId, { title: plan.title, name: user.displayName });
    }
    await processWaitlistTx(db,planId);
    publishPlan(planId, { type: "membership", userId: user.id });
    return { left: true, already: false };
  });
}

/**
 * Organisator verwijdert een deelnemer.
 * Gevolg: deelname 'removed', directe intrekking van chattoegang en ontmoetingsplek, geen herinschrijving mogelijk.
 * De verwijderde persoon krijgt een neutrale melding (zonder reden). De reden is alleen zichtbaar voor moderatie.
 */
export async function removeParticipant(user: SessionUser, planId: string, targetUserId: string, reason?: string) {
  const r = z.string().trim().max(300).optional().parse(reason || undefined);
  if (!z.string().uuid().safeParse(targetUserId).success) throw notFound();
  return tx(user.id, async (db) => {
    const plan = await lockPlan(db, planId);
    if (plan.organizer_id !== user.id) throw forbidden("Alleen de organisator kan deelnemers verwijderen.");
    if (plan.ends_at <= new Date()) throw conflict("plan_ended", "Dit plan is al voorbij.");
    const { rows } = await db.query(
      "SELECT status, role FROM participations WHERE plan_id = $1 AND user_id = $2", [planId, targetUserId]);
    if (!rows[0] || rows[0].status !== "active") throw notFound("Deze persoon doet niet (meer) mee.");
    if (rows[0].role === "organizer") throw badRequest("Je kunt jezelf niet verwijderen. Annuleer het plan als je niet meer meegaat.");
    await db.query(
      `UPDATE participations SET status = 'removed', left_at = now(), removed_by = $3, removed_reason = $4
        WHERE plan_id = $1 AND user_id = $2`,
      [planId, targetUserId, user.id, r ?? null],
    );
    await notify(db, targetUserId, "removed_from_plan", planId, { title: plan.title });
    await processWaitlistTx(db,planId);
    publishPlan(planId, { type: "membership", userId: targetUserId });
    return { removed: true };
  });
}

// ---------- Lezen ----------
export async function getPlanForViewer(viewer: SessionUser | null, planId: string): Promise<PlanDetail> {
  if (!z.string().uuid().safeParse(planId).success) throw notFound();
  const vid = viewer?.id ?? null;
  return tx(vid, async (db) => {
    const { rows } = await db.query(
      `SELECT ${PLAN_COLUMNS},
              pr.display_name AS org_name, coalesce(pr.has_avatar, false) AS org_avatar,
              vp.status AS viewer_status,
              (vp.status = 'active') AS viewer_is_member,
              EXISTS (SELECT 1 FROM blocks b WHERE (b.blocker_id = $2 AND b.blocked_id = p.organizer_id)
                                               OR (b.blocked_id = $2 AND b.blocker_id = p.organizer_id)) AS org_block
         FROM plans p
         LEFT JOIN profiles pr ON pr.user_id = p.organizer_id
         LEFT JOIN participations vp ON vp.plan_id = p.id AND vp.user_id = $2
        WHERE p.id = $1`,
      [planId, vid],
    );
    const r = rows[0];
    if (!r) throw notFound();
    if(r.visibility==="circle"&&!(await db.query("SELECT is_circle_member($1,$2) AS ok",[r.circle_id,vid])).rows[0].ok)throw notFound();
    const isMember = r.viewer_status === "active";
    const isOrganizer = vid != null && r.organizer_id === vid;
    if (r.is_demo && !config.demoMode()) throw notFound();
    if (r.status === "draft" && !isOrganizer) throw notFound();
    if (r.hidden_at && !isMember && !isOrganizer) throw notFound();
    if (r.org_block && !isMember) throw notFound();

    const card = toCard(r, vid);
    const now = new Date();
    let participants: PlanDetail["participants"] = null;
    let meeting: PlanDetail["meeting"] = null;
    let blockedMemberIds: string[] = [];
    let feedbackDue = false;
    if (isMember) {
      const pr = await db.query(
        `SELECT pa.user_id, pa.role, pf.display_name, pf.has_avatar,pd.first_time,pd.confirmed_at FROM participations pa
           JOIN profiles pf ON pf.user_id = pa.user_id
           LEFT JOIN participation_details pd ON pd.plan_id=pa.plan_id AND pd.user_id=pa.user_id
          WHERE pa.plan_id = $1 AND pa.status = 'active' ORDER BY (pa.role = 'organizer') DESC, pa.joined_at`,
        [planId],
      );
      participants = pr.rows.map((x) => ({ id: x.user_id, displayName: x.display_name, hasAvatar: x.has_avatar, role: x.role,...(isOrganizer||x.user_id===vid?{firstTime:Boolean(x.first_time),confirmedAt:x.confirmed_at?.toISOString()??null}:{}) }));
      // RLS: deze query levert alleen een rij op voor actieve deelnemers.
      const m = await db.query("SELECT meeting_point, practical_info FROM plan_meeting_details WHERE plan_id = $1", [planId]);
      if (m.rows[0]) meeting = { meetingPoint: m.rows[0].meeting_point, practicalInfo: m.rows[0].practical_info };
      const b = await db.query(
        `SELECT b.blocked_id FROM blocks b JOIN participations pa ON pa.user_id = b.blocked_id AND pa.plan_id = $1 AND pa.status = 'active'
          WHERE b.blocker_id = $2`, [planId, vid]);
      blockedMemberIds = b.rows.map((x) => x.blocked_id);
      if (card.status === "completed") {
        const f = await db.query("SELECT 1 FROM feedback WHERE plan_id = $1 AND user_id = $2", [planId, vid]);
        feedbackDue = f.rowCount === 0;
      }
    } else if (isOrganizer && r.status === "draft") {
      const m = await db.query("SELECT meeting_point, practical_info FROM plan_meeting_details WHERE plan_id = $1", [planId]);
      if (m.rows[0]) meeting = { meetingPoint: m.rows[0].meeting_point, practicalInfo: m.rows[0].practical_info };
    }

    let canJoin = false;
    let reason: string | null = null;
    if (!viewer) reason = "Log in of maak een account om mee te doen.";
    else if (isMember) reason = null;
    else if (r.viewer_status === "removed") reason = "Je kunt niet meer aan dit plan deelnemen.";
    else if (card.status === "cancelled") reason = "Dit plan is geannuleerd.";
    else if (card.status !== "published" || card.hidden) reason = "Dit plan is niet open voor deelname.";
    else if (r.starts_at <= now) reason = "Aanmelden is gesloten: dit plan is al begonnen.";
    else if (card.spotsLeft <= 0) reason = "Dit plan is vol.";
    else if (!viewer.emailVerified) reason = "Bevestig eerst je e-mailadres om mee te doen.";
    else if (!viewer.onboarded) reason = "Maak eerst je profiel af voordat je meedoet.";
    else if (viewer.restricted) reason = "Je account is tijdelijk beperkt.";
    else if (await hasBlockWithAnyMember(db, planId, viewer.id)) reason = "Je kunt niet aan dit plan deelnemen.";
    else canJoin = true;

    return {
      ...card,
      viewerIsMember: isMember,
      organizer: viewer && r.organizer_id ? { id: r.organizer_id, displayName: r.org_name, hasAvatar: r.org_avatar } : null,
      cancelReason: isMember ? r.cancel_reason : null,
      materialChange: r.material_change_at ? { at: r.material_change_at.toISOString(), fields: r.material_change_fields } : null,
      viewer: {
        loggedIn: Boolean(viewer), participation: r.viewer_status ?? null, canJoin, joinBlockedReason: reason,
        blockedMemberIds, feedbackDue,
      },
      participants, meeting,
    };
  });
}

export type DiscoverFilters = {
  placeId?: string | null;
  radiusKm?: number | null; // null = geen afstandsfilter
  when?: "all" | "today" | "tomorrow" | "weekend" | "week" | "date";
  date?: string | null;
  category?: string | null;
  onlyAvailable?: boolean;
  sort?: "recommended" | "date";
  firstTimerFriendly?: boolean;
  page?: number;
  limit?: number;
};

/** Berekent [van, tot) voor een datumfilter in de tijdzone Europe/Amsterdam. */
export function dateWindow(f: DiscoverFilters, now = new Date(), tz = DEFAULT_TIMEZONE): { from: Date; to: Date | null } {
  const today = dayKey(now, tz);
  const startOf = (key: string) => new Date(zonedToUtcIso(key, "00:00", tz));
  const addDays = (key: string, n: number) => {
    const d = new Date(key + "T12:00:00Z");
    d.setUTCDate(d.getUTCDate() + n);
    return d.toISOString().slice(0, 10);
  };
  switch (f.when) {
    case "today": return { from: now, to: startOf(addDays(today, 1)) };
    case "tomorrow": return { from: startOf(addDays(today, 1)), to: startOf(addDays(today, 2)) };
    case "week": return { from: now, to: new Date(now.getTime() + 7 * 86400_000) };
    case "weekend": {
      const dow = new Date(today + "T12:00:00Z").getUTCDay(); // 0 = zondag
      const satOffset = dow === 6 ? 0 : dow === 0 ? -1 : 6 - dow;
      const sat = addDays(today, satOffset);
      const from = startOf(sat);
      return { from: from < now ? now : from, to: startOf(addDays(sat, 2)) };
    }
    case "date": {
      if (!f.date || !/^\d{4}-\d{2}-\d{2}$/.test(f.date)) return { from: now, to: null };
      try {
        const from = startOf(f.date);
        return { from: from < now ? now : from, to: startOf(addDays(f.date, 1)) };
      } catch {
        // Een handmatig aangepaste of verouderde URL mag Ontdekken niet laten crashen.
        return { from: now, to: null };
      }
    }
    default: return { from: now, to: null };
  }
}

const SLOT_LABELS = Object.fromEntries(AVAILABILITY.map((a) => [a.id, a.label])) as Record<TimeSlot, string>;

export async function discoverPlans(viewer: SessionUser|null, filters: DiscoverFilters) {
  const viewerId=viewer?.id??null;
  return tx(viewerId, async (db) => {
    const { rows: me } = await db.query(
      `SELECT p.place_id, p.interests, p.music_genres, pr.group_size, pr.availability, pr.categories, pr.max_distance_km,pr.preferred_energy,pr.max_budget_cents
         FROM profiles p LEFT JOIN preferences pr ON pr.user_id = p.user_id WHERE p.user_id = $1`,
      [viewerId],
    );
    const prefs = me[0] ?? {};
    const originId = filters.placeId && isValidPlace(filters.placeId) ? filters.placeId : prefs.place_id;
    const origin = placeById(originId);
    const radius = filters.radiusKm === undefined ? (prefs.max_distance_km ?? 25) : filters.radiusKm;
    const win = dateWindow(filters);
    const category = filters.category && CATEGORY_IDS.includes(filters.category) ? filters.category : null;
    const avrow=viewerId?(await db.query("SELECT * FROM availability_profiles WHERE user_id=$1",[viewerId])).rows[0]:null;
    const schedule:AvailabilityDto={timezone:avrow?.timezone??DEFAULT_TIMEZONE,weekly:avrow?.weekly??[],dateSlots:avrow?.date_slots??[],updatedAt:null};

    const { rows } = await db.query(
      `SELECT ${PLAN_COLUMNS}, (vp.status = 'active') AS viewer_is_member
         FROM plans p
         LEFT JOIN participations vp ON vp.plan_id = p.id AND vp.user_id = $1
        WHERE p.status = 'published' AND p.hidden_at IS NULL
          AND (p.visibility='public' OR is_circle_member(p.circle_id,$1))
          AND p.starts_at > $2 AND ($3::timestamptz IS NULL OR p.starts_at < $3)
          AND ($4::text IS NULL OR p.category = $4)
          AND (NOT $6::boolean OR p.first_timer_friendly)
          AND (NOT p.is_demo OR $5)
          AND coalesce(vp.status, '') <> 'removed'
          AND NOT EXISTS (
            SELECT 1 FROM participations pa JOIN blocks b
                ON (b.blocker_id = $1 AND b.blocked_id = pa.user_id) OR (b.blocked_id = $1 AND b.blocker_id = pa.user_id)
             WHERE pa.plan_id = p.id AND pa.status = 'active')
        ORDER BY p.starts_at,p.id`,
      [viewerId, win.from, win.to, category, config.demoMode(),Boolean(filters.firstTimerFriendly)],
    );

    const viewerRank = {
      interests: prefs.interests ?? [], musicGenres: prefs.music_genres ?? [], categories: prefs.categories ?? [],
      availability: prefs.availability ?? [], groupSize: prefs.group_size ?? null, placeName: origin?.name,
    };
    const labels = { interest: (id: string) => interestLabel(id), category: categoryLabel, slot: (s: TimeSlot) => SLOT_LABELS[s] };

    const cards = rows
      .map((r) => {
        const c = toCard(r, viewerId);
        const place = placeById(c.placeId);
        c.distanceKm = origin && place ? Math.round(distanceKm(origin, place) * 10) / 10 : null;
        return c;
      })
      .filter((c) => radius == null || c.distanceKm == null || c.distanceKm <= radius)
      .filter((c) => !filters.onlyAvailable || c.spotsLeft > 0 || c.viewerIsMember)
      .filter((c)=>prefs.max_budget_cents==null||c.costType==="free"||(c.costType==="amount"&&c.costAmountCents!=null&&c.costAmountCents<=prefs.max_budget_cents))
      .map((c) => {
        const s = scorePlan(c, viewerRank, c.distanceKm, labels);
        const extra:string[]=[];
        if(availabilityMatch(schedule,c.startsAt,c.endsAt)){s.score+=5;extra.push("Past binnen je opgegeven beschikbaarheid");}
        if(prefs.preferred_energy&&prefs.preferred_energy!=="any"&&c.energyLevel===prefs.preferred_energy){s.score+=2;extra.push("Past bij jouw gewenste tempo");}
        c.reasons = [...extra,...s.reasons].slice(0,3);
        return { c, score: s.score };
      });

    if (filters.sort === "date") cards.sort((a, b) => a.c.startsAt.localeCompare(b.c.startsAt));
    else cards.sort((a, b) => b.score - a.score || a.c.startsAt.localeCompare(b.c.startsAt));

    const limit=Number.isFinite(filters.limit)?Math.min(Math.max(Math.trunc(filters.limit!),1),100):60;
    const page=Number.isSafeInteger(filters.page)&&filters.page!>0?filters.page!:1,offset=(page-1)*limit;
    return {
      plans: cards.slice(offset,offset+limit).map((x) => x.c),total:cards.length,page,hasMore:offset+limit<cards.length,
      origin: origin ? { id: origin.id, name: origin.name } : null,
      radiusKm: radius,
    };
  });
}

export async function myPlans(user: SessionUser) {
  return tx(user.id, async (db) => {
    const { rows } = await db.query(
      `SELECT ${PLAN_COLUMNS}, true AS viewer_is_member,
              (p.status = 'published' AND p.ends_at <= now()
                 AND NOT EXISTS (SELECT 1 FROM feedback f WHERE f.plan_id = p.id AND f.user_id = $1)) AS feedback_due
         FROM plans p JOIN participations pa ON pa.plan_id = p.id AND pa.user_id = $1 AND pa.status = 'active'
        WHERE p.visibility='public' OR is_circle_member(p.circle_id,$1)
       UNION ALL
       SELECT ${PLAN_COLUMNS}, false AS viewer_is_member, false AS feedback_due
         FROM plans p WHERE p.organizer_id = $1 AND p.status = 'draft' AND (p.visibility='public' OR is_circle_member(p.circle_id,$1))
       ORDER BY starts_at`,
      [user.id],
    );
    const now = new Date();
    const cards = rows.map((r) => ({ ...toCard(r, user.id), feedbackDue: Boolean(r.feedback_due) }));
    return {
      upcoming: cards.filter((c) => c.status === "published" && new Date(c.endsAt) > now),
      drafts: cards.filter((c) => c.status === "draft"),
      past: cards.filter((c) => c.status === "completed" || c.status === "cancelled").reverse(),
    };
  });
}

export async function assertPlanVisible(viewer: SessionUser, planId: string) {
  // Hergebruik de detaillogica voor zichtbaarheidsregels.
  await getPlanForViewer(viewer, planId);
}

export { AppError };
