"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { AVAILABILITY, CATEGORIES, GROUP_SIZES, INTERESTS, MUSIC_GENRES } from "@/config/catalog";
import type { Place } from "@/config/pilot";
import { api, ApiError } from "@/lib/client";
import type { OwnProfile } from "@/server/services/profile";
import { Alert, Button, Card, Field, inputClass } from "@/components/ui";
import { AvatarUpload } from "./AvatarUpload";
import { ChipGroup, RadioCards } from "./Chips";
import { PlacePicker } from "./PlacePicker";
import Link from "next/link";

export function ProfileEditor({ profile, places, regionName }: { profile: OwnProfile; places: Place[]; regionName: string }) {
  const router = useRouter();
  const [v, setV] = useState({
    displayName: profile.displayName, placeId: profile.placeId ?? "", bio: profile.bio ?? "", interests: profile.interests,
    musicGenres: profile.musicGenres, artists: profile.musicArtists.join(", "), groupSize: profile.groupSize as string,
    availability: profile.availability, categories: profile.categories, maxDistanceKm: profile.maxDistanceKm,
    preferredEnergy: profile.preferredEnergy ?? "any", maxBudget: profile.maxBudgetCents == null ? "" : String(profile.maxBudgetCents / 100),
  });
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ tone: "success" | "error"; text: string } | null>(null);
  const set = <K extends keyof typeof v>(k: K, val: (typeof v)[K]) => setV((x) => ({ ...x, [k]: val }));

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if(busy)return;
    const budget = v.maxBudget.trim()==="" ? null : Number(v.maxBudget.replace(",","."));
    if(budget!==null&&(!Number.isFinite(budget)||budget<0||budget>1000)){setMsg({tone:"error",text:"Vul een budget van € 0 tot € 1000 in, of laat het veld leeg."});return;}
    setBusy(true);
    setMsg(null);
    try {
      await api("/api/me/profile", { method: "PATCH", json: {
        displayName: v.displayName, placeId: v.placeId, bio: v.bio, interests: v.interests, musicGenres: v.musicGenres,
        musicArtists: v.artists.split(",").map((s) => s.trim()).filter(Boolean).slice(0, 5),
      } });
      await api("/api/me/preferences", { method: "PATCH", json: {
        groupSize: v.groupSize, availability: v.availability, categories: v.categories, maxDistanceKm: Number(v.maxDistanceKm),
        preferredEnergy:v.preferredEnergy,maxBudgetCents:v.maxBudget.trim()===""?null:Math.round(Number(v.maxBudget.replace(",","."))*100),
      } });
      setMsg({ tone: "success", text: "Je profiel is opgeslagen." });
      router.refresh();
    } catch (e) {
      setMsg({ tone: "error", text: (e as ApiError).message });
    } finally {
      setBusy(false);
    }
  }

  return (
    <form method="post" onSubmit={save} className="space-y-5" noValidate>
      <Card className="space-y-5 p-5 sm:p-6">
        <h2 className="text-lg font-bold">Openbaar profiel</h2>
        <AvatarUpload hasAvatar={profile.hasAvatar} />
        <Field id="displayName" label="Naam">
          <input id="displayName" value={v.displayName} onChange={(e) => set("displayName", e.target.value)} maxLength={40} className={inputClass} />
        </Field>
        <PlacePicker places={places} regionName={regionName} value={v.placeId} onChange={(x) => set("placeId", x)} />
        <Field id="bio" label="Korte introductie" optional>
          <textarea id="bio" rows={3} maxLength={300} value={v.bio} onChange={(e) => set("bio", e.target.value)} className={inputClass} />
        </Field>
        <ChipGroup legend="Interesses" name="interests" options={INTERESTS} value={v.interests} onChange={(x) => set("interests", x)} max={15} />
        <ChipGroup legend="Muziekgenres" name="genres" options={MUSIC_GENRES.map((g) => ({ id: g, label: g }))} value={v.musicGenres} onChange={(x) => set("musicGenres", x)} max={8} />
        <Field id="artists" label="Favoriete artiesten" optional hint="Gescheiden door komma's, maximaal 5.">
          <input id="artists" value={v.artists} onChange={(e) => set("artists", e.target.value)} className={inputClass} aria-describedby="artists-hint" />
        </Field>
      </Card>
      <Card className="space-y-5 p-5 sm:p-6">
        <h2 className="text-lg font-bold">Voorkeuren <span className="text-sm font-normal text-muted">(privé, voor betere suggesties)</span></h2>
        <ChipGroup legend="Soort activiteiten" name="categories" options={CATEGORIES.map((c) => ({ id: c.id, label: `${c.emoji} ${c.label}` }))} value={v.categories} onChange={(x) => set("categories", x)} />
        <RadioCards legend="Groepsgrootte" name="groupSize" options={GROUP_SIZES} value={v.groupSize} onChange={(x) => set("groupSize", x)} />
        <ChipGroup legend="Meestal beschikbaar" name="availability" options={AVAILABILITY} value={v.availability} onChange={(x) => set("availability", x)} />
        <p className="rounded-xl bg-petrol-50 p-4 text-sm text-petrol-800">Voor precieze dagen en tijden gebruik je <Link href="/beschikbaarheid" className="font-bold underline">je vrije momenten</Link>. Die blijven privé.</p>
        <Field id="maxDistanceKm" label="Standaard zoekafstand (km)">
          <input id="maxDistanceKm" type="number" min={1} max={200} value={v.maxDistanceKm} onChange={(e) => set("maxDistanceKm", Number(e.target.value))} className={`${inputClass} w-32`} />
        </Field>
        <Field id="preferredEnergy" label="Op welk tempo?">
          <select id="preferredEnergy" className={inputClass} value={v.preferredEnergy} onChange={e=>set("preferredEnergy",e.target.value as typeof v.preferredEnergy)}><option value="any">Maakt me niet uit</option><option value="calm">Liever rustig</option><option value="medium">Gemiddeld actief</option><option value="active">Lekker actief</option></select>
        </Field>
        <Field id="maxBudget" label="Mijn maximale activiteitenbudget (€)" optional hint="Laat leeg voor geen voorkeur. Eigen consumpties kunnen per persoon verschillen.">
          <input id="maxBudget" inputMode="decimal" className={`${inputClass} max-w-48`} value={v.maxBudget} onChange={e=>set("maxBudget",e.target.value)} placeholder="Bijvoorbeeld 15" aria-describedby="maxBudget-hint"/>
        </Field>
      </Card>
      {msg && <Alert tone={msg.tone}>{msg.text}</Alert>}
      <Button type="submit" busy={busy}>Opslaan</Button>
    </form>
  );
}
