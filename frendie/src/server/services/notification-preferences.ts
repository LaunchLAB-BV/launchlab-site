import {z} from "zod";
import {tx} from "../db";
import {forbidden} from "../errors";
const time=z.string().regex(/^(?:[01]\d|2[0-3]):[0-5]\d$/);
export const notificationPreferencesSchema=z.object({email:z.boolean(),push:z.boolean(),reminders:z.boolean(),quietStart:time,quietEnd:time,analytics:z.boolean()});
export type NotificationPreferences=z.infer<typeof notificationPreferencesSchema>;
const defaults:NotificationPreferences={email:false,push:false,reminders:true,quietStart:"22:00",quietEnd:"08:00",analytics:false};
export async function getNotificationPreferences(userId:string):Promise<NotificationPreferences>{return tx(userId,async db=>{const r=(await db.query("SELECT * FROM notification_preferences WHERE user_id=$1",[userId])).rows[0];return r?{email:r.email,push:r.push,reminders:r.reminders,quietStart:r.quiet_start.slice(0,5),quietEnd:r.quiet_end.slice(0,5),analytics:r.analytics}:defaults;});}
export async function setNotificationPreferences(userId:string,input:unknown){const v=notificationPreferencesSchema.parse(input);await tx(userId,async db=>{
 await db.query(`INSERT INTO notification_preferences(user_id,email,push,reminders,quiet_start,quiet_end,analytics) VALUES($1,$2,$3,$4,$5,$6,$7) ON CONFLICT(user_id) DO UPDATE SET email=$2,push=$3,reminders=$4,quiet_start=$5,quiet_end=$6,analytics=$7,updated_at=now()`,[userId,v.email,v.push,v.reminders,v.quietStart,v.quietEnd,v.analytics]);
 if(!v.analytics)await db.query("DELETE FROM product_events WHERE user_id=$1",[userId]);
});return v;}
export async function planNotificationPreference(userId:string,planId:string,muted?:boolean){z.string().uuid().parse(planId);return tx(userId,async db=>{
 const allowed=(await db.query("SELECT is_active_member($1,$2) AND can_access_plan($1,$2) AS ok",[planId,userId])).rows[0]?.ok;if(!allowed)throw forbidden();
 if(muted!==undefined)await db.query("INSERT INTO plan_notification_preferences(user_id,plan_id,muted) VALUES($1,$2,$3) ON CONFLICT(user_id,plan_id) DO UPDATE SET muted=$3",[userId,planId,muted]);
 const r=(await db.query("SELECT muted FROM plan_notification_preferences WHERE user_id=$1 AND plan_id=$2",[userId,planId])).rows[0];return {muted:r?.muted??false};
});}
