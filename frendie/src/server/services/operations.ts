import {z} from "zod";
import {tx} from "../db";
import {badRequest,forbidden,notFound} from "../errors";
import {rateLimit} from "../ratelimit";
import {isModerator} from "./guards";
import type {SessionUser} from "./auth";
import {notify} from "./notifications";
import {pushAvailable} from "./push";
import {aiAvailable} from "./plan-helper";
import {config} from "../config";
function moderator(user:SessionUser){if(!isModerator(user))throw forbidden();}

export async function listAppeals(user:SessionUser,admin=false){
 if(admin)moderator(user);
 return tx(user.id,async db=>{
  const appeals=(await db.query(`SELECT a.*,p.display_name,u.restricted_at IS NOT NULL AS restricted FROM moderation_appeals a LEFT JOIN profiles p ON p.user_id=a.user_id JOIN users u ON u.id=a.user_id WHERE ($2 OR a.user_id=$1) ORDER BY (a.status IN('open','in_review')) DESC,a.created_at DESC LIMIT 100`,[user.id,admin])).rows;
  const reports=admin?[]:(await db.query("SELECT id,reason,status,created_at FROM reports WHERE reporter_id=$1 ORDER BY created_at DESC LIMIT 100",[user.id])).rows;
  return {appeals:appeals.map(r=>({id:r.id,userId:admin?r.user_id:undefined,displayName:admin?r.display_name:undefined,restricted:admin?r.restricted:undefined,reportId:r.report_id,reason:r.reason,status:r.status,reviewNote:r.review_note,createdAt:r.created_at.toISOString()})),reportOptions:reports.map(r=>({id:r.id,reason:r.reason,status:r.status,createdAt:r.created_at.toISOString()})),restricted:user.restricted};
 });
}
const appealSchema=z.object({reason:z.string().trim().min(20,"Leg in minstens 20 tekens uit wat je wilt laten herbeoordelen.").max(2000),reportId:z.string().uuid().nullable().optional()});
export async function createAppeal(user:SessionUser,raw:unknown){
 const d=appealSchema.parse(raw);await rateLimit(`appeal:${user.id}`,3,86400_000);
 return tx(user.id,async db=>{
  if(d.reportId){const own=(await db.query("SELECT 1 FROM reports WHERE id=$1 AND reporter_id=$2",[d.reportId,user.id])).rowCount;if(!own)throw notFound();}
  const existing=(await db.query("SELECT 1 FROM moderation_appeals WHERE user_id=$1 AND report_id IS NOT DISTINCT FROM $2::uuid AND status IN('open','in_review')",[user.id,d.reportId??null])).rowCount;
  if(existing)throw badRequest("Er staat al een open verzoek voor deze beslissing. Het team behandelt dat eerst.");
  const r=await db.query("INSERT INTO moderation_appeals(user_id,report_id,reason) VALUES($1,$2,$3) RETURNING id",[user.id,d.reportId??null,d.reason]);return {id:r.rows[0].id};
 });
}
export async function reviewAppeal(user:SessionUser,id:string,raw:unknown){
 moderator(user);z.string().uuid().parse(id);const d=z.object({status:z.enum(["in_review","upheld","changed"]),note:z.string().trim().min(10).max(2000),liftRestriction:z.boolean().default(false)}).parse(raw);
 return tx(user.id,async db=>{const a=(await db.query("SELECT * FROM moderation_appeals WHERE id=$1 FOR UPDATE",[id])).rows[0];if(!a)throw notFound();
  if(d.liftRestriction&&d.status!=="changed")throw badRequest("Kies ‘Beslissing aangepast’ om een beperking op te heffen.");
  if(d.liftRestriction){await db.query("UPDATE users SET restricted_at=NULL,restricted_reason=NULL WHERE id=$1",[a.user_id]);await db.query("INSERT INTO admin_audit_log(actor_id,action,target_type,target_id,details) VALUES($1,'appeal_unrestrict','user',$2,$3)",[user.id,a.user_id,{appealId:id}]);}
  await db.query("UPDATE moderation_appeals SET status=$2,review_note=$3,reviewed_by=$4,updated_at=now() WHERE id=$1",[id,d.status,d.note,user.id]);
  await db.query("INSERT INTO admin_audit_log(actor_id,action,target_type,target_id,details) VALUES($1,'review_appeal','appeal',$2,$3)",[user.id,id,{status:d.status,liftRestriction:d.liftRestriction}]);
  await notify(db,a.user_id,"appeal_update",null,{status:d.status});return {ok:true};
 });
}

export async function operationalDashboard(user:SessionUser){
 moderator(user);return tx(user.id,async db=>{
 const deliveries=(await db.query("SELECT channel,status,count(*)::int AS count FROM notification_deliveries GROUP BY channel,status ORDER BY channel,status")).rows;
 const jobs=(await db.query("SELECT id,started_at,finished_at,status,counts,error_code FROM job_runs ORDER BY started_at DESC LIMIT 5")).rows.map(r=>({...r,started_at:r.started_at.toISOString(),finished_at:r.finished_at?.toISOString()??null}));
 const events=(await db.query("SELECT event_type,count(*)::int AS count FROM product_events WHERE created_at>now()-interval '30 days' GROUP BY event_type ORDER BY event_type")).rows;
 const funnel=(await db.query("SELECT * FROM pilot_funnel_metrics()")).rows[0];
 return {deliveries,jobs,events,funnel,configuration:{email:config.mailTransport()==="smtp"&&Boolean(process.env.SMTP_HOST),mailMode:config.mailTransport(),push:pushAvailable(),ai:aiAvailable(),demo:config.demoMode()}};
 });
}
