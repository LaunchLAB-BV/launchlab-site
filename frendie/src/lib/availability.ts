import type { AvailabilityDto } from "./nextlevel-types";
import { dayKey, zonedToUtcIso } from "./format";

/** Full coverage, including date overrides and explicit unavailable ranges. No public schedule is exposed. */
export function availabilityMatch(availability:AvailabilityDto, startsAt:string, endsAt:string):boolean|null {
  if(!availability.weekly.length&&!availability.dateSlots.length) return null;
  const start=new Date(startsAt).getTime(),end=new Date(endsAt).getTime();
  const first=dayKey(new Date(startsAt),availability.timezone),last=dayKey(new Date(endsAt),availability.timezone);
  const ranges:[number,number][]=[];
  for(let key=first;key<=last;){
    const d=new Date(key+"T12:00:00Z"),weekday=d.getUTCDay()||7;
    const dated=availability.dateSlots.filter(x=>x.date===key);
    const positive=dated.filter(x=>x.available);
    const selected=positive.length?positive:availability.weekly.filter(x=>x.weekday===weekday);
    for(const slot of dated.filter(x=>!x.available)){
      try{const a=Date.parse(zonedToUtcIso(key,slot.startTime,availability.timezone)),b=Date.parse(zonedToUtcIso(key,slot.endTime,availability.timezone));if(a<end&&b>start)return false;}catch{/* nonexistent DST time does not create availability */}
    }
    for(const slot of selected){try{ranges.push([Date.parse(zonedToUtcIso(key,slot.startTime,availability.timezone)),Date.parse(zonedToUtcIso(key,slot.endTime,availability.timezone))]);}catch{}}
    d.setUTCDate(d.getUTCDate()+1);key=d.toISOString().slice(0,10);
  }
  let covered=start;
  for(const [a,b] of ranges.sort((x,y)=>x[0]-y[0])){if(a>covered)break;if(b>covered)covered=b;if(covered>=end)return true;}
  return false;
}
