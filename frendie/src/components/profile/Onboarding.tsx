"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { AVAILABILITY, CATEGORIES, GROUP_SIZES, INTERESTS, MUSIC_GENRES } from "@/config/catalog";
import type { Place } from "@/config/pilot";
import { api, ApiError } from "@/lib/client";
import { safeReturnPath } from "@/lib/navigation";
import { Alert, Button, Card, Field, inputClass } from "@/components/ui";
import { ChipGroup, RadioCards } from "./Chips";
import { PlacePicker } from "./PlacePicker";
import { AvatarUpload } from "./AvatarUpload";

const STEPS = ["Over jou", "Plaats", "Interesses", "Voorkeuren", "Afronden"];

export function Onboarding({ places, regionName, emailVerified, next: returnTo }: { places: Place[]; regionName: string; emailVerified: boolean; next?: string | null }) {
  const router = useRouter();
  const [step, setStep] = useState(0);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [pendingAvatar, setPendingAvatar] = useState<File | null>(null);
  const [profileSaved, setProfileSaved] = useState(false);
  const [photoError, setPhotoError] = useState<string | null>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => { if (step > 0) heading.current?.focus(); }, [step]);
  const [d, setD] = useState({
    displayName: "", ageConfirmed: false, placeId: "", interests: [] as string[], musicGenres: [] as string[], artists: "",
    groupSize: "any", availability: [] as string[], categories: [] as string[], bio: "",
  });
  const set = <K extends keyof typeof d>(k: K, v: (typeof d)[K]) => setD((x) => ({ ...x, [k]: v }));

  function next() {
    if (busy) return;
    setErr(null);
    if (step === 0) {
      if (!d.displayName.trim()) { document.getElementById("displayName")?.focus(); return setErr("Vul een voornaam of schermnaam in."); }
      if (!d.ageConfirmed) return setErr("Frendie is voor mensen van 18 jaar en ouder. Bevestig dat je 18+ bent om verder te gaan.");
    }
    if (step === 1 && !d.placeId) { document.getElementById("place")?.focus(); return setErr("Kies een plaats, of gebruik je locatie."); }
    setStep((s) => Math.min(s + 1, STEPS.length - 1));
    window.scrollTo({ top: 0 });
  }

  async function finish() {
    if (busy) return;
    setBusy(true);
    setErr(null);
    setPhotoError(null);
    try {
      if (!profileSaved) await api("/api/me/onboarding", {
        method: "POST",
        json: {
          displayName: d.displayName, ageConfirmed: d.ageConfirmed, placeId: d.placeId, interests: d.interests,
          musicGenres: d.musicGenres, musicArtists: d.artists.split(",").map((s) => s.trim()).filter(Boolean).slice(0, 5),
          groupSize: d.groupSize, availability: d.availability, categories: d.categories, bio: d.bio || null,
        },
      });
      setProfileSaved(true);
      if (pendingAvatar) {
        const fd = new FormData();
        fd.append("photo", pendingAvatar);
        try {
          await api("/api/me/avatar", { method: "POST", body: fd });
          setPendingAvatar(null);
        } catch (e) {
          setPhotoError((e as ApiError).message || "Je foto kon niet worden opgeslagen.");
          setBusy(false);
          return;
        }
      }
      goToPlans();
    } catch (e) {
      setErr((e as ApiError).message);
      setBusy(false);
    }
  }

  function goToPlans() {
    router.replace(safeReturnPath(returnTo, "/voor-jou?welkom=1"));
    router.refresh();
  }

  return (
    <Card className="overflow-hidden p-6 sm:p-8">
      <div className="mb-7 border-b border-line pb-6">
        <div className="mb-4 flex items-center justify-between gap-3 text-sm font-semibold"><span className="text-petrol-700">Jouw Frendie-profiel</span><span className="text-muted">{step + 1} van {STEPS.length}</span></div>
        <div aria-label={`Stap ${step + 1} van ${STEPS.length}: ${STEPS[step]}`} className="flex gap-2">
          {STEPS.map((s, i) => <span key={s} className={`h-1.5 flex-1 rounded-full transition-colors ${i <= step ? "bg-petrol-700" : "bg-sand"}`} />)}
        </div>
        <p className="mt-3 text-sm text-muted">{STEPS[step]}</p>
      </div>

      {step === 0 && (
        <div className="mt-4 space-y-5">
          <h1 ref={heading} tabIndex={-1} className="text-3xl font-bold tracking-tight">Leuk dat je er bent!</h1>
          <p className="leading-relaxed text-muted">Een paar dingen over jou. Zo vind je straks makkelijker mensen en plannen die bij je passen.</p>
          <Field id="displayName" label="Hoe mogen anderen je noemen?" hint="Je voornaam of een schermnaam. Je achternaam is niet nodig.">
            <input id="displayName" value={d.displayName} onChange={(e) => set("displayName", e.target.value)} maxLength={40} autoComplete="given-name" className={inputClass} aria-describedby="displayName-hint" />
          </Field>
          <label className="flex items-start gap-3 rounded-xl border border-line bg-paper p-4">
            <input type="checkbox" checked={d.ageConfirmed} onChange={(e) => set("ageConfirmed", e.target.checked)} className="mt-1 size-5 accent-petrol-700" />
            <span>
              <span className="font-semibold">Ik ben 18 jaar of ouder</span>
              <span className="block text-sm text-muted">Dit is een eigen verklaring, geen identiteitscontrole.</span>
            </span>
          </label>
          <Alert tone="info" title="Frendie is alleen voor vriendschap">
            Geen dating of romantische benadering. Zo voelt iedereen zich welkom. Lees de <Link href="/regels" target="_blank" className="font-semibold underline">communityregels</Link>.
          </Alert>
        </div>
      )}

      {step === 1 && (
        <div className="mt-4 space-y-5">
          <h1 ref={heading} tabIndex={-1} className="text-3xl font-bold tracking-tight">Leuke mensen, dichtbij.</h1>
          <p className="text-muted">Waar wil je afspreken?</p>
          <PlacePicker places={places} regionName={regionName} value={d.placeId} onChange={(v) => set("placeId", v)} />
        </div>
      )}

      {step === 2 && (
        <div className="mt-4 space-y-6">
          <h1 ref={heading} tabIndex={-1} className="text-3xl font-bold tracking-tight">Waar word jij blij van?</h1>
          <p className="text-muted">Van dezelfde muziek houden is al een mooi begin.</p>
          <ChipGroup legend="Interesses" name="interests" hint="Kies er een paar; je kunt dit later aanpassen." options={INTERESTS} value={d.interests} onChange={(v) => set("interests", v)} max={15} />
          <ChipGroup legend="Muziek (optioneel)" name="genres" options={MUSIC_GENRES.map((g) => ({ id: g, label: g }))} value={d.musicGenres} onChange={(v) => set("musicGenres", v)} max={8} />
          <Field id="artists" label="Favoriete artiesten" optional hint="Gescheiden door komma's, maximaal 5.">
            <input id="artists" value={d.artists} onChange={(e) => set("artists", e.target.value)} className={inputClass} aria-describedby="artists-hint" />
          </Field>
        </div>
      )}

      {step === 3 && (
        <div className="mt-4 space-y-6">
          <h1 ref={heading} tabIndex={-1} className="text-3xl font-bold tracking-tight">Wat gaan we doen?</h1>
          <p className="text-muted">Rustig bijkletsen of samen op pad: kies wat bij jou past.</p>
          <ChipGroup legend="Soort activiteiten" name="categories" options={CATEGORIES.map((c) => ({ id: c.id, label: `${c.emoji} ${c.label}` }))} value={d.categories} onChange={(v) => set("categories", v)} />
          <RadioCards legend="Groepsgrootte" name="groupSize" options={GROUP_SIZES} value={d.groupSize} onChange={(v) => set("groupSize", v)} />
          <ChipGroup legend="Wanneer kun je meestal? (optioneel)" name="availability" options={AVAILABILITY} value={d.availability} onChange={(v) => set("availability", v)} />
        </div>
      )}

      {step === 4 && (
        <div className="mt-4 space-y-6">
          <h1 ref={heading} tabIndex={-1} className="text-3xl font-bold tracking-tight">Laat iets van jezelf zien.</h1>
          <Field id="bio" label="Korte introductie" optional hint="Bijvoorbeeld wat je graag doet of waarom je op Frendie zit. Max. 300 tekens.">
            <textarea id="bio" value={d.bio} onChange={(e) => set("bio", e.target.value)} readOnly={profileSaved} maxLength={300} rows={3} className={inputClass} aria-describedby="bio-hint" />
          </Field>
          <AvatarUpload hasAvatar={false} deferred pendingFile={pendingAvatar} onPendingFileChange={setPendingAvatar} />
          {!emailVerified && (
            <Alert tone="warning" title="Bevestig je e-mailadres">
              We hebben je een mail gestuurd. Na bevestiging kun je meedoen aan plannen en ze zelf maken.
            </Alert>
          )}
        </div>
      )}

      {err && <Alert tone="error" className="mt-5">{err}</Alert>}
      {photoError && <Alert tone="warning" title="Je profiel is klaar; je foto nog niet" className="mt-5"><p>{photoError} Probeer het nog een keer of voeg je foto later toe via je profiel.</p><Button type="button" variant="quiet" className="mt-2" onClick={goToPlans}>Doorgaan zonder foto</Button></Alert>}

      <div className="mt-8 flex flex-wrap items-center gap-3">
        {step > 0 && !profileSaved && <Button variant="quiet" type="button" disabled={busy} onClick={() => { setErr(null); setStep((s) => s - 1); }}>Terug</Button>}
        <div className="ml-auto flex gap-3">
          {(step === 2 || step === 3) && <Button variant="ghost" type="button" onClick={() => setStep((s) => s + 1)}>Overslaan</Button>}
          {step < STEPS.length - 1 ? (
            <Button type="button" onClick={next}>Volgende</Button>
          ) : (
            <Button type="button" onClick={finish} busy={busy}>{photoError ? "Foto opnieuw opslaan" : "Naar de plannen"}</Button>
          )}
        </div>
      </div>
    </Card>
  );
}
