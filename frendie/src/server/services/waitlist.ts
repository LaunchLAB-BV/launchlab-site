import { z } from "zod";
import {rateLimit} from "../ratelimit";
import type { WaitlistDto } from "@/lib/nextlevel-types";
import { tx, type Db } from "../db";
import { conflict, forbidden, notFound } from "../errors";
import { publishPlan } from "../realtime";
import type { SessionUser } from "./auth";
import { assertCanParticipate } from "./guards";
import { notify } from "./notifications";

export async function processWaitlistTx(db: Db, planId: string) {
  const { rows } = await db.query("SELECT * FROM process_plan_waitlist($1)", [planId]);
  if (!rows.length) return;
  const p = await db.query("SELECT title FROM plans WHERE id=$1", [planId]);
  for (const r of rows) await notify(db, r.user_id, r.event === "offered" ? "waitlist_offer" : "waitlist_expired", planId, { title: p.rows[0]?.title ?? "Je plan" });
  publishPlan(planId, { type: "plan_updated" });
}

/** Also called by the periodic job; persisted offers survive server restarts. */
export async function processWaitlists() {
  const ids = await tx(null, async (db) => (await db.query("SELECT pending_waitlist_plan_ids() AS id")).rows.map((r) => r.id as string));
  for (const id of ids) await tx(null, (db) => processWaitlistTx(db, id));
  return { processed: ids.length };
}

export async function readWaitlistTx(db: Db, planId: string, userId: string): Promise<WaitlistDto> {
  const r = (await db.query("SELECT status,offer_expires_at,my_waitlist_position($1) AS position FROM plan_waitlist WHERE plan_id=$1 AND user_id=$2", [planId,userId])).rows[0];
  return r ? { status:r.status, position:r.position, offerExpiresAt:r.offer_expires_at?.toISOString() ?? null } : { status:"none",position:null,offerExpiresAt:null };
}

async function lockVisiblePlan(db: Db, id: string) {
  if (!z.string().uuid().safeParse(id).success) throw notFound();
  const p = (await db.query("SELECT * FROM lock_plan_for_viewer($1)",[id])).rows[0];
  if (!p) throw notFound();
  return p;
}

export async function joinWaitlist(user: SessionUser, planId: string): Promise<WaitlistDto> {
  await rateLimit(`waitlist:${user.id}`,30,600_000);
  assertCanParticipate(user);
  return tx(user.id, async db => {
    await lockVisiblePlan(db,planId);
    await processWaitlistTx(db,planId);
    const allowed=(await db.query("SELECT waitlist_user_eligible($1,$2) AS ok",[planId,user.id])).rows[0].ok;
    if (!allowed) throw forbidden("Je kunt niet op de wachtlijst van dit plan.");
    const old=await readWaitlistTx(db,planId,user.id);
    if (old.status === "waiting" || old.status === "offered") return old;
    await db.query(`INSERT INTO plan_waitlist(plan_id,user_id,status) VALUES($1,$2,'waiting')
      ON CONFLICT(plan_id,user_id) DO UPDATE SET status='waiting',queued_at=now(),offer_expires_at=NULL,updated_at=now()`,[planId,user.id]);
    await processWaitlistTx(db,planId);
    return readWaitlistTx(db,planId,user.id);
  });
}

export async function leaveWaitlist(user:SessionUser,planId:string):Promise<WaitlistDto> {
  await rateLimit(`waitlist:${user.id}`,30,600_000);
  return tx(user.id,async db=>{
    await lockVisiblePlan(db,planId);
    await db.query("UPDATE plan_waitlist SET status='left',offer_expires_at=NULL,updated_at=now() WHERE plan_id=$1 AND user_id=$2 AND status IN ('waiting','offered')",[planId,user.id]);
    await processWaitlistTx(db,planId);
    return readWaitlistTx(db,planId,user.id);
  });
}

export async function acceptWaitlistOffer(user:SessionUser,planId:string) {
  await rateLimit(`waitlist:${user.id}`,30,600_000);
  assertCanParticipate(user);
  const result=await tx(user.id,async db=>{
    const plan=await lockVisiblePlan(db,planId);
    const member=(await db.query("SELECT status FROM participations WHERE plan_id=$1 AND user_id=$2",[planId,user.id])).rows[0];
    const previous=await readWaitlistTx(db,planId,user.id);
    if (member?.status === "active" && previous.status === "accepted") return {joined:true as const};
    await processWaitlistTx(db,planId);
    const offer=await readWaitlistTx(db,planId,user.id);
    if(offer.status!=="offered") return {error:"Deze plek is niet meer voor je gereserveerd. Je kunt opnieuw op de wachtlijst."};
    const eligible=(await db.query("SELECT waitlist_user_eligible($1,$2) AS ok",[planId,user.id])).rows[0].ok;
    if(!eligible) return {error:"Je kunt niet meer aan dit plan deelnemen."};
    const counts=(await db.query("SELECT (SELECT count(*) FROM participations WHERE plan_id=$1 AND status='active')::int AS active,plan_reserved_places($1,$2) AS reserved",[planId,user.id])).rows[0];
    if(counts.active+counts.reserved>=plan.capacity) return {error:"Er is op dit moment geen plek beschikbaar."};
    await db.query(`INSERT INTO participations(plan_id,user_id,status,role) VALUES($1,$2,'active','participant')
      ON CONFLICT(plan_id,user_id) DO UPDATE SET status='active',joined_at=now(),left_at=NULL WHERE participations.status='left'`,[planId,user.id]);
    await db.query("UPDATE plan_waitlist SET status='accepted',offer_expires_at=NULL,updated_at=now() WHERE plan_id=$1 AND user_id=$2",[planId,user.id]);
    if(plan.organizer_id) await notify(db,plan.organizer_id,"participant_joined",planId,{title:plan.title,name:user.displayName});
    publishPlan(planId,{type:"membership",userId:user.id});
    return {joined:true as const};
  });
  if("error" in result) throw conflict("offer_unavailable",result.error!);
  return result;
}
