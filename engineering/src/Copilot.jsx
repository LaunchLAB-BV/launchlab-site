import { useEffect, useRef, useState } from "react";
import { Send, Trash2 } from "lucide-react";
import { api, stream } from "./api.js";
import { useApp, Md } from "./ui.jsx";

const SNEL = [
  "Wat zijn de grootste risico's en open punten in dit project op dit moment?",
  "Welke gevaren mis ik nog, gezien de levensfasen en het machinetype?",
  "Controleer of mijn veiligheidsfuncties de juiste PLr hebben en of de architectuur haalbaar is.",
  "Wat verandert er voor dit project door de Machineverordening (EU) 2023/1230 ten opzichte van de Machinerichtlijn?",
  "Stel een FAT-testplan op dat alle eisen en veiligheidsfuncties dekt.",
  "Is dit mogelijk een machine met hoog risico waarvoor een aangemelde instantie nodig is?",
];

export function Copilot({ ctx }) {
  const { kennis, toon } = useApp();
  const [berichten, setBerichten] = useState([]); const [vraag, setVraag] = useState(""); const [bezig, setBezig] = useState(false);
  const eind = useRef(null);
  useEffect(() => { api(`/api/projecten/${ctx.p.id}/copilot`).then(setBerichten); }, [ctx.p.id]);
  useEffect(() => { eind.current?.scrollIntoView({ block: "end" }); }, [berichten]);
  const stuur = async (tekst) => {
    const v = (tekst ?? vraag).trim(); if (!v || bezig) return;
    setVraag(""); setBezig(true);
    setBerichten((b) => [...b, { rol: "gebruiker", tekst: v }, { rol: "copilot", tekst: "" }]);
    try {
      await stream(`/api/projecten/${ctx.p.id}/copilot`, { vraag: v }, (o) => {
        if (o.d) setBerichten((b) => { const n = [...b]; n[n.length - 1] = { ...n[n.length - 1], tekst: n[n.length - 1].tekst + o.d }; return n; });
        if (o.fout) toon(o.fout, true);
      });
    } catch (e) { toon(e.message, true); }
    setBezig(false);
  };
  const wis = async () => { if (!confirm("Gesprek wissen?")) return; await api(`/api/projecten/${ctx.p.id}/copilot`, { method: "DELETE" }); setBerichten([]); };
  return (
    <div className="grid2" style={{ gridTemplateColumns: "minmax(320px,3fr) minmax(240px,1fr)" }}>
      <div className="kaart kolom">
        <div className="rij"><h2 style={{ margin: 0 }}>Engineering-copilot</h2><span className="ruimte" /><small>{kennis.ai.actief ? `Claude (${kennis.ai.model}) · kent het hele project` : "AI uit: regelgebaseerde antwoorden"}</small>
          {!ctx.leesrecht && berichten.length > 0 && <button className="knop klein" onClick={wis} aria-label="Gesprek wissen"><Trash2 size={14} /></button>}</div>
        <div className="chat" aria-live="polite">
          {berichten.length === 0 && <p className="muted">Stel een vraag over dit project. De copilot leest scope, eisen, gevaren, veiligheidsfuncties, berekeningen, documenten en wijzigingen mee, en verwijst naar normen met nummer en clausule.</p>}
          {berichten.map((b, i) => <div key={i} className={`bericht ${b.rol}`}>{b.rol === "copilot" ? <Md tekst={b.tekst || "…"} /> : b.tekst}</div>)}
          <div ref={eind} />
        </div>
        <div className="rij"><textarea style={{ minHeight: 60, flex: 1 }} value={vraag} onChange={(e) => setVraag(e.target.value)} placeholder="Vraag iets aan de copilot… (Ctrl+Enter om te versturen)"
          onKeyDown={(e) => { if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) stuur(); }} />
          <button className="knop primair" onClick={() => stuur()} disabled={bezig || !vraag.trim()}><Send size={15} />{bezig ? "Bezig…" : "Verstuur"}</button></div>
        <small>De copilot doet voorstellen; de engineer blijft verantwoordelijk. Controleer normverwijzingen met de officiële uitgave.</small>
      </div>
      <div className="kaart kolom"><h3>Snelle vragen</h3>{SNEL.map((s) => <button key={s} className="knop" style={{ whiteSpace: "normal", textAlign: "left", fontWeight: 400 }} onClick={() => stuur(s)} disabled={bezig}>{s}</button>)}</div>
    </div>
  );
}
