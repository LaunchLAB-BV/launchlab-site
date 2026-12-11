"use client";
import { usePathname,useRouter,useSearchParams } from "next/navigation";
import { useTransition,useState } from "react";
import { CATEGORIES } from "@/config/catalog";
import type { Place } from "@/config/pilot";
import { dayKey } from "@/lib/format";
import { Button,Spinner } from "@/components/ui";
import { Icon,type IconName } from "@/components/Icons";
const WHEN=[{id:"all",label:"Alle dagen"},{id:"today",label:"Vandaag"},{id:"tomorrow",label:"Morgen"},{id:"weekend",label:"Dit weekend"},{id:"week",label:"Komende 7 dagen"},{id:"date",label:"Kies datum"}];
const RADII=["5","10","25","50","alle"];
const categories:{id:string;label:string;icon:IconName}[]=[{id:"",label:"Alles ontdekken",icon:"compass"},{id:"coffee",label:"Koffie & kletsen",icon:"coffee"},{id:"walk",label:"Lekker buiten",icon:"leaf"},{id:"concert",label:"Muziek",icon:"music"},{id:"food",label:"Samen eten",icon:"food"},{id:"boardgames",label:"Spelletjes",icon:"game"}];
export function Filters({places,defaultPlaceId,defaultRadius}:{places:Place[];defaultPlaceId:string|null;defaultRadius:number}){
 const router=useRouter(),path=usePathname(),sp=useSearchParams();const[pending,start]=useTransition();const[expanded,setExpanded]=useState(false);
 const get=(k:string)=>sp.get(k)??"";
 const update=(patch:Record<string,string|null>)=>{const next=new URLSearchParams(sp.toString());for(const[k,v]of Object.entries(patch)){if(v)next.set(k,v);else next.delete(k);}next.delete("welkom");next.delete("pagina");start(()=>router.replace(`${path}?${next.toString()}`,{scroll:false}));};
 const selectedPlace=get("plaats")||defaultPlaceId||"";
 const when=get("wanneer")||"all",today=dayKey(new Date(),"Europe/Amsterdam");
 const active=["plaats","afstand","wanneer","datum","categorie","vol","sorteer","eerste"].some(k=>sp.get(k));
 return <section aria-label="Filters" aria-busy={pending} className="space-y-4">
  <div className="category-rail" role="group" aria-label="Soort activiteit">{categories.map(c=><button type="button" className="category-chip" aria-pressed={get("categorie")===c.id} key={c.id} onClick={()=>update({categorie:c.id||null})}><Icon name={c.icon} size={19}/>{c.label}</button>)}</div>
  <div className="flex flex-wrap items-center gap-2.5"><label className="filter-control"><Icon name="pin" size={16}/><span className="sr-only">Plaats</span><select value={selectedPlace} onChange={e=>update({plaats:e.target.value||null})}>{!defaultPlaceId&&<option value="">Hele regio</option>}{places.map(p=><option key={p.id} value={p.id}>{p.name}</option>)}</select></label>
   <label className="filter-control"><span className="sr-only">Afstand</span><select value={selectedPlace?get("afstand")||String(defaultRadius):"alle"} disabled={!selectedPlace} title={!selectedPlace?"Kies een plaats om op afstand te filteren":undefined} onChange={e=>update({afstand:e.target.value})}>{RADII.map(r=><option key={r} value={r}>{r==="alle"?"Elke afstand":`Binnen ${r} km`}</option>)}{!RADII.includes(String(defaultRadius))&&<option value={String(defaultRadius)}>Binnen {defaultRadius} km</option>}</select></label>
   <label className="filter-control"><Icon name="calendar" size={16}/><span className="sr-only">Wanneer</span><select value={when} onChange={e=>update({wanneer:e.target.value==="all"?null:e.target.value,datum:e.target.value==="date"?get("datum")||today:null})}>{WHEN.map(w=><option key={w.id} value={w.id}>{w.label}</option>)}</select></label>
   {when==="date"&&<label className="filter-control pr-3"><span className="sr-only">Datum</span><input type="date" className="min-h-11 max-w-[160px] bg-transparent text-sm text-ink" value={get("datum")} min={today} onChange={e=>update({datum:e.target.value})}/></label>}
   <Button type="button" variant="ghost" className="min-h-11 border-line bg-white px-3 text-sm text-ink" aria-expanded={expanded} aria-controls="extra-filters" onClick={()=>setExpanded(!expanded)}><Icon name="filter" size={16}/>Filters</Button>
   <button type="button" className="category-chip !min-h-11 !rounded-xl !px-3 text-sm" aria-pressed={get("eerste")==="ja"} onClick={()=>update({eerste:get("eerste")==="ja"?null:"ja"})}><Icon name="heart" size={17}/>Fijn voor je eerste keer</button>
   {active&&<Button type="button" variant="quiet" className="min-h-11 px-2 text-sm" onClick={()=>start(()=>router.replace(path,{scroll:false}))}>Wissen</Button>}
   {pending&&<Spinner className="size-4 text-petrol-700"/>}
  </div>
  {expanded&&<div id="extra-filters" className="flex flex-wrap items-center gap-3 rounded-2xl border border-line bg-white p-4"><label className="filter-control"><span className="sr-only">Categorie</span><select value={get("categorie")} onChange={e=>update({categorie:e.target.value||null})}><option value="">Alle activiteiten</option>{CATEGORIES.map(c=><option key={c.id} value={c.id}>{c.label}</option>)}</select></label><label className="filter-control"><span className="sr-only">Sorteren</span><select value={get("sorteer")||"aanbevolen"} onChange={e=>update({sorteer:e.target.value==="datum"?"datum":null})}><option value="aanbevolen">Past het best</option><option value="datum">Eerstvolgend</option></select></label><label className="inline-flex min-h-11 items-center gap-2 px-2 text-sm"><input type="checkbox" className="size-4" checked={get("vol")==="ja"} onChange={e=>update({vol:e.target.checked?"ja":null})}/>Toon ook volle plannen</label></div>}
 </section>;
}
