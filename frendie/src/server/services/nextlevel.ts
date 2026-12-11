import { z } from "zod";
import type { AvailabilityDto, AvailabilityInput, PlanExperienceDto, NextlevelDashboard } from "@/lib/nextlevel-types";
import { zonedToUtcIso } from "@/lib/format";
import { tx, type Db } from "../db";
import { conflict, forbidden, notFound } from "../errors";
import { publishPlan } from "../realtime";
import type { SessionUser } from "./auth";
import { getPlanForViewer, discoverPlans, myPlans, type PlanCard } from "./plans";
import { listCircles, reconcileCircleTx, leaveCircleTx } from "./circles";
import { notify } from "./notifications";
import { processWaitlistTx, readWaitlistTx } from "./waitlist";

const clock=z.string().regex(/^(?:[01]\d|2[0-3]):[0-5]\d$/,"Vul een geldige tijd in.");
const interval={startTime:clock,endTime:clock};
const availabilitySchema=z.object({
  timezone:z.string().default("Europe/Amsterdam").refine(v=>{try{new Intl.DateTimeFormat("nl",{timeZone:v});return true;}catch{return false;}},"Onbekende tijdzone."),
  weekly:z.array(z.object({weekday:z.number().int().min(1).max(7),...interval})).max(28),
  dateSlots:z.array(z.object({date:z.string().regex(/^\d{4}-\d{2}-\d{2}$/),...interval,available:z.boolean()})).max(60),
}).superRefine((d,ctx)=>{
  for(const [kind,slots] of [["weekly",d.weekly],["dateSlots",d.dateSlots]] as const){
    slots.forEach((s,i)=>{
      if(s.endTime<=s.startTime)ctx.addIssue({code:"custom",path:[kind,i,"endTime"],message:"De eindtijd moet na de begintijd liggen."});
      if("date" in s)try{zonedToUtcIso(s.date,s.startTime,d.timezone);zonedToUtcIso(s.date,s.endTime,d.timezone);}catch{ctx.addIssue({code:"custom",path:[kind,i,"date"],message:"Deze datum of lokale tijd bestaat niet."});}
    });
  }
});

export async function getAvailability(userId:string):Promise<AvailabilityDto>{
  return tx(userId,async db=>{
    const r=(await db.query("SELECT * FROM availability_profiles WHERE user_id=$1",[userId])).rows[0];
    return {timezone:r?.timezone??"Europe/Amsterdam",weekly:r?.weekly??[],dateSlots:r?.date_slots??[],updatedAt:r?.updated_at?.toISOString()??null};
  });
}
export async function saveAvailability(user:SessionUser,input:unknown):Promise<AvailabilityDto>{
  const d=availabilitySchema.parse(input) as AvailabilityInput;
  await tx(user.id,db=>db.query(`INSERT INTO availability_profiles(user_id,timezone,weekly,date_slots) VALUES($1,$2,$3,$4)
    ON CONFLICT(user_id) DO UPDATE SET timezone=$2,weekly=$3,date_slots=$4,updated_at=now()`,[user.id,d.timezone,JSON.stringify(d.weekly),JSON.stringify(d.dateSlots)]));
  return getAvailability(user.id);
}

async function lockParticipation(db:Db,userId:string,id:string){
  if(!z.string().uuid().safeParse(id).success)throw notFound();
  const p=(await db.query("SELECT * FROM lock_plan_for_viewer($1)",[id])).rows[0];
  if(!p)throw notFound();
  const pa=(await db.query("SELECT 1 FROM participations WHERE plan_id=$1 AND user_id=$2 AND status='active'",[id,userId])).rowCount;
  if(!pa)throw forbidden("Alleen deelnemers kunnen dit bijhouden.");
  return p;
}

export async function getPlanExperience(user:SessionUser,id:string):Promise<PlanExperienceDto>{
  const plan=await getPlanForViewer(user,id);
  return tx(user.id,async db=>{
    await processWaitlistTx(db,id);
    const detail=(await db.query("SELECT first_time,confirmed_at FROM participation_details WHERE plan_id=$1 AND user_id=$2",[id,user.id])).rows[0];
    const response=(await db.query("SELECT attended,wants_again,responded_at FROM plan_reconnections WHERE plan_id=$1 AND user_id=$2",[id,user.id])).rows[0];
    const c=(await db.query("SELECT id FROM circles WHERE source_plan_id=$1 AND is_circle_member(id,$2)",[id,user.id])).rows[0];
    return {planId:id,firstTime:Boolean(detail?.first_time),confirmedAt:detail?.confirmed_at?.toISOString()??null,
      waitlist:await readWaitlistTx(db,id,user.id),attendance:{attended:response?.attended??null,wantsAgain:response?.wants_again??null,respondedAt:response?.responded_at?.toISOString()??null},
      canRespondAfterPlan:plan.viewerIsMember&&plan.status==="completed",circleId:c?.id??null};
  });
}

export async function updatePlanExperience(user:SessionUser,id:string,input:unknown){
  const d=z.object({firstTime:z.boolean()}).parse(input);
  await tx(user.id,async db=>{
    const p=await lockParticipation(db,user.id,id);
    if(p.status!=="published"||p.ends_at<=new Date())throw conflict("plan_closed","Dit plan is niet meer actief.");
    await db.query(`INSERT INTO participation_details(plan_id,user_id,first_time) VALUES($1,$2,$3)
      ON CONFLICT(plan_id,user_id) DO UPDATE SET first_time=$3,updated_at=now()`,[id,user.id,d.firstTime]);
    publishPlan(id,{type:"plan_updated"});
  });
  return getPlanExperience(user,id);
}

export async function confirmParticipation(user:SessionUser,id:string,input:unknown){
  const d=z.object({confirmed:z.boolean()}).parse(input);
  await tx(user.id,async db=>{
    const p=await lockParticipation(db,user.id,id);
    if(p.status!=="published"||p.ends_at<=new Date())throw conflict("plan_closed","Dit plan is niet meer actief.");
    const old=(await db.query("SELECT confirmed_at FROM participation_details WHERE plan_id=$1 AND user_id=$2",[id,user.id])).rows[0];
    await db.query(`INSERT INTO participation_details(plan_id,user_id,confirmed_at) VALUES($1,$2,CASE WHEN $3 THEN now() END)
      ON CONFLICT(plan_id,user_id) DO UPDATE SET confirmed_at=CASE WHEN $3 THEN now() END,updated_at=now()`,[id,user.id,d.confirmed]);
    if(d.confirmed&&!old?.confirmed_at&&p.organizer_id&&p.organizer_id!==user.id)await notify(db,p.organizer_id,"participation_confirmed",id,{title:p.title,name:user.displayName});
    publishPlan(id,{type:"plan_updated"});
  });
  return getPlanExperience(user,id);
}

export async function reconnectAfterPlan(user:SessionUser,id:string,input:unknown){
  const d=z.object({attended:z.boolean(),wantsAgain:z.boolean()}).refine(v=>!v.wantsAgain||v.attended,"Opnieuw afspreken kan na een bijgewoonde ontmoeting.").parse(input);
  await tx(user.id,async db=>{
    const p=await lockParticipation(db,user.id,id);
    if(!["published","completed"].includes(p.status)||p.ends_at>new Date())throw conflict("not_finished","Dit kan pas na afloop van het plan.");
    await db.query(`INSERT INTO plan_reconnections(plan_id,user_id,attended,wants_again) VALUES($1,$2,$3,$4)
      ON CONFLICT(plan_id,user_id) DO UPDATE SET attended=$3,wants_again=$4,responded_at=now()`,[id,user.id,d.attended,d.wantsAgain]);
    await db.query(`INSERT INTO feedback(plan_id,user_id,attended,would_join_again) VALUES($1,$2,$3,$4)
      ON CONFLICT(plan_id,user_id) DO UPDATE SET attended=$3,would_join_again=$4`,[id,user.id,d.attended?"yes":"no",d.wantsAgain?"yes":"no"]);
    if(d.wantsAgain)await reconcileCircleTx(db,id);
    else {
      const c=(await db.query("SELECT id FROM circles WHERE source_plan_id=$1 AND is_circle_member(id,$2)",[id,user.id])).rows[0];
      if(c)await leaveCircleTx(db,user,c.id);
    }
    await db.query("UPDATE notifications SET read_at=now() WHERE user_id=$1 AND plan_id=$2 AND type='feedback_request' AND read_at IS NULL",[user.id,id]);
  });
  return getPlanExperience(user,id);
}

export async function getNextlevelDashboard(user:SessionUser):Promise<NextlevelDashboard<PlanCard>>{
  const [availability,discovery,mine,circles]=await Promise.all([getAvailability(user.id),discoverPlans(user,{onlyAvailable:true,limit:12}),myPlans(user),listCircles(user)]);
  const privateData=await tx(user.id,async db=>({
    firstTimeCount:Number((await db.query("SELECT count(*) AS n FROM participation_details WHERE user_id=$1 AND first_time",[user.id])).rows[0].n),
    pendingFeedback:(await db.query(`SELECT p.id,p.title,p.ends_at FROM participations pa JOIN plans p ON p.id=pa.plan_id
      WHERE pa.user_id=$1 AND pa.status='active' AND p.status IN ('published','completed') AND p.ends_at<=now()
      AND (p.visibility='public' OR is_circle_member(p.circle_id,$1))
      AND NOT EXISTS(SELECT 1 FROM plan_reconnections r WHERE r.plan_id=p.id AND r.user_id=$1) ORDER BY p.ends_at DESC LIMIT 10`,[user.id])).rows.map(r=>({id:r.id,title:r.title,endsAt:r.ends_at.toISOString()}))
  }));
  return {availability,recommended:discovery.plans,upcoming:mine.upcoming,circles,...privateData};
}
