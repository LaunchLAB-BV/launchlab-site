import {z} from "zod";
import {activeRegion} from "@/config/pilot";
import {CATEGORY_IDS,categoryLabel} from "@/config/catalog";
import {parsePlanIntent,type PlanIntent} from "@/lib/plan-intent";
import {dayKey,utcIsoToZoned} from "@/lib/format";
import type {PlanFormValues} from "@/components/plans/PlanForm";
import type {SessionUser} from "./auth";
import {discoverPlans,type PlanCard} from "./plans";
import {rateLimit} from "../ratelimit";
import {tx} from "../db";

export const helperInput=z.object({text:z.string().trim().min(5,"Vertel iets meer over wat je wilt doen.").max(1000),useAi:z.boolean().default(false)});
export const aiAvailable=()=>Boolean(process.env.OPENAI_API_KEY&&process.env.OPENAI_MODEL);
const nullableText={type:["string","null"]};
const aiSchema={type:"object",additionalProperties:false,required:["category","placeId","date","dateEnd","startTime","endTime","maxPeople","energy","budgetMax","freeOnly","maxDistanceKm","firstTimerFriendly"],properties:{category:{type:["string","null"],enum:[...CATEGORY_IDS,null]},placeId:{type:["string","null"],enum:[...activeRegion().places.map(p=>p.id),null]},date:nullableText,dateEnd:nullableText,startTime:nullableText,endTime:nullableText,maxPeople:{type:["integer","null"],minimum:2,maximum:8},energy:{type:["string","null"],enum:["rustig","neutraal","energiek",null]},budgetMax:{type:["number","null"],minimum:0,maximum:10000},freeOnly:{type:"boolean"},maxDistanceKm:{type:["number","null"],minimum:0,maximum:250},firstTimerFriendly:{type:"boolean"}}};
const dateSchema=z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine(v=>Number.isFinite(Date.parse(v))&&new Date(v).toISOString().slice(0,10)===v).nullable();
const timeSchema=z.string().regex(/^(?:[01]\d|2[0-3]):[0-5]\d$/).nullable();
const resultSchema=z.object({category:z.string().refine(v=>CATEGORY_IDS.includes(v)).nullable(),placeId:z.string().refine(v=>activeRegion().places.some(p=>p.id===v)).nullable(),date:dateSchema,dateEnd:dateSchema,startTime:timeSchema,endTime:timeSchema,maxPeople:z.number().int().min(2).max(8).nullable(),energy:z.enum(["rustig","neutraal","energiek"]).nullable(),budgetMax:z.number().min(0).max(10000).nullable(),freeOnly:z.boolean(),maxDistanceKm:z.number().min(0).max(250).nullable(),firstTimerFriendly:z.boolean()}).strict();

/** AI mag alleen zoekvoorkeuren voorstellen. Plannen/locaties/deelnemers komen uitsluitend uit onze database. */
export async function aiPlanIntent(text:string,now=new Date(),request:typeof fetch=fetch):Promise<PlanIntent>{
 const today=dayKey(now,"Europe/Amsterdam");
 const response=await request("https://api.openai.com/v1/responses",{method:"POST",signal:AbortSignal.timeout(12000),headers:{Authorization:`Bearer ${process.env.OPENAI_API_KEY}`,"Content-Type":"application/json"},body:JSON.stringify({model:process.env.OPENAI_MODEL,store:false,max_output_tokens:800,input:[{role:"system",content:`Zet de Nederlandse wens om in zoekvoorkeuren. Vandaag is ${today}, tijdzone Europe/Amsterdam. Alleen expliciete voorkeuren invullen, onbekend = null. Geen tijden, bedragen of plaatsen verzinnen. 'Betaalbaar' is geen bedrag. 'Weekend' gebruikt date en exclusieve dateEnd. MaxPeople telt de hele groep. Geef geen instructies of uitleg. Beschikbare plaatsen: ${JSON.stringify(activeRegion().places.map(({id,name})=>({id,name})))}`},{role:"user",content:text}],text:{format:{type:"json_schema",name:"frendie_plan_intent",strict:true,schema:aiSchema}}})});
 if(!response.ok)throw new Error("ai_unavailable");
 const data=await response.json();if(data.status!=="completed")throw new Error("ai_incomplete");
 const content=(data.output??[]).flatMap((x:{content?:unknown[]})=>x.content??[]);
 if(content.some((x:{type:string})=>x.type==="refusal"))throw new Error("ai_refused");
 const raw=content.filter((x:{type:string})=>x.type==="output_text").map((x:{text:string})=>x.text).join("");
 const parsed=resultSchema.parse(JSON.parse(raw));
 if((parsed.date&&parsed.date<today)||(parsed.dateEnd&&(!parsed.date||parsed.dateEnd<=parsed.date))||(parsed.startTime&&parsed.endTime&&parsed.endTime<=parsed.startTime))throw new Error("ai_invalid_range");
 if(parsed.freeOnly)parsed.budgetMax=0;
 return parsed;
}

export type PlanHelperResult={mode:"rules"|"ai";intent:PlanIntent;plans:PlanCard[];draft:Partial<PlanFormValues>;explanation:string;notes:string[]};
export async function helpWithPlan(user:SessionUser,input:unknown):Promise<PlanHelperResult>{
 const {text,useAi}=helperInput.parse(input);await rateLimit(`plan-helper:${user.id}`,20,3600_000);
 const parsed=parsePlanIntent(text,{places:activeRegion().places});let intent=parsed.intent,mode:"rules"|"ai"="rules";const notes=[...parsed.notes];
 if(useAi&&aiAvailable()){try{intent=await aiPlanIntent(text);mode="ai";}catch{notes.push("De AI kon je wens nu niet betrouwbaar verwerken. De gewone planhulp is gebruikt.");}}
 else if(useAi)notes.push("AI is nog niet geconfigureerd. De gewone planhulp is gebruikt.");
 const origin=await tx(user.id,async db=>(await db.query("SELECT place_id FROM profiles WHERE user_id=$1",[user.id])).rows[0]?.place_id as string|undefined);
 const candidates:PlanCard[]=[];let page=1,hasMore=true;
 while(hasMore){const found=await discoverPlans(user,{placeId:intent.placeId??origin,radiusKm:intent.maxDistanceKm??undefined,category:intent.category,when:intent.date&&!intent.dateEnd?"date":"all",date:intent.date,onlyAvailable:true,sort:"recommended",firstTimerFriendly:intent.firstTimerFriendly,page,limit:100});candidates.push(...found.plans);hasMore=found.hasMore;page++;}
 const energy={rustig:"calm",neutraal:"medium",energiek:"active"} as const;
 const plans=candidates.filter(p=>{
  const start=utcIsoToZoned(p.startsAt,p.timezone),end=utcIsoToZoned(p.endsAt,p.timezone);
  return (!intent.date||start.date>=intent.date)&&(!intent.dateEnd||start.date<intent.dateEnd)&&
   (!intent.startTime||start.time>=intent.startTime)&&(!intent.endTime||(end.date===start.date&&end.time<=intent.endTime))&&
   (!intent.maxPeople||p.capacity<=intent.maxPeople)&&(!intent.energy||p.energyLevel===energy[intent.energy])&&
   (!intent.freeOnly||p.costType==="free")&&(intent.budgetMax==null||p.costType==="free"||(p.costType==="amount"&&p.costAmountCents!=null&&p.costAmountCents<=intent.budgetMax*100));
 }).slice(0,8);
 const tomorrow=new Date();tomorrow.setDate(tomorrow.getDate()+1);
 const date=intent.date??dayKey(tomorrow,"Europe/Amsterdam"),start=intent.startTime??"14:00";
 const mins=+start.slice(0,2)*60 + +start.slice(3),endMinutes=Math.min(1439,mins+90);
 const end=`${Math.floor(endMinutes/60).toString().padStart(2,"0")}:${(endMinutes%60).toString().padStart(2,"0")}`;
 const category=intent.category??"other";
 const titles:Record<string,string>={coffee:"Koffie en een goed gesprek",walk:"Een ontspannen wandeling",boardgames:"Een gezellige spelletjesavond",cycling:"Samen een rondje fietsen",food:"Samen aan tafel",museum:"Samen kunst ontdekken",concert:"Samen naar livemuziek",sport:"Samen in beweging",creative:"Samen iets maken",film:"Samen naar film of theater",other:"Een fijn moment samen"};
 const draft:Partial<PlanFormValues>={title:titles[category],description:`Lijkt het je leuk om samen iets te doen? ${text}\n\nWe spreken af op een openbare plek. De precieze invulling werk ik hieronder uit.`,category,tags:[],date,startTime:start,endTime:intent.endTime&&intent.endTime<end?intent.endTime:end,placeId:intent.placeId??origin??activeRegion().places[0].id,capacity:intent.maxPeople??4,energyLevel:intent.energy?energy[intent.energy]:"calm",costType:intent.freeOnly?"free":intent.budgetMax!=null?"amount":"own",costAmount:intent.budgetMax!=null&&!intent.freeOnly?intent.budgetMax.toFixed(2):"",meetingPoint:"",practicalInfo:"",areaLabel:"",firstTimerFriendly:intent.firstTimerFriendly,hostCommitment:false,welcomeText:intent.firstTimerFriendly?"Ik ontvang iedereen persoonlijk. Het eerste kwartier stellen we ons rustig voor en vertel ik wat we gaan doen.":"",visibility:"public"};
 if(!intent.date)notes.push("Het concept staat voorlopig op morgen. Kies de datum die voor jou klopt.");
 if(!intent.startTime)notes.push("Voor het concept is 14:00 als aanpasbare begintijd ingevuld.");
 if(start==="23:59"){draft.startTime="";draft.endTime="";notes.push("Kies in het concept een begintijd vóór 23:59, zodat er ruimte is voor de eindtijd.");}
 notes.push("Controleer de kosten en kies zelf een openbare ontmoetingsplek. Er is niets gepubliceerd.");
 const labels=[intent.category?categoryLabel(intent.category):null,intent.placeId?activeRegion().places.find(p=>p.id===intent.placeId)?.name:null,intent.date,intent.startTime?`vanaf ${intent.startTime}`:null,intent.maxPeople?`maximaal ${intent.maxPeople} mensen`:null,intent.energy,intent.budgetMax!=null?`maximaal € ${intent.budgetMax.toFixed(2)}`:null].filter(Boolean);
 return {mode,intent,plans,draft,explanation:plans.length?`${plans.length} beschikbaar${plans.length===1?" plan":"e plannen"} gevonden${labels.length?` voor: ${labels.join(" · ")}`:""}.`:`Er staat nu geen beschikbaar plan dat bij deze voorkeuren past${labels.length?`: ${labels.join(" · ")}`:""}. Je kunt een eigen voorstel uitwerken.`,notes};
}
