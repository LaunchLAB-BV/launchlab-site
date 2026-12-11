import type pg from "pg";
import webpush from "web-push";
import {sendMail} from "./mail";
import {config} from "./config";
import {dayKey,utcIsoToZoned,zonedToUtcIso} from "@/lib/format";
import {pushAvailable,validPushEndpoint} from "./services/push";

/** Hetzelfde tijdstip betekent: geen stille uren. Alle tijden zijn Europe/Amsterdam. */
export function quietUntil(now:Date,start:string,end:string):Date|null{
 start=start.slice(0,5);end=end.slice(0,5);if(start===end)return null;
 const local=utcIsoToZoned(now.toISOString(),"Europe/Amsterdam"),isQuiet=start<end?local.time>=start&&local.time<end:local.time>=start||local.time<end;
 if(!isQuiet)return null;
 let date=local.date;if(start>end&&local.time>=start){const d=new Date(date+"T12:00:00Z");d.setUTCDate(d.getUTCDate()+1);date=d.toISOString().slice(0,10);}
 try{return new Date(zonedToUtcIso(date,end,"Europe/Amsterdam"));}catch{return new Date(zonedToUtcIso(date,"03:00","Europe/Amsterdam"));}
}

export async function enqueueReminders(db:pg.ClientBase){
 let count=0;
 for(const hours of [24,2]){
 const r=await db.query(`INSERT INTO notifications(user_id,type,plan_id,data,dedupe_key)
  SELECT pa.user_id,'plan_reminder',p.id,jsonb_build_object('hours',$1::int), 'reminder:'||p.id::text||':'||extract(epoch from p.starts_at)::text||':'||$1::text
  FROM plans p JOIN participations pa ON pa.plan_id=p.id AND pa.status='active'
  LEFT JOIN notification_preferences pref ON pref.user_id=pa.user_id
  WHERE p.status='published' AND p.hidden_at IS NULL AND p.starts_at>now() AND p.starts_at<=now()+make_interval(hours=>$1)
   AND p.starts_at>now()+make_interval(hours=>$1)-interval '60 minutes'
   AND coalesce(pref.reminders,true) AND NOT p.is_demo AND can_access_plan(p.id,pa.user_id)
  ON CONFLICT(user_id,dedupe_key) WHERE dedupe_key IS NOT NULL DO NOTHING`,[hours]);count+=r.rowCount??0;
 }
 return count;
}

type DeliveryRow={id:string;notification_id:string;user_id:string;channel:"email"|"push";attempts:number};
type DeliveryOptions={limit?:number;sendPush?:(subscription:webpush.PushSubscription,payload:string)=>Promise<unknown>;sendEmail?:typeof sendMail;now?:()=>Date};
/** Alleen aanroepen met de afzonderlijke achtergrondrol. Claims zijn atomair tussen workers. */
export async function dispatchNotifications(db:pg.ClientBase,options:DeliveryOptions={}){
 const counts={claimed:0,sent:0,preview:0,deferred:0,skipped:0,retried:0,failed:0};
 for(let i=0;i<Math.min(options.limit??30,100);i++){
  const claim=await db.query<DeliveryRow>(`WITH due AS (SELECT id FROM notification_deliveries WHERE (status='pending' AND next_attempt_at<=now()) OR (status='sending' AND locked_at<now()-interval '5 minutes') ORDER BY next_attempt_at,id FOR UPDATE SKIP LOCKED LIMIT 1)
   UPDATE notification_deliveries d SET status='sending',attempts=d.attempts+1,locked_at=now(),updated_at=now() FROM due WHERE d.id=due.id RETURNING d.id,d.notification_id,d.user_id,d.channel,d.attempts`);
  const job=claim.rows[0];if(!job)break;counts.claimed++;
  const finish=async(status:string,error:string|null=null,next:Date|null=null)=>db.query("UPDATE notification_deliveries SET status=$2,last_error_code=$3,locked_at=NULL,next_attempt_at=coalesce($4,next_attempt_at),updated_at=now() WHERE id=$1",[job.id,status,error,next]);
  try{
   const row=(await db.query(`SELECT n.type,n.plan_id,n.data,n.read_at,u.email,u.email_verified_at,u.restricted_at,
      pref.email AS email_enabled,pref.push AS push_enabled,pref.reminders,pref.quiet_start,pref.quiet_end,
      p.status AS plan_status,p.hidden_at,p.starts_at,
      EXISTS(SELECT 1 FROM plan_notification_preferences mp WHERE mp.user_id=n.user_id AND mp.plan_id=n.plan_id AND mp.muted) AS muted,
      is_active_member(n.plan_id,n.user_id) AS member,can_access_plan(n.plan_id,n.user_id) AS plan_access
     FROM notifications n JOIN users u ON u.id=n.user_id LEFT JOIN notification_preferences pref ON pref.user_id=u.id
     LEFT JOIN plans p ON p.id=n.plan_id WHERE n.id=$1 AND n.user_id=$2`,[job.notification_id,job.user_id])).rows[0];
   if(!row||row.read_at||!(job.channel==="email"?row.email_enabled&&row.email_verified_at:row.push_enabled)||(row.type==="chat_activity"&&(row.muted||!row.member||!row.plan_access))||(row.type==="plan_reminder"&&(!row.reminders||!row.member||!row.plan_access||row.plan_status!=="published"||row.hidden_at||new Date(row.starts_at)<=new Date()))){await finish("skipped");counts.skipped++;continue;}
   if(row.type==="waitlist_offer"){
    const live=(await db.query("SELECT 1 FROM plan_waitlist WHERE plan_id=$1 AND user_id=$2 AND status='offered' AND offer_expires_at>now()",[row.plan_id,job.user_id])).rowCount;
    if(!live){await finish("skipped");counts.skipped++;continue;}
   }
   if((row.type==="circle_created"||row.type==="circle_poll")&&row.data?.circleId){const live=(await db.query("SELECT 1 FROM circle_members WHERE circle_id=$1 AND user_id=$2",[row.data.circleId,job.user_id])).rowCount;if(!live){await finish("skipped");counts.skipped++;continue;}}
   const delay=quietUntil(options.now?.()??new Date(),row.quiet_start??"22:00",row.quiet_end??"08:00");
   if(delay){await db.query("UPDATE notification_deliveries SET status='pending',attempts=greatest(0,attempts-1),locked_at=NULL,next_attempt_at=$2,updated_at=now() WHERE id=$1",[job.id,delay]);counts.deferred++;continue;}
   let status:"sent"|"preview"|"skipped"="sent";
   if(job.channel==="email"){
    const result=await (options.sendEmail??sendMail)(db,{to:row.email,subject:"Er staat een update voor je klaar in Frendie",text:`Er staat een update voor je klaar.\n\nBekijk je meldingen: ${config.appUrl()}/meldingen\n\nJe ontvangt dit omdat je e-mailupdates hebt aangezet. Pas je voorkeuren aan: ${config.appUrl()}/instellingen`});
    if(result.outbox)status="preview";
    else if(!result.delivered)status="skipped";
   }else{
    if(!options.sendPush&&!pushAvailable())throw new Error("push_not_configured");
    const subscriptions=(await db.query("SELECT endpoint,p256dh,auth FROM push_subscriptions WHERE user_id=$1",[job.user_id])).rows;
    if(!subscriptions.length)status="skipped";
    if(!options.sendPush)webpush.setVapidDetails(process.env.VAPID_SUBJECT!,process.env.VAPID_PUBLIC_KEY!,process.env.VAPID_PRIVATE_KEY!);
    let delivered=0;
    for(const sub of subscriptions){
     if(!validPushEndpoint(sub.endpoint)){await db.query("DELETE FROM push_subscriptions WHERE endpoint=$1",[sub.endpoint]);continue;}
     try{await (options.sendPush??((s,p)=>webpush.sendNotification(s,p,{TTL:3600,timeout:10000})) )({endpoint:sub.endpoint,keys:{p256dh:sub.p256dh,auth:sub.auth}},JSON.stringify({tag:`frendie-${job.notification_id}`}));delivered++;}
     catch(e){const code=(e as {statusCode?:number}).statusCode;if(code===404||code===410)await db.query("DELETE FROM push_subscriptions WHERE endpoint=$1",[sub.endpoint]);else throw new Error("push_delivery_failed");}
    }
    if(!delivered)status="skipped";
   }
   await finish(status);counts[status]++;
  }catch(e){const code=e instanceof Error&&["push_not_configured","push_delivery_failed"].includes(e.message)?e.message:"delivery_failed";
   if(job.attempts>=5){await finish("failed",code);counts.failed++;}
   else{await finish("pending",code,new Date(Date.now()+Math.min(3600,30*2**job.attempts)*1000));counts.retried++;}
  }
 }
 return counts;
}

export async function pruneOperationalData(db:pg.ClientBase){
 await db.query("DELETE FROM rate_limit_buckets WHERE expires_at<now()-interval '1 day'");
 await db.query("DELETE FROM product_events WHERE created_at<now()-interval '90 days'");
 await db.query("DELETE FROM job_runs WHERE started_at<now()-interval '30 days'");
 return {day:dayKey(new Date(),"Europe/Amsterdam")};
}
