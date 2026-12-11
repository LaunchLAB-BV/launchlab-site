import {apiUser,handler} from "@/server/api";
import {getPlanForViewer} from "@/server/services/plans";
import {forbidden} from "@/server/errors";
import {config} from "@/server/config";
import {planCalendar} from "@/lib/calendar";
export const GET=handler<{id:string}>(async(req,{params})=>{
 const user=await apiUser(req),{id}=await params,plan=await getPlanForViewer(user,id);
 if(!plan.viewerIsMember&&!plan.viewerIsOrganizer)throw forbidden("Alleen deelnemers kunnen dit plan aan hun agenda toevoegen.");
 const ics=planCalendar({id:plan.id,title:plan.title,description:plan.description,startsAt:plan.startsAt,endsAt:plan.endsAt,location:plan.meeting?.meetingPoint??plan.placeName,url:`${config.appUrl()}/plannen/${plan.id}`,cancelled:plan.status==="cancelled"});
 return new Response(ics,{headers:{"Content-Type":"text/calendar; charset=utf-8","Content-Disposition":`attachment; filename="frendie-${plan.id}.ics"`,"Cache-Control":"private, no-store"}});
});
