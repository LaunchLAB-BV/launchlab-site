/** RFC 5545: CRLF, escaped text, UTC dates and folding at 75 UTF-8 bytes. */
const escapeText=(s:string)=>s.replace(/\\/g,"\\\\").replace(/\r?\n/g,"\\n").replace(/\r/g,"\\n").replace(/,/g,"\\,").replace(/;/g,"\\;");
const date=(s:string)=>{const d=new Date(s);if(!Number.isFinite(d.getTime()))throw new Error("Ongeldige agendadatum");return d.toISOString().replace(/[-:]/g,"").replace(/\.\d{3}Z$/,"Z");};
function fold(line:string){let out="",part="",size=0;for(const c of line){const n=new TextEncoder().encode(c).length;if(size+n>75){out+=part+"\r\n";part=" ";size=1;}part+=c;size+=n;}return out+part;}
export function planCalendar(plan:{id:string;title:string;description:string;startsAt:string;endsAt:string;location?:string;url:string;cancelled?:boolean},now=new Date()){
 return ["BEGIN:VCALENDAR","VERSION:2.0","PRODID:-//Frendie//Samen afspreken//NL","CALSCALE:GREGORIAN","METHOD:PUBLISH","BEGIN:VEVENT",`UID:${plan.id}@frendie`, `DTSTAMP:${date(now.toISOString())}`,`DTSTART:${date(plan.startsAt)}`,`DTEND:${date(plan.endsAt)}`,`SUMMARY:${escapeText(plan.title)}`,`DESCRIPTION:${escapeText(plan.description+"\n\n"+plan.url)}`,`LOCATION:${escapeText(plan.location??"")}`,`URL:${plan.url.replace(/[\r\n]/g,"")}`,`STATUS:${plan.cancelled?"CANCELLED":"CONFIRMED"}`,"END:VEVENT","END:VCALENDAR"].map(fold).join("\r\n")+"\r\n";
}
