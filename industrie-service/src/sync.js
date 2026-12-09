// Gedeelde, persistente state met live-synchronisatie tussen apparaten.
// - Elke collectie wordt bij wijziging (gedebounced) naar de server gestuurd.
// - Andere browsers ontvangen wijzigingen direct via Server-Sent Events.
// - Zonder verbinding blijft alles werken: wijzigingen staan in een wachtrij + localStorage
//   en gaan alsnog door zodra de verbinding terug is (echte offline-modus voor de ploeg).
import { useCallback, useEffect, useRef, useState } from "react";

const CLIENT_ID = (globalThis.crypto?.randomUUID?.() || String(Math.random()).slice(2));
const CACHE_SLEUTEL = "industrie-service:cache:v2";
const WACHTRIJ_SLEUTEL = "industrie-service:wachtrij:v2";

function leesLokaal(sleutel) {
  try { return JSON.parse(localStorage.getItem(sleutel) || "null"); } catch { return null; }
}
function schrijfLokaal(sleutel, waarde) {
  try { localStorage.setItem(sleutel, JSON.stringify(waarde)); } catch { /* quota: negeren */ }
}

async function api(pad, opties = {}) {
  const r = await fetch(pad, { ...opties, headers: { "Content-Type": "application/json", ...(opties.headers || {}) } });
  if (!r.ok) throw new Error(`${r.status} ${await r.text().catch(() => "")}`);
  return r.json();
}

export function useGedeeldeState(startWaarden) {
  const [state, setState] = useState(null);
  const [status, setStatus] = useState("laden");      // laden | online | offline | synchroniseren
  const [info, setInfo] = useState({ ai: false, aanwezig: 1, activiteit: [] });
  const ref = useRef(null);
  const wachtrij = useRef(new Set(leesLokaal(WACHTRIJ_SLEUTEL) || []));
  const timers = useRef({});
  const bezig = useRef(false);
  const pauze = useRef(false);   // "offline simuleren": wijzigingen blijven in de wachtrij

  const bewaarCache = () => {
    schrijfLokaal(CACHE_SLEUTEL, ref.current);
    schrijfLokaal(WACHTRIJ_SLEUTEL, [...wachtrij.current]);
  };

  const spoel = useCallback(async () => {
    if (pauze.current) { setStatus("offline"); return; }
    if (bezig.current || wachtrij.current.size === 0) { if (!bezig.current) setStatus((s) => (s === "laden" ? s : "online")); return; }
    bezig.current = true;
    setStatus("synchroniseren");
    try {
      for (const naam of [...wachtrij.current]) {
        await api(`/api/state/${naam}`, { method: "PUT", body: JSON.stringify({ data: ref.current[naam], clientId: CLIENT_ID }) });
        wachtrij.current.delete(naam);
      }
      setStatus("online");
    } catch {
      setStatus("offline");
    } finally {
      bezig.current = false;
      bewaarCache();
    }
  }, []);

  const laad = useCallback(async () => {
    try {
      const s = await api("/api/state");
      const lokaal = leesLokaal(CACHE_SLEUTEL) || {};
      const nieuw = {};
      for (const [naam, start] of Object.entries(startWaarden)) {
        if (wachtrij.current.has(naam) && lokaal[naam] !== undefined) nieuw[naam] = lokaal[naam];   // offline wijziging wint
        else if (s.data[naam] !== undefined) nieuw[naam] = s.data[naam];
        else { nieuw[naam] = start; wachtrij.current.add(naam); }                                    // eerste start: seed
      }
      ref.current = nieuw;
      setState(nieuw);
      setInfo((o) => ({ ...o, ai: s.ai, aanwezig: s.aanwezig || 1, activiteit: s.activiteit || [] }));
      setStatus("online");
      bewaarCache();
      spoel();
    } catch {
      // Server onbereikbaar: draai op de lokale cache (of de startdata)
      const lokaal = leesLokaal(CACHE_SLEUTEL) || {};
      const nieuw = {};
      for (const [naam, start] of Object.entries(startWaarden)) nieuw[naam] = lokaal[naam] ?? start;
      ref.current = nieuw;
      setState(nieuw);
      setStatus("offline");
    }
  }, [startWaarden, spoel]);

  useEffect(() => { laad(); }, [laad]);

  // Live-updates
  useEffect(() => {
    if (typeof EventSource === "undefined") return undefined;
    let es;
    let herstart;
    const verbind = () => {
      es = new EventSource("/api/events");
      es.onopen = () => { spoel(); };
      es.onmessage = (e) => {
        const m = JSON.parse(e.data);
        if (pauze.current) return;
        if (m.type === "collectie" && m.clientId !== CLIENT_ID && ref.current && !wachtrij.current.has(m.naam)) {
          ref.current = { ...ref.current, [m.naam]: m.data };
          setState(ref.current);
          bewaarCache();
        } else if (m.type === "activiteit") {
          setInfo((o) => ({ ...o, activiteit: [m.item, ...o.activiteit].slice(0, 50), laatsteExtern: m.clientId !== CLIENT_ID ? m.item : o.laatsteExtern }));
        } else if (m.type === "aanwezig") {
          setInfo((o) => ({ ...o, aanwezig: m.aantal }));
        } else if (m.type === "reset") {
          wachtrij.current.clear();
          schrijfLokaal(CACHE_SLEUTEL, null);
          laad();
        }
      };
      es.onerror = () => {
        setStatus((s) => (s === "laden" ? s : "offline"));
        es.close();
        clearTimeout(herstart);
        herstart = setTimeout(verbind, 4000);
      };
    };
    verbind();
    const opnieuw = setInterval(spoel, 5000);
    window.addEventListener("online", spoel);
    return () => { es?.close(); clearTimeout(herstart); clearInterval(opnieuw); window.removeEventListener("online", spoel); };
  }, [spoel, laad]);

  const zet = useCallback((naam, update) => {
    const oud = ref.current[naam];
    const nieuw = typeof update === "function" ? update(oud) : update;
    if (nieuw === oud) return;
    ref.current = { ...ref.current, [naam]: nieuw };
    setState(ref.current);
    wachtrij.current.add(naam);
    bewaarCache();
    clearTimeout(timers.current[naam]);
    timers.current[naam] = setTimeout(spoel, 200);
  }, [spoel]);

  const meld = useCallback((rol, tekst) => {
    fetch("/api/meld", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ rol, tekst, clientId: CLIENT_ID }) }).catch(() => {});
  }, []);

  const reset = useCallback(async () => {
    await api("/api/reset", { method: "POST" });
  }, []);

  const zetPauze = useCallback((aan) => {
    pauze.current = aan;
    setStatus(aan ? "offline" : "synchroniseren");
    if (!aan) laad();   // verbinding terug: eerst server ophalen (eigen wachtrij wint), dan wegschrijven
  }, [laad]);

  return { state, status, info, zet, meld, reset, zetPauze, gepauzeerd: pauze.current, wachtend: wachtrij.current.size };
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
  try {
    const r = await fetch(`/api/fotos?bon=${encodeURIComponent(bon || "")}&soort=${encodeURIComponent(soort || "")}`, {
      method: "POST", headers: { "Content-Type": blob.type || "image/jpeg" }, body: blob,
    });
    if (!r.ok) throw new Error(String(r.status));
    return (await r.json()).url;
  } catch {
    // Offline: bewaar als data-URL in de bon; gaat mee met de volgende synchronisatie.
    return new Promise((ok) => { const fr = new FileReader(); fr.onload = () => ok(fr.result); fr.readAsDataURL(blob); });
  }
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
