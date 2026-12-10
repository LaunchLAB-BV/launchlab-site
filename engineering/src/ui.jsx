import { createContext, useContext, useState, useCallback } from "react";
import { X, Sparkles, History } from "lucide-react";
import { api } from "./api.js";
import { markdown } from "./markdown.js";

export const AppCtx = createContext(null);
export const useApp = () => useContext(AppCtx);

export function useToast() {
  const [toast, setToast] = useState(null);
  const toon = useCallback((tekst, fout = false) => { setToast({ tekst, fout }); setTimeout(() => setToast(null), fout ? 7000 : 3500); }, []);
  const el = toast ? <div className={`toast ${toast.fout ? "fout" : ""}`} role="status">{toast.tekst}</div> : null;
  return [toon, el];
}

export function Modal({ titel, onSluit, children, breed }) {
  return (
    <div className="modal-bg" onMouseDown={(e) => e.target === e.currentTarget && onSluit()}>
      <div className={`modal ${breed ? "breed" : ""}`} role="dialog" aria-label={titel}>
        <div className="modal-kop"><h2>{titel}</h2><button className="knop klein" onClick={onSluit} aria-label="Sluiten"><X size={16} /></button></div>
        {children}
      </div>
    </div>
  );
}

export function Veld({ label, hint, children }) {
  return <label className="veld">{label}{hint && <span className="hint">{hint}</span>}{children}</label>;
}

export const Tekst = ({ waarde, set, ...p }) => <input type="text" value={waarde ?? ""} onChange={(e) => set(e.target.value)} {...p} />;
export const Lang = ({ waarde, set, ...p }) => <textarea value={waarde ?? ""} onChange={(e) => set(e.target.value)} {...p} />;
export function Keuze({ waarde, set, opties, leeg = true }) {
  return (
    <select value={waarde ?? ""} onChange={(e) => set(e.target.value)}>
      {leeg && <option value="">—</option>}
      {opties.map((o) => (Array.isArray(o) ? <option key={o[0]} value={o[0]}>{o[1]}</option> : <option key={o} value={o}>{o}</option>))}
    </select>
  );
}

export const Badge = ({ soort = "", children }) => <span className={`badge ${String(soort).replace(/\s+/g, "-")}`}>{children}</span>;

export function Md({ tekst }) {
  return <div className="md" dangerouslySetInnerHTML={{ __html: markdown(tekst) }} />;
}

export function AiKnop({ onClick, bezig, children }) {
  return <button className="knop ai" onClick={onClick} disabled={bezig}><Sparkles size={15} />{bezig ? "AI denkt na…" : children}</button>;
}

export function BronLabel({ bron, waarschuwing }) {
  return <span className="rij"><Badge soort={bron === "claude" ? "ai" : "grijs"}>{bron === "claude" ? "Claude" : bron === "sjabloon" ? "Sjabloon" : "Regelgebaseerd"}</Badge>{waarschuwing && <small>{waarschuwing}</small>}</span>;
}

export const datumTijd = (d) => (d ? new Date(d).toLocaleString("nl-NL", { dateStyle: "short", timeStyle: "short" }) : "");

export function Revisies({ id }) {
  const [r, setR] = useState(null);
  return r ? <div><h3>Revisies</h3>{r.map((x) => <div key={x.versie}><small>v{x.versie} · {datumTijd(x.tijd)} · {x.naam || "systeem"}</small></div>)}</div>
    : <button className="knop klein" style={{ alignSelf: "flex-start" }} onClick={() => api(`/api/items/${id}/revisies`).then(setR)}><History size={13} />Revisies tonen</button>;
}
