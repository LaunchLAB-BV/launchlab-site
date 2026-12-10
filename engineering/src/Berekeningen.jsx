import { useState } from "react";
import { Plus } from "lucide-react";
import { api } from "./api.js";
import { useApp, Modal, Veld, Tekst, Keuze, Badge, datumTijd } from "./ui.jsx";

/** Generiek formulier voor een rekenmodule. Met projectId kan het resultaat worden vastgelegd. */
export function RekenForm({ module: m, projectId, onVastgelegd }) {
  const { toon } = useApp();
  const [inv, setInv] = useState(() => Object.fromEntries(m.invoer.map((v) => [v.id, v.standaard ?? (v.soort === "keuze" ? v.opties[0][0] : "")])));
  const [titel, setTitel] = useState(""); const [res, setRes] = useState(null);
  const reken = async () => { try { setRes(await api("/api/reken", { method: "POST", body: { module: m.id, invoer: inv } })); } catch (e) { toon(e.message, true); } };
  const leg = async () => { try { await api(`/api/projecten/${projectId}/berekeningen`, { method: "POST", body: { module: m.id, invoer: inv, titel } }); toon("Berekening vastgelegd; wacht op beoordeling"); onVastgelegd?.(); } catch (e) { toon(e.message, true); } };
  return (
    <div className="kolom" style={{ marginTop: 10 }}>
      {projectId && <Veld label="Titel / onderwerp"><Tekst waarde={titel} set={setTitel} placeholder={m.naam} /></Veld>}
      <div className="grid3" style={{ gridTemplateColumns: "repeat(auto-fit,minmax(150px,1fr))" }}>
        {m.invoer.map((v) => <Veld key={v.id} label={v.label}>{v.soort === "keuze"
          ? <Keuze leeg={false} waarde={inv[v.id]} set={(w) => setInv({ ...inv, [v.id]: w })} opties={v.opties} />
          : <input type="number" step="any" value={inv[v.id]} onChange={(e) => setInv({ ...inv, [v.id]: e.target.value })} />}</Veld>)}
      </div>
      <div className="rij"><button className="knop" onClick={reken}>Bereken</button>{projectId && <button className="knop primair" onClick={leg}>Vastleggen in project</button>}</div>
      {res && <Resultaat r={res} />}
    </div>
  );
}

function Resultaat({ r }) {
  return (
    <div className="kaart kolom" style={{ boxShadow: "none", background: "var(--paper)" }}>
      <div className="rij"><b>{r.samenvatting}</b><span className="ruimte" /><Badge soort={r.oordeel}>{r.oordeel}</Badge></div>
      <div className="rij">{Object.entries(r.resultaat).map(([k, v]) => <span key={k} className="badge grijs">{k}: <b>{String(v)}</b></span>)}</div>
      <ol style={{ margin: 0 }}>{r.stappen.map((s) => <li key={s}><small>{s}</small></li>)}</ol>
    </div>
  );
}

export function Berekeningen({ ctx }) {
  const { kennis, gebruiker } = useApp();
  const calcs = ctx.v.items.filter((i) => i.soort === "berekening");
  const [nieuw, setNieuw] = useState(null); const [open, setOpen] = useState(null);
  const magKeuren = ["reviewer", "beheerder"].includes(gebruiker.rol);
  return (
    <>
      <div className="rij" style={{ marginBottom: 12 }}><p className="muted ruimte">Berekeningen worden met invoer, stappen en normverwijzing vastgelegd en door een tweede persoon beoordeeld (vier-ogenprincipe).</p>
        {!ctx.leesrecht && <><Keuze waarde={nieuw?.id} set={(id) => setNieuw(kennis.modules.find((m) => m.id === id))} opties={kennis.modules.map((m) => [m.id, m.naam])} /><Plus size={15} /></>}</div>
      {nieuw && <div className="kaart" style={{ marginBottom: 14 }}><h3>{nieuw.naam}</h3><small>{nieuw.norm}</small><RekenForm key={nieuw.id} module={nieuw} projectId={ctx.p.id} onVastgelegd={() => { setNieuw(null); ctx.herlaad(); }} /></div>}
      <div className="tabelwrap"><table className="tabel"><thead><tr><th>Nr</th><th>Berekening</th><th>Resultaat</th><th>Oordeel</th><th>Beoordeling</th></tr></thead><tbody>
        {calcs.map((c) => <tr key={c.id} className="klik" onClick={() => setOpen(c)}><td>{c.nummer}</td><td>{c.titel}<div><small>{c.norm}</small></div></td><td><small>{c.samenvatting}</small></td><td><Badge soort={c.oordeel}>{c.oordeel}</Badge></td><td><Badge soort={c.review === "goedgekeurd" ? "goedgekeurd" : c.review === "afgekeurd" ? "afgekeurd" : "grijs"}>{c.review}</Badge>{c.reviewDoor && <div><small>{c.reviewDoor}</small></div>}</td></tr>)}
        {calcs.length === 0 && <tr><td colSpan={5}><small>Nog geen berekeningen. Kies hierboven een rekenmodule.</small></td></tr>}
      </tbody></table></div>
      {open && <Modal titel={`${open.nummer} ${open.titel}`} onSluit={() => setOpen(null)}>
        <div className="kolom"><small>{open.norm} · vastgelegd {datumTijd(open.created_at)}</small>
          <div className="rij">{Object.entries(open.invoer || {}).map(([k, v]) => <span key={k} className="badge grijs">{k} = {String(v)}</span>)}</div>
          <Resultaat r={open} />
          {open.reviewDoor && <small>Beoordeeld door {open.reviewDoor} op {datumTijd(open.reviewOp)}</small>}
          {magKeuren && <div className="rij"><button className="knop primair" onClick={async () => { await ctx.bewaar(open, { review: "goedgekeurd" }); setOpen(null); }}>Goedkeuren</button><button className="knop gevaar" onClick={async () => { await ctx.bewaar(open, { review: "afgekeurd" }); setOpen(null); }}>Afkeuren</button></div>}
          {!ctx.leesrecht && <div><button className="knop gevaar klein" onClick={() => { ctx.verwijder(open); setOpen(null); }}>Verwijderen</button></div>}
        </div></Modal>}
    </>
  );
}
