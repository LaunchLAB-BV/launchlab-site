import { z } from "zod";
import {rateLimit} from "../ratelimit";
import type { CircleSummary,CircleDetail,CirclePoll,CreatePollInput,VoteInput } from "@/lib/nextlevel-types";
import { tx,type Db } from "../db";
import { badRequest,conflict,forbidden,notFound } from "../errors";
import type { SessionUser } from "./auth";
import { assertCanParticipate } from "./guards";
import { notify } from "./notifications";
import { cancelPlanTx } from "./plans";
import { processWaitlistTx } from "./waitlist";
import { publishPlan } from "../realtime";

const uuid=z.string().uuid();
const circleName=z.string().trim().min(2,"Geef je kring een naam.").max(80);
async function memberCircle(db:Db,userId:string,id:string){
  if(!uuid.safeParse(id).success)throw notFound();
  const c=(await db.query(`SELECT c.*,m.role AS viewer_role,(SELECT count(*)::int FROM circle_members x WHERE x.circle_id=c.id) AS member_count
    FROM circles c JOIN circle_members m ON m.circle_id=c.id AND m.user_id=$2 WHERE c.id=$1`,[id,userId])).rows[0];
  if(!c)throw notFound("Deze kring is niet beschikbaar.");return c;
}
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const summary=(c:any):CircleSummary=>({id:c.id,name:c.name,sourcePlanId:c.source_plan_id,createdAt:c.created_at.toISOString(),archived:c.archived,memberCount:c.member_count,viewerRole:c.viewer_role});

export async function listCircles(user:SessionUser):Promise<CircleSummary[]>{
  return tx(user.id,async db=>(await db.query(`SELECT c.*,m.role AS viewer_role,(SELECT count(*)::int FROM circle_members x WHERE x.circle_id=c.id) AS member_count
    FROM circles c JOIN circle_members m ON m.circle_id=c.id WHERE m.user_id=$1 ORDER BY c.archived,c.created_at DESC`,[user.id])).rows.map(summary));
}
async function pollDto(db:Db,userId:string,pollId:string):Promise<CirclePoll>{
  const p=(await db.query("SELECT * FROM circle_polls WHERE id=$1",[pollId])).rows[0];if(!p)throw notFound();
  const options=(await db.query(`SELECT o.*,(SELECT count(*)::int FROM circle_poll_votes v WHERE v.option_id=o.id) AS votes,
    EXISTS(SELECT 1 FROM circle_poll_votes v WHERE v.option_id=o.id AND v.user_id=$2) AS viewer_voted FROM circle_poll_options o WHERE o.poll_id=$1 ORDER BY o.starts_at,o.id`,[pollId,userId])).rows;
  return {id:p.id,question:p.question,status:p.status,createdAt:p.created_at.toISOString(),options:options.map(o=>({id:o.id,startsAt:o.starts_at.toISOString(),endsAt:o.ends_at.toISOString(),label:o.label,votes:o.votes,viewerVoted:o.viewer_voted}))};
}
export async function getCircle(user:SessionUser,id:string):Promise<CircleDetail>{
  return tx(user.id,async db=>{
    const c=await memberCircle(db,user.id,id);
    const members=(await db.query(`SELECT m.user_id,p.display_name,m.role FROM circle_members m JOIN profiles p ON p.user_id=m.user_id WHERE m.circle_id=$1 ORDER BY (m.role='owner') DESC,m.joined_at`,[id])).rows;
    const pollIds=(await db.query("SELECT id FROM circle_polls WHERE circle_id=$1 ORDER BY created_at DESC LIMIT 20",[id])).rows;
    const polls:CirclePoll[]=[];for(const p of pollIds)polls.push(await pollDto(db,user.id,p.id));
    const plans=(await db.query(`SELECT p.id,p.title,p.starts_at,p.ends_at,p.timezone,p.status,p.visibility,p.capacity,
      (SELECT count(*)::int FROM participations x WHERE x.plan_id=p.id AND x.status='active') AS participant_count
      FROM plans p WHERE p.circle_id=$1 AND p.hidden_at IS NULL AND (p.status<>'draft' OR p.organizer_id=$2) ORDER BY p.starts_at DESC LIMIT 30`,[id,user.id])).rows;
    return {...summary(c),members:members.map(m=>({userId:m.user_id,displayName:m.display_name,role:m.role})),polls,
      plans:plans.map(p=>({id:p.id,title:p.title,startsAt:p.starts_at.toISOString(),endsAt:p.ends_at.toISOString(),timezone:p.timezone,status:p.status,visibility:p.visibility,participantCount:p.participant_count,capacity:p.capacity}))};
  });
}

export async function reconcileCircleTx(db:Db,planId:string){
  const added=(await db.query("SELECT * FROM reconcile_plan_circle($1)",[planId])).rows;
  for(const a of added)await notify(db,a.added_user_id,"circle_created",planId,{circleId:a.circle_id,title:"Jullie willen opnieuw afspreken"});
}
export async function createCircle(user:SessionUser,input:unknown){
  assertCanParticipate(user);
  const d=z.object({sourcePlanId:uuid,name:circleName.optional()}).parse(input);
  const id=await tx(user.id,async db=>{
    const consent=(await db.query("SELECT 1 FROM plan_reconnections WHERE plan_id=$1 AND user_id=$2 AND attended AND wants_again",[d.sourcePlanId,user.id])).rowCount;
    if(!consent)throw forbidden("Bevestig eerst na afloop dat je hebt meegedaan en opnieuw wilt afspreken.");
    await reconcileCircleTx(db,d.sourcePlanId);
    const c=(await db.query("SELECT id FROM circles WHERE source_plan_id=$1 AND is_circle_member(id,$2)",[d.sourcePlanId,user.id])).rows[0];
    if(!c)throw conflict("waiting_for_consent","Een kring ontstaat zodra minstens twee deelnemers zelf aangeven opnieuw te willen afspreken.");
    if(d.name){const existing=await memberCircle(db,user.id,c.id);if(existing.viewer_role!=="owner")throw forbidden("Alleen de kringbeheerder kan de naam wijzigen.");await db.query("UPDATE circles SET name=$2 WHERE id=$1",[c.id,d.name]);}
    return c.id as string;
  });
  return getCircle(user,id);
}
export async function renameCircle(user:SessionUser,id:string,input:unknown){
  assertCanParticipate(user);
  const d=z.object({name:circleName}).parse(input);
  await tx(user.id,async db=>{const c=await memberCircle(db,user.id,id);if(c.viewer_role!=="owner")throw forbidden("Alleen de kringbeheerder kan de naam wijzigen.");await db.query("UPDATE circles SET name=$2 WHERE id=$1",[id,d.name]);});
  return getCircle(user,id);
}
export async function leaveCircle(user:SessionUser,id:string){
  try{await tx(user.id,db=>leaveCircleTx(db,user,id));}
  catch(e){if((e as {code?:string}).code==="P0001")throw badRequest((e as Error).message);throw e;}
  return {left:true};
}

/** Consent can always be withdrawn. Keep drafts unpublished; notify members before access ends. */
export async function leaveCircleTx(db:Db,user:SessionUser,id:string){
  if(!uuid.safeParse(id).success)throw notFound();
  const c=(await db.query("SELECT * FROM lock_circle_for_member($1)",[id])).rows[0];
  if(!c)throw notFound("Deze kring is niet beschikbaar.");
  const plans=(await db.query(`SELECT p.id FROM plans p WHERE p.circle_id=$1
    AND ((p.status='published' AND p.ends_at>now() AND (p.organizer_id=$2 OR (p.visibility='circle' AND is_active_member(p.id,$2))))
      OR (p.status='draft' AND p.organizer_id=$2)) ORDER BY p.id`,[id,user.id])).rows;
  const freed:string[]=[];
  for(const entry of plans){
    const p=(await db.query("SELECT * FROM lock_plan_for_viewer($1)",[entry.id])).rows[0];
    if(!p)continue;
    if(p.organizer_id===user.id){
      if(p.status==='draft')await db.query("UPDATE plans SET circle_id=NULL,visibility='public',updated_at=now() WHERE id=$1",[p.id]);
      else if(p.status==='published')await cancelPlanTx(db,p,"De organisator heeft de kring verlaten.");
    }else if(p.status==='published'&&p.visibility==='circle'){
      freed.push(p.id);
      if(p.organizer_id)await notify(db,p.organizer_id,"participant_left",p.id,{title:p.title,name:user.displayName});
    }
  }
  await db.query("SELECT leave_circle($1)",[id]);
  for(const planId of freed){
    await processWaitlistTx(db,planId);
    publishPlan(planId,{type:"membership",userId:user.id});
  }
}

const createPollSchema=z.object({question:z.string().trim().min(3).max(150),options:z.array(z.object({startsAt:z.string().datetime({offset:true}),endsAt:z.string().datetime({offset:true}),label:z.string().trim().max(80).optional()})).min(2).max(10)}).superRefine((d,ctx)=>{
  d.options.forEach((o,i)=>{if(Date.parse(o.startsAt)<=Date.now()||Date.parse(o.endsAt)<=Date.parse(o.startsAt)||Date.parse(o.endsAt)-Date.parse(o.startsAt)>86400000)ctx.addIssue({code:"custom",path:["options",i],message:"Kies een toekomstig tijdvak van maximaal 24 uur."});});
});
export async function createCirclePoll(user:SessionUser,id:string,input:unknown):Promise<CirclePoll>{
  await rateLimit(`circle-poll:${user.id}`,10,3600_000);
  assertCanParticipate(user);const d=createPollSchema.parse(input) as CreatePollInput;
  return tx(user.id,async db=>{
    if(!uuid.safeParse(id).success||!(await db.query("SELECT id FROM lock_circle_for_member($1)",[id])).rowCount)throw notFound();
    const c=await memberCircle(db,user.id,id);if(c.archived)throw conflict("circle_archived","Deze kring wacht op minstens twee deelnemers.");
    const p=(await db.query("INSERT INTO circle_polls(circle_id,created_by,question) VALUES($1,$2,$3) RETURNING id",[id,user.id,d.question])).rows[0];
    for(const o of d.options)await db.query("INSERT INTO circle_poll_options(poll_id,starts_at,ends_at,label) VALUES($1,$2,$3,$4)",[p.id,o.startsAt,o.endsAt,o.label??""]);
    const members=(await db.query("SELECT user_id FROM circle_members WHERE circle_id=$1 AND user_id<>$2",[id,user.id])).rows;
    for(const m of members)await notify(db,m.user_id,"circle_poll",null,{circleId:id,title:c.name,question:d.question});
    return pollDto(db,user.id,p.id);
  });
}
export async function voteCirclePoll(user:SessionUser,id:string,pollId:string,input:unknown){
  assertCanParticipate(user);
  const d=z.object({optionIds:z.array(uuid).max(10)}).parse(input) as VoteInput;
  if(!uuid.safeParse(pollId).success)throw notFound();
  try{return await tx(user.id,async db=>{
    const c=await memberCircle(db,user.id,id);if(c.archived)throw conflict("circle_archived","Deze kring is niet actief.");
    const p=(await db.query("SELECT status FROM circle_polls WHERE id=$1 AND circle_id=$2",[pollId,id])).rows[0];
    if(!p)throw notFound();if(p.status!=="open")throw conflict("poll_closed","Deze datumprikker is gesloten.");
    await db.query("SELECT replace_circle_votes($1,$2::uuid[])",[pollId,[...new Set(d.optionIds)]]);
    return pollDto(db,user.id,pollId);
  });}catch(e){if((e as {code?:string}).code==="P0001")throw badRequest((e as Error).message);throw e;}
}
export async function closeCirclePoll(user:SessionUser,id:string,pollId:string,input:unknown){
  z.object({closed:z.literal(true)}).parse(input);if(!uuid.safeParse(pollId).success)throw notFound();
  return tx(user.id,async db=>{
    const c=await memberCircle(db,user.id,id);
    const p=(await db.query("SELECT * FROM circle_polls WHERE id=$1 AND circle_id=$2",[pollId,id])).rows[0];
    if(!p)throw notFound();if(c.viewer_role!=="owner"&&p.created_by!==user.id)throw forbidden("Alleen de maker of kringbeheerder kan deze datumprikker sluiten.");
    await db.query("UPDATE circle_polls SET status='closed' WHERE id=$1",[pollId]);return pollDto(db,user.id,pollId);
  });
}
