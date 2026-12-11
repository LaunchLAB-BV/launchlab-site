import Link from "next/link";
import { categoryLabel } from "@/config/catalog";
import { activityImage } from "@/config/activity-visuals";
import { formatCost, formatPlanWhen, relativeDay } from "@/lib/format";
import type { PlanCard as Plan } from "@/server/services/plans";
import { Badge } from "@/components/ui";
import { Icon } from "@/components/Icons";
export function SpotsLabel({plan}:{plan:Pick<Plan,"participantCount"|"capacity"|"spotsLeft">}) {return <span>{plan.participantCount} van {plan.capacity}{plan.spotsLeft>0?` · nog ${plan.spotsLeft} ${plan.spotsLeft===1?"plek":"plekken"}`:" · vol"}</span>;}
export function PlanCard({plan,showReasons=true,extra}:{plan:Plan;showReasons?:boolean;extra?:React.ReactNode}){
 const status=plan.status==="cancelled"?<Badge tone="err">Geannuleerd</Badge>:plan.status==="completed"?<Badge>Afgelopen</Badge>:plan.status==="draft"?<Badge tone="warn">Concept</Badge>:plan.spotsLeft===0&&!plan.viewerIsMember?<Badge>Vol</Badge>:null;
 const date=new Date(plan.startsAt);
 const day=new Intl.DateTimeFormat("nl-NL",{day:"numeric",timeZone:plan.timezone}).format(date);
 const month=new Intl.DateTimeFormat("nl-NL",{month:"short",timeZone:plan.timezone}).format(date).replace(".","");
 return <article className="plan-card group"><div className="plan-card-media">
  {/* eslint-disable-next-line @next/next/no-img-element */}
  <img src={activityImage(plan.category)} alt="" width={600} height={360} loading="lazy"/>
  <span className="plan-tag">{categoryLabel(plan.category)}</span><div className="plan-date" aria-hidden><strong>{day}</strong><span>{month}</span></div>
  {plan.isDemo&&<span className="absolute left-3.5 top-3.5 z-10 rounded-md bg-ink/60 px-2 py-1 text-xs font-medium text-white backdrop-blur-sm">Demo</span>}
 </div><div className="plan-card-body"><div className="flex flex-wrap items-center gap-1.5"><p className="text-xs font-bold uppercase tracking-[.06em] text-petrol-700">{relativeDay(plan.startsAt,plan.timezone)}</p>{plan.viewerIsOrganizer?<Badge tone="ember">Jouw plan</Badge>:plan.viewerIsMember?<Badge tone="ok">Je doet mee</Badge>:null}{status}</div>
  {plan.firstTimerFriendly&&plan.hostCommitment&&<p className="mt-2 flex items-center gap-1.5 text-xs font-semibold text-petrol-700"><Icon name="heart" size={14}/>Fijn voor je eerste keer</p>}
  <h3 className="plan-card-title"><Link href={`/plannen/${plan.id}`}>{plan.title}</Link></h3>
  <div className="space-y-2"><p className="plan-meta"><Icon name="clock" size={15}/>{formatPlanWhen(plan.startsAt,plan.endsAt,plan.timezone)}</p><p className="plan-meta"><Icon name="pin" size={15}/>{plan.placeName}{plan.distanceKm!=null&&plan.distanceKm>=1?` · ca. ${Math.round(plan.distanceKm)} km`:""}</p></div>
  <p className="mt-3 line-clamp-2 text-sm leading-relaxed text-muted">{plan.description}</p>
  {showReasons&&plan.reasons.length>0?<p className="mt-3 mb-4 flex items-center gap-1.5 text-xs font-medium text-ok-700" title={plan.reasons.join(" · ")}><Icon name="sparkles" size={14}/>{plan.reasons[0]}</p>:<div className="h-4"/>}
  <div className="plan-footer"><div className="flex items-center gap-2"><span className="participant-symbols" aria-hidden>{Array.from({length:Math.min(plan.participantCount,3)},(_,i)=><span key={i}><Icon name="user" size={13}/></span>)}</span><span className="text-xs font-semibold text-muted">{plan.spotsLeft>0?`${plan.spotsLeft} ${plan.spotsLeft===1?"plek":"plekken"} vrij`:"Groep compleet"}<span className="sr-only"> · {plan.participantCount} van {plan.capacity} deelnemers</span></span></div><span className="text-xs font-bold text-ink">{formatCost(plan.costType,plan.costAmountCents)}</span></div>
  {extra&&<div className="relative z-10 mt-4">{extra}</div>}
 </div></article>;
}
