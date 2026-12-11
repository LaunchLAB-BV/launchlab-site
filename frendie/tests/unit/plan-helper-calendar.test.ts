import {describe,it,expect} from "vitest";
import {parsePlanIntent} from "@/lib/plan-intent";
import {planCalendar} from "@/lib/calendar";
import {quietUntil} from "@/server/delivery-jobs";
import {validPushEndpoint} from "@/server/services/push";
import {aiPlanIntent} from "@/server/services/plan-helper";
const options={now:new Date("2026-12-01T10:00:00Z"),places:[{id:"blauwestad",name:"Blauwestad"},{id:"winschoten",name:"Winschoten"}]};
describe("Nederlandse planhulp zonder verzonnen details",()=>{
 it("leest morgenavond, grenzen en expliciete eerste keer",()=>{const {intent}=parsePlanIntent("Morgenavond rustig koffie in Winschoten, maximaal vier mensen, tot 15 euro, binnen 10 km. Mijn eerste keer.",options);expect(intent).toMatchObject({date:"2026-12-02",startTime:"18:00",endTime:"23:59",category:"coffee",placeId:"winschoten",maxPeople:4,budgetMax:15,maxDistanceKm:10,energy:"rustig",firstTimerFriendly:true});});
 it("verzint geen bedrag voor betaalbaar en respecteert negatie",()=>{const {intent,notes}=parsePlanIntent("Geen koffie, graag wandelen en niet duur",options);expect(intent.category).toBe("walk");expect(intent.budgetMax).toBeNull();expect(notes.join(" ")).toContain("geen bedrag");});
 it("gebruikt de volledige weekendperiode en valideert kalenderdatums",()=>{expect(parsePlanIntent("Wandelen dit weekend gratis",options).intent).toMatchObject({date:"2026-12-05",dateEnd:"2026-12-07",freeOnly:true,budgetMax:0});expect(parsePlanIntent("Koffie op 2027-02-31",options).intent.date).toBeNull();});
 it("onderscheidt een datumnotatie van een tijdsbereik",()=>{expect(parsePlanIntent("Wandelen op 06-12 om 14:30",options).intent).toMatchObject({date:"2026-12-06",startTime:"14:30"});expect(parsePlanIntent("Bordspellen van 19:00 tot 21:00",options).intent).toMatchObject({startTime:"19:00",endTime:"21:00"});});
 it("leest korte tijdvakken naast relatieve datums",()=>{expect(parsePlanIntent("morgen 14-16 uur wandelen",options).intent).toMatchObject({date:"2026-12-02",startTime:"14:00",endTime:"16:00"});expect(parsePlanIntent("Koffie van 12-14 uur",options).intent).toMatchObject({date:null,startTime:"12:00",endTime:"14:00"});});
 it("weigert AI-hallucinaties, weigeringen en onvolledige output",async()=>{
  const valid=parsePlanIntent("Koffie morgen in Blauwestad",options).intent;
  const response=(body:unknown)=>async()=>new Response(JSON.stringify(body),{status:200});
  await expect(aiPlanIntent("koffie",options.now,response({status:"completed",output:[{content:[{type:"output_text",text:JSON.stringify({...valid,placeId:"verzonnen-stad"})}]}]}) as typeof fetch)).rejects.toThrow();
  await expect(aiPlanIntent("koffie",options.now,response({status:"incomplete",output:[]}) as typeof fetch)).rejects.toThrow("ai_incomplete");
  await expect(aiPlanIntent("koffie",options.now,response({status:"completed",output:[{content:[{type:"refusal"}]}]}) as typeof fetch)).rejects.toThrow("ai_refused");
  await expect(aiPlanIntent("koffie",options.now,response({status:"completed",output:[{content:[{type:"output_text",text:JSON.stringify(valid)}]}]}) as typeof fetch)).resolves.toMatchObject(valid);
 });
});
describe("Agenda en rustige meldingen",()=>{
 it("beschermt ICS-velden tegen nieuwe regels en vouwt UTF-8 op 75 bytes",()=>{const out=planCalendar({id:"123",title:"Koffie ☕ ".repeat(20)+"\r\nBEGIN:VALARM",description:"Hallo, samen; fijn",startsAt:"2026-12-06T13:00:00Z",endsAt:"2026-12-06T14:30:00Z",location:"Café",url:"https://example.test/plannen/123"},options.now);expect(out).toContain("DTSTART:20261206T130000Z");expect(out.replace(/\r\n /g,"")).toContain("\\nBEGIN:VALARM");expect(out).not.toContain("\r\nBEGIN:VALARM");for(const line of out.split("\r\n"))expect(new TextEncoder().encode(line).length).toBeLessThanOrEqual(75);expect(out).toContain("Hallo\\, samen\\; fijn");});
 it("houdt rekening met Nederlandse winter- en zomertijd",()=>{expect(quietUntil(new Date("2026-12-01T22:00:00Z"),"22:00","08:00")?.toISOString()).toBe("2026-12-02T07:00:00.000Z");expect(quietUntil(new Date("2026-06-01T21:00:00Z"),"22:00","08:00")?.toISOString()).toBe("2026-06-02T06:00:00.000Z");expect(quietUntil(new Date("2026-12-01T12:00:00Z"),"22:00","08:00")).toBeNull();expect(quietUntil(options.now,"08:00","08:00")).toBeNull();});
 it("accepteert bekende HTTPS-pushdiensten en weigert interne endpoints",()=>{expect(validPushEndpoint("https://fcm.googleapis.com/fcm/send/abc")).toBe(true);expect(validPushEndpoint("https://web.push.apple.com/token")).toBe(true);for(const v of ["http://127.0.0.1/","https://localhost/","https://fcm.googleapis.com.attacker.test/","https://u:p@fcm.googleapis.com/","https://fcm.googleapis.com:444/"])expect(validPushEndpoint(v)).toBe(false);});
});
