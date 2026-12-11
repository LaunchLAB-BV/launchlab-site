/** Kleine, uitlegbare Nederlandse parser. Geen netwerk, profieldata of verzonnen plannen. */
export type PlanIntent = {
  category: string | null; placeId: string | null; date: string | null; dateEnd: string | null;
  startTime: string | null; endTime: string | null; maxPeople: number | null;
  energy: "rustig" | "neutraal" | "energiek" | null; budgetMax: number | null;
  freeOnly: boolean; maxDistanceKm: number | null; firstTimerFriendly: boolean;
};
export type IntentOptions = { now?: Date; places: readonly {id:string;name:string}[] };
export const EMPTY_INTENT: PlanIntent = {category:null,placeId:null,date:null,dateEnd:null,startTime:null,endTime:null,maxPeople:null,energy:null,budgetMax:null,freeOnly:false,maxDistanceKm:null,firstTimerFriendly:false};
const addDays=(key:string,n:number)=>{const d=new Date(key+"T12:00:00Z");d.setUTCDate(d.getUTCDate()+n);return d.toISOString().slice(0,10);};
const validDate=(key:string)=>/^\d{4}-\d{2}-\d{2}$/.test(key)&&!Number.isNaN(Date.parse(key+"T12:00:00Z"))&&new Date(key+"T12:00:00Z").toISOString().slice(0,10)===key;
const validTime=(h:string,m="00")=>+h<=23&&+m<=59?`${h.padStart(2,"0")}:${m.padStart(2,"0")}`:null;
const positive=(text:string,re:RegExp)=>{const m=re.exec(text);return m&&!/\b(?:geen|niet|zonder)\s+(?:te\s+|een\s+)?$/.test(text.slice(Math.max(0,m.index-22),m.index))?m:null;};

export function parsePlanIntent(input:string,{now=new Date(),places}:IntentOptions):{intent:PlanIntent;notes:string[]} {
  const text=input.toLowerCase().normalize("NFC"),intent={...EMPTY_INTENT},notes:string[]=[];
  const today=new Intl.DateTimeFormat("en-CA",{timeZone:"Europe/Amsterdam",year:"numeric",month:"2-digit",day:"2-digit"}).format(now);
  const categories:[string,RegExp][]=[
    ["boardgames",/\b(?:bordspel\w*|spelletjes?|catan|schaken)\b/],["coffee",/\b(?:koffie|thee|cappuccino)\b/],
    ["walk",/\b(?:wandelen|wandeling|ommetje|boswandeling)\b/],["cycling",/\b(?:fietsen|fietstocht|wielrennen)\b/],
    ["concert",/\b(?:concert|livemuziek|live muziek|optreden)\b/],["museum",/\b(?:museum|musea|expositie|tentoonstelling)\b/],
    ["food",/\b(?:eten|lunchen|lunch|diner|koken|brunch)\b/],["sport",/\b(?:sporten|sport|hardlopen|padel|tennis|yoga)\b/],
    ["creative",/\b(?:creatief|schilderen|tekenen|breien|knutselen|fotografie)\b/],["film",/\b(?:film|bioscoop|theater)\b/],
  ];
  const matches=categories.filter(([,re])=>positive(text,re));
  intent.category=matches[0]?.[0]??null;
  if(matches.length>1)notes.push("Je noemt meerdere activiteiten. De eerste herkende activiteit is gebruikt; je kunt het voorstel aanpassen.");
  const placeMatches=places.filter(p=>text.includes(p.name.toLowerCase())||text.includes(p.id.replaceAll("-"," "))||(p.id==="groningen-stad"&&/\bgroningen\b/.test(text)));
  intent.placeId=placeMatches[0]?.id??null;
  if(placeMatches.length>1)notes.push("Je noemt meerdere plaatsen. Controleer de gekozen plaats in het voorstel.");
  const range=text.match(/\b(?:van\s+)?(\d{1,2})(?:[:.](\d{2}))?\s*(?:uur\s*)?(?:tot|–|-)\s*(\d{1,2})(?:[:.](\d{2}))?\s*(?:uur)?\b/);
  const rangeIsTime=Boolean(range&&(/\b(?:van|tot|uur)\b|[:.]/.test(range[0])||+range[3]>12));
  const iso=text.match(/\b(20\d{2}-\d{2}-\d{2})\b/),shortCandidate=text.match(/\b(\d{1,2})[/-](\d{1,2})(?:[/-](20\d{2}))?\b/);
  const short=rangeIsTime&&shortCandidate&&range&&shortCandidate.index!>=range.index!&&shortCandidate.index!<range.index!+range[0].length?null:shortCandidate;
  if(iso||short){
    let key=iso?.[1]??`${short?.[3]??today.slice(0,4)}-${short![2].padStart(2,"0")}-${short![1].padStart(2,"0")}`;
    if(!iso&&!short?.[3]&&key<today)key=`${+today.slice(0,4)+1}${key.slice(4)}`;
    if(validDate(key)&&key>=today)intent.date=key;else notes.push("De genoemde datum bestaat niet of ligt in het verleden. Kies zelf een datum.");
  }else if(/\bovermorgen\b/.test(text))intent.date=addDays(today,2);
  else if(/\bmorgen(?:ochtend|middag|avond)?\b/.test(text))intent.date=addDays(today,1);
  else if(/\b(?:vandaag|vanavond|vanmiddag|vanochtend)\b/.test(text))intent.date=today;
  else {
    const weekdays=["zondag","maandag","dinsdag","woensdag","donderdag","vrijdag","zaterdag"];
    const wd=weekdays.findIndex(d=>text.includes(d));const current=new Date(today+"T12:00:00Z").getUTCDay();
    if(wd>=0){let offset=(wd-current+7)%7;if(/\bvolgende\b/.test(text))offset=offset||7;intent.date=addDays(today,offset);}
    else if(/\bweekend\b/.test(text)){intent.date=addDays(today,current===0?0:(6-current+7)%7);intent.dateEnd=addDays(intent.date,current===0?1:2);}
  }
  const exact=text.match(/\b(?:om|vanaf)\s+(\d{1,2})(?:[:.](\d{2}))?\s*(?:uur)?\b/)??text.match(/\b(\d{1,2}):(\d{2})\b/);
  if(range&&rangeIsTime){intent.startTime=validTime(range[1],range[2]);intent.endTime=validTime(range[3],range[4]);}
  else if(exact){intent.startTime=validTime(exact[1],exact[2]);}
  else if(/\b(?:avond|avonds|vanavond)\b|(?:dag|morgen)avond/.test(text)){intent.startTime="18:00";intent.endTime="23:59";}
  else if(/\b(?:middag|middags|vanmiddag)\b|(?:dag|morgen)middag/.test(text)){intent.startTime="12:00";intent.endTime="18:00";}
  else if(/\b(?:ochtend|ochtends|vanochtend)\b|(?:dag|morgen)ochtend/.test(text)){intent.startTime="08:00";intent.endTime="12:00";}
  if(intent.startTime&&intent.endTime&&intent.endTime<=intent.startTime){intent.endTime=null;notes.push("Een eindtijd op de volgende dag moet je zelf in het voorstel controleren.");}
  const numberWords:Record<string,number>={twee:2,drie:3,vier:4,vijf:5,zes:6,zeven:7,acht:8};
  const people=text.match(/\b(?:maximaal|max\.?|met|groep(?:je)? van)\s*(?:z['’]n\s*)?(\d+|twee|drie|vier|vijf|zes|zeven|acht)\s*(?:mensen|personen|deelnemers|man|vrienden)?\b/);
  if(people){const n=numberWords[people[1]]??+people[1];if(n>=2&&n<=8)intent.maxPeople=n;else if(n>8)notes.push("Frendie-plannen hebben maximaal 8 deelnemers. Pas de groepsgrootte aan.");}
  if(/\bklein(?:e)?\s+groep(?:je)?\b/.test(text)&&!intent.maxPeople)intent.maxPeople=4;
  if(/\b(?:tweeën|duo)\b/.test(text))intent.maxPeople=2;
  if(positive(text,/\b(?:rustig|rustige|ontspannen|weinig energie|lage energie)\b/))intent.energy="rustig";
  else if(positive(text,/\b(?:actief|actieve|energiek|sportief|sportieve)\b/))intent.energy="energiek";
  intent.freeOnly=Boolean(positive(text,/\b(?:gratis|kosteloos)\b/))||/\bgeen kosten\b/.test(text);
  const budget=text.match(/(?:€\s*(\d+(?:[.,]\d{1,2})?)|(\d+(?:[.,]\d{1,2})?)\s*euro\b)/);
  if(budget)intent.budgetMax=Number((budget[1]??budget[2]).replace(",","."));
  if(intent.freeOnly)intent.budgetMax=0;
  if(/\b(?:goedkoop|betaalbaar|niet duur)\b/.test(text)&&!budget&&!intent.freeOnly)notes.push("Voor ‘betaalbaar’ is geen bedrag ingevuld. Noem een maximumbedrag voor een harde prijsgrens.");
  const distance=text.match(/\b(\d{1,3})\s*(?:km|kilometer)\b/);if(distance)intent.maxDistanceKm=Math.min(250,+distance[1]);
  intent.firstTimerFriendly=/\b(?:eerste keer|voor het eerst|nieuwkomer|beetje spannend)\b/.test(text);
  if(intent.firstTimerFriendly&&(!intent.maxPeople||intent.maxPeople>5))intent.maxPeople=5;
  return {intent,notes};
}
