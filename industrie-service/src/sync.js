// Gedeelde, persistente state met live-synchronisatie tussen apparaten.
// - De server is de enige bron van waarheid (geen lokale cache of offline-wachtrij).
// - Elke wijziging wordt direct (gedebounced) naar de server gestuurd; lukt dat niet,
//   dan ziet de gebruiker een foutmelding en wordt de serverstand opnieuw geladen.
// - Andere browsers ontvangen wijzigingen direct via Server-Sent Events.
import { useCallback, useEffect, useRef, useState } from "react";

const CLIENT_ID = (globalThis.crypto?.randomUUID?.() || String(Math.random()).slice(2));

// Oude offline-cache van eerdere versies opruimen.
try { localStorage.removeItem("industrie-service:cache:v2"); localStorage.removeItem("industrie-service:wachtrij:v2"); } catch { /* geen opslag */ }

export class SessieVerlopen extends Error {}

async function api(pad, opties = {}) {
  const r = await fetch(pad, { credentials: "same-origin", ...opties, headers: { "Content-Type": "application/json", ...(opties.headers || {}) } });
  if (r.status === 401) { window.dispatchEvent(new Event("cw-sessie-verlopen")); throw new SessieVerlopen("Sessie verlopen"); }
  if (!r.ok) { const d = await r.json().catch(() => ({})); throw new Error(d.fout || `Opslaan mislukt (HTTP ${r.status})`); }
  return r.json();
}

export function useGedeeldeState(startWaarden) {
  const [state, setState] = useState(null);
  const [status, setStatus] = useState("laden");      // laden | live | opslaan | verbinding | fout
  const [fout, setFout] = useState(null);
  const [info, setInfo] = useState({ ai: false, aanwezig: 1, activiteit: [], hoogsteNr: 0 });
  const ref = useRef(null);
  const teVersturen = useRef(new Set());
  const timers = useRef({});
  const bezig = useRef(false);

  const laad = useCallback(async () => {
    try {
      const s = await api("/api/state");
      const nieuw = {};
      const seed = [];
      for (const [naam, start] of Object.entries(startWaarden)) {
        if (s.data[naam] !== undefined) nieuw[naam] = s.data[naam];
        else { nieuw[naam] = start; if (s.seeden) seed.push(naam); }   // eerste start: interne rol vult de demo-data
      }
      ref.current = nieuw;
      setState(nieuw);
      setInfo((o) => ({ ...o, ai: s.ai, aanwezig: s.aanwezig || 1, activiteit: s.activiteit || [], hoogsteNr: s.hoogsteNr || 0 }));
      setStatus("live");
      setFout(null);
      for (const n of seed) teVersturen.current.add(n);
      if (seed.length) verstuur();
    } catch (e) {
      if (e instanceof SessieVerlopen) return;
      setStatus("verbinding");
      setFout("De server is niet bereikbaar. Controleer de verbinding; we proberen het automatisch opnieuw.");
      setTimeout(() => laad(), 4000);
    }
  }, [startWaarden]); // eslint-disable-line react-hooks/exhaustive-deps

  const verstuur = useCallback(async () => {
    if (bezig.current || teVersturen.current.size === 0) return;
    bezig.current = true;
    setStatus("opslaan");
    try {
      while (teVersturen.current.size) {
        const [naam] = teVersturen.current;
        teVersturen.current.delete(naam);
        const r = await api(`/api/state/${naam}`, { method: "PUT", body: JSON.stringify({ data: ref.current[naam], clientId: CLIENT_ID }) });
        if (r.data) { ref.current = { ...ref.current, [naam]: r.data }; setState(ref.current); }
        if (naam === "aanvragen") setInfo((o) => ({ ...o, hoogsteNr: Math.max(o.hoogsteNr || 0, ...(ref.current.aanvragen || []).map((a) => Number(String(a.nr).match(/(\d+)$/)?.[1] || 0))) }));
      }
      setStatus("live");
    } catch (e) {
      teVersturen.current.clear();
      if (e instanceof SessieVerlopen) return;
      setStatus("fout");
      setFout(`Wijziging niet opgeslagen: ${e.message}. De actuele gegevens zijn opnieuw geladen.`);
      await laad();
      setStatus("fout");
    } finally {
      bezig.current = false;
    }
  }, [laad]);

  useEffect(() => { laad(); }, [laad]);

  // Live-updates
  useEffect(() => {
    if (typeof EventSource === "undefined") return undefined;
    let es;
    let herstart;
    let weg = false;
    const verbind = () => {
      es = new EventSource("/api/events");
      es.onopen = () => setStatus((s) => (s === "verbinding" ? "live" : s));
      es.onmessage = (e) => {
        const m = JSON.parse(e.data);
        if (m.type === "collectie" && m.clientId !== CLIENT_ID && ref.current) {
          ref.current = { ...ref.current, [m.naam]: m.data };
          setState(ref.current);
        } else if (m.type === "activiteit") {
          setInfo((o) => ({ ...o, activiteit: [m.item, ...o.activiteit].slice(0, 50), laatsteExtern: m.clientId !== CLIENT_ID ? m.item : o.laatsteExtern }));
        } else if (m.type === "aanwezig") {
          setInfo((o) => ({ ...o, aanwezig: m.aantal }));
        } else if (m.type === "reset") {
          laad();
        }
      };
      es.onerror = () => {
        es.close();
        if (weg) return;
        setStatus((s) => (s === "laden" ? s : "verbinding"));
        clearTimeout(herstart);
        // Na een herverbinding altijd de serverstand ophalen, zodat niets gemist wordt.
        herstart = setTimeout(() => { verbind(); laad(); }, 4000);
      };
    };
    verbind();
    return () => { weg = true; es?.close(); clearTimeout(herstart); };
  }, [laad]);

  const zet = useCallback((naam, update) => {
    const oud = ref.current[naam];
    const nieuw = typeof update === "function" ? update(oud) : update;
    if (nieuw === oud) return;
    ref.current = { ...ref.current, [naam]: nieuw };
    setState(ref.current);
    teVersturen.current.add(naam);
    clearTimeout(timers.current[naam]);
    timers.current[naam] = setTimeout(verstuur, 150);
  }, [verstuur]);

  const meld = useCallback((rol, tekst) => {
    fetch("/api/meld", { method: "POST", credentials: "same-origin", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ rol, tekst, clientId: CLIENT_ID }) }).catch(() => {});
  }, []);

  const reset = useCallback(async () => {
    await api("/api/reset", { method: "POST" });
  }, []);

  return { state, status, fout, wisFout: () => setFout(null), info, zet, meld, reset };
}

/* ---------- Foto's: verkleinen op het toestel en uploaden ---------- */

export async function verkleinFoto(bestand, maxZijde = 1600, kwaliteit = 0.82) {
  const bitmap = await createImageBitmap(bestand).catch(() => null);
  if (!bitmap) return bestand;
  const schaal = Math.min(1, maxZijde / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * schaal);
  canvas.height = Math.round(bitmap.height * schaal);
  canvas.getContext("2d").drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  return new Promise((ok) => canvas.toBlob((b) => ok(b || bestand), "image/jpeg", kwaliteit));
}

export async function uploadFoto(bestand, { bon, soort } = {}) {
  const blob = await verkleinFoto(bestand);
  const r = await fetch(`/api/fotos?bon=${encodeURIComponent(bon || "")}&soort=${encodeURIComponent(soort || "")}`, {
    method: "POST", credentials: "same-origin", headers: { "Content-Type": blob.type || "image/jpeg" }, body: blob,
  });
  if (!r.ok) throw new Error("Foto uploaden mislukt — controleer de verbinding en probeer opnieuw.");
  return (await r.json()).url;
}

export async function aiIntake(tekst) {
  return api("/api/ai/intake", { method: "POST", body: JSON.stringify({ tekst }) });
}

export async function aiRapport(kpis) {
  return api("/api/ai/rapport", { method: "POST", body: JSON.stringify({ kpis }) });
}

/* Werksituatiefoto's en veiligheidsinformatiebladen met controle op de server. */
export async function uploadBijlage(bestand) {
  if (!bestand || bestand.size > 10 * 1024 * 1024) throw new Error('Bestand mag maximaal 10 MB zijn.');
  const toegelaten=['application/pdf','image/jpeg','image/png','image/webp'];
  if(!toegelaten.includes(bestand.type))throw new Error('Gebruik PDF, JPEG, PNG of WebP.');
  const r=await fetch('/api/bijlagen',{method:'POST',headers:{'Content-Type':bestand.type,'X-Bestandsnaam':bestand.name},body:bestand});
  if(!r.ok){const response=await r.json().catch(()=>({}));throw new Error(response.fout||'Upload mislukt.');}
  return r.json();
}
