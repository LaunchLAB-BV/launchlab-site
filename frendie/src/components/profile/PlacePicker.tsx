"use client";

import { useState } from "react";
import { nearestPlace, type Place } from "@/config/pilot";
import { Alert, Button, Field, inputClass } from "@/components/ui";

/**
 * Plaatskeuze. Locatiepermissie wordt ALLEEN gevraagd na klikken op "Gebruik mijn locatie";
 * we bewaren alleen de dichtstbijzijnde plaats uit het pilotgebied, nooit coördinaten.
 */
export function PlacePicker({ places, value, onChange, regionName, id = "place" }: {
  places: Place[]; value: string; onChange: (id: string) => void; regionName: string; id?: string;
}) {
  const [status, setStatus] = useState<"idle" | "busy" | "denied" | "error" | "ok">("idle");
  function useLocation() {
    if (!("geolocation" in navigator)) return setStatus("error");
    setStatus("busy");
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        onChange(nearestPlace(pos.coords.latitude, pos.coords.longitude, places).id);
        setStatus("ok");
      },
      (err) => setStatus(err.code === err.PERMISSION_DENIED ? "denied" : "error"),
      { enableHighAccuracy: false, timeout: 10000, maximumAge: 600000 },
    );
  }
  return (
    <div className="space-y-3">
      <Field id={id} label="Plaats" hint={`Frendie start in ${regionName}. Kies de plaats waar je het liefst afspreekt.`}>
        <select id={id} value={value} onChange={(e) => onChange(e.target.value)} className={inputClass} aria-describedby={`${id}-hint`}>
          <option value="">Kies een plaats…</option>
          {places.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
        </select>
      </Field>
      <Button type="button" variant="ghost" onClick={useLocation} busy={status === "busy"} className="min-h-11">
        📍 Gebruik mijn locatie
      </Button>
      {status === "ok" && <Alert tone="success">We hebben de dichtstbijzijnde plaats gekozen. Je locatie zelf slaan we niet op.</Alert>}
      {status === "denied" && <Alert tone="warning">Je hebt geen toestemming gegeven voor je locatie. Geen probleem: kies hierboven zelf een plaats.</Alert>}
      {status === "error" && <Alert tone="warning">Je locatie kon niet worden bepaald. Kies hierboven zelf een plaats.</Alert>}
    </div>
  );
}
