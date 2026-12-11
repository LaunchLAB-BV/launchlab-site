"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { CATEGORIES, ENERGY, INTERESTS, MUSIC_GENRES, PLAN_LIMITS } from "@/config/catalog";
import type { Place } from "@/config/pilot";
import { api, ApiError } from "@/lib/client";
import { dayKey } from "@/lib/format";
import { Alert, Button, Card, Field, describedBy, inputClass } from "@/components/ui";
import { ChipGroup, RadioCards } from "@/components/profile/Chips";
import {Icon} from "@/components/Icons";

export type PlanFormValues = {
  title: string; description: string; category: string; tags: string[]; date: string; startTime: string; endTime: string;
  placeId: string; areaLabel: string; meetingPoint: string; practicalInfo: string; capacity: number;
  costType: "free" | "own" | "amount"; costAmount: string; energyLevel: "calm" | "medium" | "active";
  firstTimerFriendly?: boolean; welcomeText?: string; hostCommitment?: boolean; circleId?: string|null; visibility?: "public"|"circle";
};

const TAGS = [...INTERESTS.map((i) => ({ id: i.id, label: i.label })), ...MUSIC_GENRES.map((g) => ({ id: g, label: g }))];

export function PlanForm({ places, initial, planId, isDraft, participantCount = 1 }: {
  places: Place[]; initial: PlanFormValues; planId?: string; isDraft?: boolean; participantCount?: number;
}) {
  const router = useRouter();
  const [v, setV] = useState<PlanFormValues>({firstTimerFriendly:false,welcomeText:"",hostCommitment:false,circleId:null,visibility:"public",...initial});
  const [proposalLoaded,setProposalLoaded]=useState(false);
  const [busy, setBusy] = useState<null | "publish" | "draft">(null);
  const [err, setErr] = useState<ApiError | null>(null);
  const [checkedAfterUncertainSave, setCheckedAfterUncertainSave] = useState(false);
  const needsSaveCheck = !planId && Boolean(err?.outcomeUnknown) && !checkedAfterUncertainSave;
  const set = <K extends keyof PlanFormValues>(k: K, val: PlanFormValues[K]) => setV((x) => ({ ...x, [k]: val }));
  const fe = err?.fields ?? {};
  const editingPublished = Boolean(planId) && !isDraft;
  const minCap = Math.max(PLAN_LIMITS.minCapacity, participantCount);
  useEffect(()=>{
    if(planId)return;
    const params=new URLSearchParams(window.location.search);
    const circle=params.get("kring");
    if(circle)setV(x=>({...x,circleId:circle,visibility:"circle"}));
    if(params.get("voorstel")!=="1")return;
    try{
      const raw=sessionStorage.getItem("frendie.plan-draft");if(!raw)return;
      const draft=JSON.parse(raw);const patch:Record<string,unknown>={};
      for(const key of ["title","description","category","date","startTime","endTime","placeId","areaLabel","meetingPoint","practicalInfo","costType","costAmount","energyLevel","welcomeText","circleId","visibility"]){if(typeof draft[key]==="string")patch[key]=draft[key];}
      if(Array.isArray(draft.tags))patch.tags=draft.tags.filter((t:unknown)=>typeof t==="string").slice(0,6);
      if(Number.isInteger(draft.capacity)&&draft.capacity>=2&&draft.capacity<=8)patch.capacity=draft.capacity;
      if(typeof draft.firstTimerFriendly==="boolean")patch.firstTimerFriendly=draft.firstTimerFriendly;
      setV(x=>({...x,...patch,hostCommitment:false}));setProposalLoaded(true);sessionStorage.removeItem("frendie.plan-draft");
    }catch{/* An unavailable draft should not prevent a normal new plan. */}
  },[planId]);
  function template(kind:"coffee"|"walk"|"boardgames"){
    const presets={coffee:{title:"Koffie met nieuwe mensen",description:"Een ontspannen kop koffie en tijd om elkaar te leren kennen. Kom gerust alleen; we beginnen met een kort voorstelrondje.",costType:"own" as const,capacity:4,tags:["coffee"]},walk:{title:"Een ontspannen rondje samen",description:"Een rustige wandeling van ongeveer een uur. We wachten bij het startpunt op elkaar en lopen op een tempo waarbij we kunnen praten.",costType:"free" as const,capacity:4,tags:["nature"]},boardgames:{title:"Spelletjesavond voor beginners",description:"Samen een toegankelijk bordspel doen. Je hoeft de regels niet te kennen; die leggen we eerst rustig uit. Iedereen is welkom.",costType:"free" as const,capacity:5,tags:["boardgames"]}};
    setV(x=>({...x,...presets[kind],category:kind,energyLevel:"calm",firstTimerFriendly:false,hostCommitment:false,welcomeText:"Ik ontvang iedereen persoonlijk. Het eerste kwartier stellen we ons rustig voor en leg ik uit wat we gaan doen."}));
  }

  async function submit(publish: boolean) {
    if (busy || needsSaveCheck) return;
    setBusy(publish ? "publish" : "draft");
    setErr(null);
    setCheckedAfterUncertainSave(false);
    const payload = { ...v, publish, timezone: "Europe/Amsterdam", capacity: Number(v.capacity) };
    try {
      const res = planId
        ? await api<{ id: string }>(`/api/plans/${planId}`, { method: "PATCH", json: payload })
        : await api<{ id: string }>("/api/plans", { method: "POST", json: payload });
      if (!res?.id || !/^[0-9a-f-]{36}$/i.test(res.id)) throw new ApiError(200, "invalid_response", "We hebben geen bevestiging van je opgeslagen plan ontvangen.", undefined, true);
      router.push(`/plannen/${res.id}${planId ? "?bijgewerkt=1" : publish ? "?nieuw=1" : "?concept=1"}`);
      router.refresh();
    } catch (e) {
      setErr(e instanceof ApiError ? e : new ApiError(0, "unknown", "We konden het opslaan niet bevestigen.", undefined, true));
      setBusy(null);
      requestAnimationFrame(() => {
        const key = Object.keys((e as ApiError).fields ?? {})[0];
        const field = key ? document.getElementById(key) : null;
        if (field) { const details = field.closest("details"); if (details) details.open = true; field.focus(); }
        else document.getElementById("form-error")?.focus();
      });
    }
  }

  const today = dayKey(new Date(), "Europe/Amsterdam");
  return (
    <form method="post" onSubmit={(e) => { e.preventDefault(); submit(true); }} noValidate className="space-y-5">
      {proposalLoaded&&<Alert tone="success" title="Je voorstel staat klaar">Controleer de datum, ontmoetingsplek en kosten. Er is nog niets gepubliceerd.</Alert>}
      {!planId&&<Card className="p-5 sm:p-6"><p className="text-sm font-bold">Begin met een klein idee</p><p className="mt-1 mb-4 text-sm text-muted">Kies een startpunt en maak het jouw plan.</p><div className="flex flex-wrap gap-2"><Button type="button" variant="ghost" className="min-h-11 px-4 text-sm" onClick={()=>template("coffee")}><Icon name="coffee" size={17}/>Koffie</Button><Button type="button" variant="ghost" className="min-h-11 px-4 text-sm" onClick={()=>template("walk")}><Icon name="leaf" size={17}/>Wandelen</Button><Button type="button" variant="ghost" className="min-h-11 px-4 text-sm" onClick={()=>template("boardgames")}><Icon name="game" size={17}/>Spelletjes</Button></div></Card>}
      {v.circleId&&<Card className="space-y-3 p-5"><h2 className="font-bold">Een vervolg voor je kring</h2><RadioCards legend="Wie kan aansluiten?" name="visibility" value={v.visibility??"circle"} onChange={value=>set("visibility",value as "public"|"circle")} options={[{id:"circle",label:"Alleen leden van onze kring"},{id:"public",label:"Ook nieuwe mensen zijn welkom"}]}/><p className="text-sm text-muted">Bij een openbaar plan kunnen anderen meedoen. Ze worden niet automatisch lid van jullie privékring.</p></Card>}
      <div className="flex items-center gap-3 rounded-2xl bg-petrol-50 px-5 py-4 text-petrol-800">
        <svg className="size-6 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden><path d="m12 3 2.5 6.5L21 12l-6.5 2.5L12 21l-2.5-6.5L3 12l6.5-2.5Z" /></svg>
        <p className="text-sm leading-relaxed"><strong>Het hoeft niet groots.</strong> Een koffie, wandeling of spelletje is al een goed plan.</p>
      </div>
      <Card className="space-y-5 p-5 sm:p-8">
        <div className="border-b border-line pb-4"><h2 className="text-xl font-bold tracking-tight">Wat ga je doen?</h2><p className="mt-1 text-sm text-muted">Maak anderen enthousiast over jouw idee.</p></div>
        <Field id="title" label="Titel" hint="Kort en concreet, bijvoorbeeld ‘Koffie en een rondje door het park’." error={fe.title}>
          <input id="title" value={v.title} onChange={(e) => set("title", e.target.value)} maxLength={80} placeholder="Bijvoorbeeld: koffie & een rondje door het park" className={inputClass}
            aria-invalid={Boolean(fe.title)} aria-describedby={describedBy("title", "x", fe.title)} />
        </Field>
        <Field id="category" label="Soort activiteit" error={fe.category}>
          <select id="category" value={v.category} onChange={(e) => set("category", e.target.value)} className={inputClass} aria-invalid={Boolean(fe.category)} aria-describedby={describedBy("category", undefined, fe.category)}>
            <option value="">Kies een activiteit…</option>
            {CATEGORIES.map((c) => <option key={c.id} value={c.id}>{c.emoji} {c.label}</option>)}
          </select>
        </Field>
        <Field id="description" label="Omschrijving" hint="Wat gaan jullie doen, en voor wie is het leuk? Een uitnodigende toon helpt." error={fe.description}>
          <textarea id="description" rows={4} value={v.description} onChange={(e) => set("description", e.target.value)} maxLength={1000} className={inputClass}
            aria-invalid={Boolean(fe.description)} aria-describedby={describedBy("description", "x", fe.description)} />
        </Field>
        <details open={initial.tags.length > 0} className="rounded-2xl border border-line bg-paper p-4">
          <summary className="cursor-pointer text-sm font-bold text-petrol-700">Interesses toevoegen <span className="font-normal text-muted">· {v.tags.length ? `${v.tags.length} gekozen` : "optioneel"}</span></summary>
          <div className="pt-4"><ChipGroup legend="Interesses (max. 6)" name="tags" hint="Helpt mensen met dezelfde interesses je plan te vinden." options={TAGS} value={v.tags} onChange={(t) => set("tags", t)} max={6} /></div>
        </details>
      </Card>

      <Card className="space-y-5 p-5 sm:p-8">
        <div className="border-b border-line pb-4"><h2 className="text-xl font-bold tracking-tight">Wanneer spreken we af?</h2><p className="mt-1 text-sm text-muted">Een moment om naar uit te kijken.</p></div>
        {editingPublished && <Alert tone="info">Wijzig je de tijd of de ontmoetingsplek, dan krijgen deelnemers een melding.</Alert>}
        <div className="grid gap-4 sm:grid-cols-3">
          <Field id="date" label="Datum" error={fe.date}>
            <input id="date" type="date" min={today} value={v.date} onChange={(e) => set("date", e.target.value)} className={inputClass} aria-invalid={Boolean(fe.date)} aria-describedby={describedBy("date", undefined, fe.date)} />
          </Field>
          <Field id="startTime" label="Begintijd" error={fe.startTime}>
            <input id="startTime" type="time" step={300} value={v.startTime} onChange={(e) => set("startTime", e.target.value)} className={inputClass} aria-invalid={Boolean(fe.startTime)} aria-describedby={describedBy("startTime", undefined, fe.startTime)} />
          </Field>
          <Field id="endTime" label="Eindtijd" error={fe.endTime}>
            <input id="endTime" type="time" step={300} value={v.endTime} onChange={(e) => set("endTime", e.target.value)} className={inputClass} aria-invalid={Boolean(fe.endTime)} aria-describedby={describedBy("endTime", undefined, fe.endTime)} />
          </Field>
        </div>
        <p className="text-sm text-muted">Tijden in Nederlandse tijd (Europe/Amsterdam). Aanmelden sluit bij de begintijd.</p>
      </Card>

      <Card className="space-y-5 p-5 sm:p-8">
        <div className="border-b border-line pb-4"><h2 className="text-xl font-bold tracking-tight">Kies jullie plek.</h2><p className="mt-1 text-sm text-muted">Een fijne, openbare plek waar iedereen zich welkom voelt.</p></div>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field id="placeId" label="Plaats" error={fe.placeId}>
            <select id="placeId" value={v.placeId} onChange={(e) => set("placeId", e.target.value)} className={inputClass} aria-invalid={Boolean(fe.placeId)} aria-describedby={describedBy("placeId", undefined, fe.placeId)}>
              <option value="">Kies een plaats…</option>
              {places.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
            </select>
          </Field>
          <Field id="areaLabel" label="Buurt of gebied" optional hint="Zichtbaar voor iedereen." error={fe.areaLabel}>
            <input id="areaLabel" value={v.areaLabel} onChange={(e) => set("areaLabel", e.target.value)} maxLength={60} className={inputClass} aria-invalid={Boolean(fe.areaLabel)} aria-describedby={describedBy("areaLabel", "x", fe.areaLabel)} />
          </Field>
        </div>
        <Field id="meetingPoint" label="Exacte ontmoetingsplek" hint={editingPublished ? "Kies een openbare plek. Alleen mensen die meedoen zien dit." : "Mag in een concept nog leeg blijven. Vul vóór publiceren een openbare plek in; alleen deelnemers zien die."} error={fe.meetingPoint}>
          <input id="meetingPoint" value={v.meetingPoint} onChange={(e) => set("meetingPoint", e.target.value)} maxLength={200} className={inputClass}
            aria-invalid={Boolean(fe.meetingPoint)} aria-describedby={describedBy("meetingPoint", "x", fe.meetingPoint)} placeholder="Bijv. ingang van het station, bij de fietsenstalling" />
        </Field>
        <Field id="practicalInfo" label="Praktische informatie" optional hint="Bijv. ‘ik draag een groene jas’. Alleen voor deelnemers.">
          <textarea id="practicalInfo" rows={2} value={v.practicalInfo} onChange={(e) => set("practicalInfo", e.target.value)} maxLength={500} className={inputClass} aria-describedby="practicalInfo-hint" />
        </Field>
      </Card>

      <Card className="space-y-5 p-5 sm:p-8">
        <div className="border-b border-line pb-4"><h2 className="text-xl font-bold tracking-tight">Wie schuift er aan?</h2><p className="mt-1 text-sm text-muted">Kleine groepen, alle ruimte om elkaar te leren kennen.</p></div>
        <Field id="capacity" label="Aantal personen, inclusief jezelf" hint={participantCount > 1 ? `Er doen al ${participantCount} mensen mee; lager kan niet.` : "Tussen 2 en 8. Met z'n tweeën kan ook."} error={fe.capacity}>
          <div className="flex items-center gap-3">
            <Button type="button" variant="ghost" className="size-12 !px-0" disabled={v.capacity <= minCap} aria-label="Eén persoon minder" onClick={() => set("capacity", Math.max(minCap, v.capacity - 1))}>−</Button>
            <input id="capacity" type="number" inputMode="numeric" min={minCap} max={8} value={v.capacity}
              onChange={(e) => set("capacity", Number(e.target.value))} className={`${inputClass} w-24 text-center`} aria-invalid={Boolean(fe.capacity)} aria-describedby={describedBy("capacity", "x", fe.capacity)} />
            <Button type="button" variant="ghost" className="size-12 !px-0" disabled={v.capacity >= 8} aria-label="Eén persoon meer" onClick={() => set("capacity", Math.min(8, v.capacity + 1))}>+</Button>
          </div>
        </Field>
        <RadioCards legend="Kosten" name="costType" value={v.costType} onChange={(c) => set("costType", c as PlanFormValues["costType"])}
          options={[{ id: "free", label: "Gratis" }, { id: "own", label: "Eigen consumpties" }, { id: "amount", label: "Vast bedrag per persoon" }]} />
        {v.costType === "amount" && (
          <Field id="costAmount" label="Bedrag per persoon (€)" error={fe.costAmount}>
            <input id="costAmount" inputMode="decimal" value={v.costAmount} onChange={(e) => set("costAmount", e.target.value)} className={`${inputClass} w-40`} placeholder="12,50" aria-invalid={Boolean(fe.costAmount)} aria-describedby={describedBy("costAmount", undefined, fe.costAmount)} />
          </Field>
        )}
        <RadioCards legend="Energieniveau" name="energy" value={v.energyLevel} onChange={(c) => set("energyLevel", c as PlanFormValues["energyLevel"])} options={ENERGY} />
      </Card>
      <Card className="space-y-5 p-5 sm:p-8"><div className="flex items-start gap-3"><span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-ember-50 text-ember-600"><Icon name="heart" size={22}/></span><div><h2 className="text-xl font-bold tracking-tight">Een fijne eerste keer.</h2><p className="mt-1 text-sm text-muted">Help iemand die voor het eerst met onbekenden afspreekt.</p></div></div><label className="flex cursor-pointer items-start gap-3 rounded-xl border border-line p-4"><input type="checkbox" checked={Boolean(v.firstTimerFriendly)} className="mt-1 size-5 shrink-0" onChange={e=>set("firstTimerFriendly",e.target.checked)}/><span><span className="block font-semibold">Geschikt voor je eerste Frendie-plan</span><span className="mt-1 block text-sm text-muted">Maximaal 5 mensen, een openbare plek en een persoonlijke ontvangst.</span></span></label>{v.firstTimerFriendly&&<><Field id="welcomeText" label="Hoe verloopt het eerste kwartier?" hint="Wat gebeurt er als iemand aankomt? Vertel hoe je iedereen ontvangt en op weg helpt." error={fe.welcomeText}><textarea id="welcomeText" rows={3} maxLength={400} className={inputClass} value={v.welcomeText??""} onChange={e=>set("welcomeText",e.target.value)} aria-invalid={Boolean(fe.welcomeText)} aria-describedby={describedBy("welcomeText","x",fe.welcomeText)}/></Field><label className="flex items-start gap-3 rounded-xl bg-petrol-50 p-4 text-petrol-800"><input id="hostCommitment" type="checkbox" aria-invalid={Boolean(fe.hostCommitment)} checked={Boolean(v.hostCommitment)} onChange={e=>set("hostCommitment",e.target.checked)} className="mt-1 size-5 shrink-0"/><span className="text-sm leading-relaxed">Ik ontvang iedereen persoonlijk, kies een openbare plek, houd de groep klein en zorg dat nieuwkomers kunnen aanhaken.</span></label>{v.capacity>5&&<Alert tone="warning">Verlaag de groepsgrootte tot maximaal 5 om dit plan het label ‘Fijn voor je eerste keer’ te geven.</Alert>}{fe.hostCommitment&&<Alert tone="error">{fe.hostCommitment}</Alert>}</>}</Card>

      {err && (
        <div id="form-error" tabIndex={-1}>
          <Alert tone={err.outcomeUnknown ? "warning" : "error"} title={err.outcomeUnknown ? "Controleer of je plan is opgeslagen" : "Het plan is nog niet opgeslagen"}>
            <p>{err.message}</p>
            {err.outcomeUnknown && <>
              <p className="mt-2">Je plan kan al zijn opgeslagen. Controleer het eerst voordat je opnieuw op opslaan drukt. Je ingevulde tekst blijft in dit tabblad staan.</p>
              <Link href={planId ? `/plannen/${planId}` : "/mijn-plannen"} target="_blank" rel="noopener noreferrer" className="mt-2 inline-flex min-h-11 items-center font-bold underline">{planId ? "Controleer dit plan" : "Controleer Mijn plannen"} (nieuw tabblad)</Link>
              {!planId && <label className="mt-2 flex cursor-pointer items-start gap-3">
                <input type="checkbox" checked={checkedAfterUncertainSave} onChange={(e) => setCheckedAfterUncertainSave(e.target.checked)} className="mt-0.5 size-5 shrink-0" />
                <span>Ik heb gecontroleerd: dit plan staat er nog niet. Ik wil het opnieuw opslaan.</span>
              </label>}
            </>}
          </Alert>
        </div>
      )}
      <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-line bg-white p-4 sm:p-5">
        <Button type="submit" busy={busy === "publish"} disabled={busy !== null || needsSaveCheck}>
          {planId ? (isDraft ? "Publiceren" : "Wijzigingen opslaan") : "Plan publiceren"}
        </Button>
        {(!planId || isDraft) && (
          <Button type="button" variant="ghost" busy={busy === "draft"} disabled={busy !== null || needsSaveCheck} onClick={() => submit(false)}>
            Opslaan als concept
          </Button>
        )}
      </div>
    </form>
  );
}
