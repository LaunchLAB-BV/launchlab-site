import { useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import { api } from "./api.js";
import { useApp, Modal, Veld, Tekst, Lang, Keuze, Badge, AiKnop, BronLabel, Revisies } from "./ui.jsx";

const SE = [[1, "1 — omkeerbaar, EHBO"], [2, "2 — omkeerbaar, arts"], [3, "3 — onomkeerbaar (vinger)"], [4, "4 — onomkeerbaar ernstig / dodelijk"]];
const FR = [[1, "1 — > 1 jaar"], [2, "2 — ≤ 1 jaar"], [3, "3 — ≤ 2 weken"], [4, "4 — ≤ 1 dag"], [5, "5 — ≤ 1 uur"]];
const PR = [[1, "1 — verwaarloosbaar"], [2, "2 — zelden"], [3, "3 — mogelijk"], [4, "4 — waarschijnlijk"], [5, "5 — zeer hoog"]];
const AV = [[1, "1 — waarschijnlijk te vermijden"], [3, "3 — mogelijk"], [5, "5 — onmogelijk"]];

function risico(r) {
  if (!r || ![r.Se, r.Fr, r.Pr, r.Av].every((x) => Number(x) > 0)) return null;
  const ci = Number(r.Fr) + Number(r.Pr) + Number(r.Av); const R = Number(r.Se) * ci;
  return { R, niveau: R >= 30 || (Number(r.Se) === 4 && ci >= 8) ? "hoog" : R >= 15 ? "middel" : "laag" };
}

function Schatting({ titel, waarde = {}, set }) {
  const z = (k) => (v) => set({ ...waarde, [k]: v === "" ? undefined : Number(v) });
  const r = risico(waarde);
  return (
    <div className="kaart kolom" style={{ boxShadow: "none" }}>
      <div className="rij"><b>{titel}</b><span className="ruimte" />{r ? <Badge soort={r.niveau}>R = {r.R} · {r.niveau}</Badge> : <Badge soort="grijs">niet geschat</Badge>}</div>
      <div className="grid2" style={{ gridTemplateColumns: "1fr 1fr" }}>
        <Veld label="Ernst Se"><Keuze waarde={waarde.Se} set={z("Se")} opties={SE} /></Veld><Veld label="Frequentie Fr"><Keuze waarde={waarde.Fr} set={z("Fr")} opties={FR} /></Veld>
        <Veld label="Waarschijnlijkheid Pr"><Keuze waarde={waarde.Pr} set={z("Pr")} opties={PR} /></Veld><Veld label="Vermijdbaarheid Av"><Keuze waarde={waarde.Av} set={z("Av")} opties={AV} /></Veld>
      </div>
    </div>
  );
}

function GevaarModal({ ctx, gevaar, onSluit }) {
  const { kennis } = useApp();
  const [d, setD] = useState({ maatregelen: [], ...gevaar }); const z = (k) => (v) => setD({ ...d, [k]: v });
  const zetM = (i, k, v) => setD({ ...d, maatregelen: d.maatregelen.map((m, j) => (j === i ? { ...m, [k]: v } : m)) });
  const bewaar = async () => { const r = gevaar.id ? await ctx.bewaar(gevaar, d) : await ctx.nieuw("gevaar", d); if (r) onSluit(); };
  const groep = kennis.gevarengroepen.find((g) => g.id === d.groep);
  return (
    <Modal titel={gevaar.nummer || "Nieuw gevaar"} onSluit={onSluit} breed>
      <div className="kolom">
        <Veld label="Gevaarlijke situatie" hint="Wie wordt blootgesteld, aan wat, wanneer"><Lang waarde={d.omschrijving} set={z("omschrijving")} /></Veld>
        <div className="grid3">
          <Veld label="Gevarengroep (EN ISO 12100 bijlage B)"><Keuze waarde={d.groep} set={z("groep")} opties={kennis.gevarengroepen.map((g) => [g.id, g.naam])} /></Veld>
          <Veld label="Levensfase"><Keuze waarde={d.levensfase} set={z("levensfase")} opties={kennis.levensfasen} /></Veld>
          <Veld label="Gevarenzone / machinedeel"><Tekst waarde={d.zone} set={z("zone")} /></Veld>
          <Veld label="Mogelijk letsel"><Tekst waarde={d.gevolg} set={z("gevolg")} /></Veld>
        </div>
        {groep && <small>Voorbeelden {groep.naam.toLowerCase()}: {groep.voorbeelden.join(", ")}</small>}
        <div className="grid2"><Schatting titel="Risico vóór maatregelen" waarde={d.risicoVoor} set={z("risicoVoor")} /><Schatting titel="Restrisico na maatregelen" waarde={d.risicoNa} set={z("risicoNa")} /></div>
        <h3>Maatregelen (drie-stappenmethode)</h3>
        {d.maatregelen.map((m, i) => (
          <div key={i} className="rij" style={{ alignItems: "flex-end" }}>
            <div style={{ width: 230 }}><Veld label="Stap"><Keuze waarde={m.stap} set={(v) => zetM(i, "stap", v)} opties={kennis.maatregelstappen.map((s) => [s.id, s.naam])} /></Veld></div>
            <div className="ruimte"><Veld label="Maatregel"><Tekst waarde={m.omschrijving} set={(v) => zetM(i, "omschrijving", v)} /></Veld></div>
            <div style={{ width: 200 }}><Veld label="Normverwijzing"><Tekst waarde={m.ref} set={(v) => zetM(i, "ref", v)} /></Veld></div>
            <button className="knop klein gevaar" onClick={() => setD({ ...d, maatregelen: d.maatregelen.filter((_, j) => j !== i) })} aria-label="Maatregel verwijderen"><Trash2 size={14} /></button>
          </div>
        ))}
        <div><button className="knop klein" onClick={() => setD({ ...d, maatregelen: [...d.maatregelen, { stap: "ontwerp", omschrijving: "", ref: "" }] })}><Plus size={14} />Maatregel</button></div>
        <small>Een maatregel met stap “veiligheidsfunctie” moet in het tabblad Veiligheidsfuncties aan een functie met PLr worden gekoppeld. Informatiemaatregelen komen als restrisico in de handleiding.</small>
        <div className="rij">{gevaar.id && !ctx.leesrecht && <button className="knop gevaar" onClick={() => { ctx.verwijder(gevaar); onSluit(); }}><Trash2 size={15} />Verwijderen</button>}<span className="ruimte" />{!ctx.leesrecht && <button className="knop primair" onClick={bewaar}>Opslaan</button>}</div>
        {gevaar.id && <Revisies id={gevaar.id} />}
      </div>
    </Modal>
  );
}

export function Gevaren({ ctx }) {
  const { v, p } = ctx; const { kennis, toon } = useApp();
  const gevaren = v.items.filter((i) => i.soort === "gevaar");
  const [bewerk, setBewerk] = useState(null); const [voorstel, setVoorstel] = useState(null); const [kies, setKies] = useState({}); const [bezig, setBezig] = useState(false);
  const [filter, setFilter] = useState("");
  const ai = async () => { setBezig(true); try { const r = await api(`/api/projecten/${p.id}/ai/gevaren`, { method: "POST" }); setVoorstel(r); setKies(Object.fromEntries(r.gevaren.map((_, i) => [i, true]))); } catch (e) { toon(e.message, true); } setBezig(false); };
  const overnemen = async () => { try { await api(`/api/projecten/${p.id}/items/bulk`, { method: "POST", body: { soort: "gevaar", items: voorstel.gevaren.filter((_, i) => kies[i]).map(({ niveauVoor: _a, niveauNa: _b, ...g }) => g) } }); setVoorstel(null); ctx.herlaad(); toon("Gevaren overgenomen; beoordeel elke schatting"); } catch (e) { toon(e.message, true); } };
  const groep = (id) => kennis.gevarengroepen.find((g) => g.id === id)?.naam || id;
  const lijst = gevaren.filter((g) => !filter || g.levensfase === filter);
  return (
    <>
      <div className="rij" style={{ marginBottom: 12 }}><p className="muted ruimte">Risicobeoordeling volgens EN ISO 12100 §5-6 met de hybride schattingsmethode (ISO/TR 14121-2): R = Se × (Fr + Pr + Av).</p>
        <Keuze waarde={filter} set={setFilter} opties={kennis.levensfasen} />
        {!ctx.leesrecht && <><AiKnop onClick={ai} bezig={bezig}>Gevaren identificeren</AiKnop><button className="knop primair" onClick={() => setBewerk({ maatregelen: [] })}><Plus size={15} />Gevaar</button></>}</div>
      {voorstel && <div className="aipaneel"><div className="rij"><h3 style={{ margin: 0 }}>Voorstel: {voorstel.gevaren.length} gevaren</h3><span className="ruimte" /><BronLabel {...voorstel} /></div>
        {voorstel.gevaren.map((g, i) => <label key={i} className="voorstel check"><input type="checkbox" checked={!!kies[i]} onChange={(x) => setKies({ ...kies, [i]: x.target.checked })} />
          <div><b>{g.omschrijving}</b> <Badge soort={g.niveauVoor}>{g.niveauVoor}</Badge> → <Badge soort={g.niveauNa}>{g.niveauNa}</Badge><br /><small>{groep(g.groep)} · {g.levensfase} · {g.zone} · {g.gevolg}</small>
            <ul style={{ margin: "4px 0" }}>{g.maatregelen.map((m, j) => <li key={j}><small>{m.omschrijving} ({m.ref})</small></li>)}</ul></div></label>)}
        <div className="rij"><button className="knop primair" onClick={overnemen}>Geselecteerde overnemen</button><button className="knop" onClick={() => setVoorstel(null)}>Sluiten</button></div></div>}
      <div className="tabelwrap"><table className="tabel"><thead><tr><th>Nr</th><th>Gevaarlijke situatie</th><th>Groep / fase</th><th>Vóór</th><th>Maatregelen</th><th>Rest</th></tr></thead><tbody>
        {lijst.map((g) => <tr key={g.id} className="klik" onClick={() => setBewerk(g)}>
          <td>{g.nummer}</td><td>{g.omschrijving}{g.bronAi && <> <Badge soort="ai">AI</Badge></>}<div><small>{g.zone}{g.gevolg ? ` — ${g.gevolg}` : ""}</small></div></td>
          <td><small>{groep(g.groep)}<br />{g.levensfase}</small></td>
          <td>{g.niveauVoor ? <Badge soort={g.niveauVoor}>{g.Rvoor} {g.niveauVoor}</Badge> : <Badge soort="grijs">—</Badge>}</td>
          <td><small>{(g.maatregelen || []).map((m) => m.omschrijving).join(" · ") || "—"}</small></td>
          <td>{g.niveauNa ? <Badge soort={g.niveauNa}>{g.Rna} {g.niveauNa}</Badge> : <Badge soort="grijs">—</Badge>}</td></tr>)}
        {lijst.length === 0 && <tr><td colSpan={6}><small>Nog geen gevaren. Laat de AI een eerste identificatie doen op basis van omschrijving en kenmerken.</small></td></tr>}
      </tbody></table></div>
      {bewerk && <GevaarModal ctx={ctx} gevaar={bewerk} onSluit={() => setBewerk(null)} />}
    </>
  );
}

/* ---------------- Veiligheidsfuncties ---------------- */
const PLV = ["a", "b", "c", "d", "e"];
function SfModal({ ctx, sf, onSluit }) {
  const [d, setD] = useState({ gevaren: [], validatie: "open", ccf: 65, ...sf }); const z = (k) => (v) => setD({ ...d, [k]: v });
  const gevaren = ctx.v.items.filter((i) => i.soort === "gevaar");
  const plr = d.S && d.F && d.P ? PLV[(d.S === "S2" ? 2 : 0) + (d.F === "F2" ? 1 : 0) + (d.P === "P2" ? 1 : 0)] : null;
  const bewaar = async () => { const r = sf.id ? await ctx.bewaar(sf, d) : await ctx.nieuw("veiligheidsfunctie", d); if (r) onSluit(); };
  return (
    <Modal titel={sf.nummer || "Nieuwe veiligheidsfunctie"} onSluit={onSluit} breed>
      <div className="kolom">
        <div className="grid2"><Veld label="Naam"><Tekst waarde={d.naam} set={z("naam")} placeholder="bv. Deurvergrendeling cel → STO" /></Veld>
          <Veld label="Stopcategorie / reactie (EN IEC 60204-1 §9.2.2)"><Keuze waarde={d.stopcategorie} set={z("stopcategorie")} opties={["0", "1", "2"]} /></Veld></div>
        <Veld label="Specificatie" hint="Trigger, reactie, veilige toestand, reactietijd, bedrijfsmodi (EN ISO 13849-1 §5)"><Lang waarde={d.omschrijving} set={z("omschrijving")} /></Veld>
        <Veld label="Afgedekte gevaren"><div className="kolom" style={{ maxHeight: 140, overflowY: "auto" }}>{gevaren.map((g) => <label key={g.id} className="check"><input type="checkbox" checked={(d.gevaren || []).includes(g.id)} onChange={(e) => setD({ ...d, gevaren: e.target.checked ? [...(d.gevaren || []), g.id] : d.gevaren.filter((x) => x !== g.id) })} />{g.nummer} {g.omschrijving}</label>)}</div></Veld>
        <div className="grid2">
          <div className="kaart kolom" style={{ boxShadow: "none" }}><div className="rij"><b>Vereist PL (risicograaf)</b><span className="ruimte" />{plr ? <Badge>PLr {plr}</Badge> : <Badge soort="grijs">—</Badge>}</div>
            <Veld label="S"><Keuze waarde={d.S} set={z("S")} opties={[["S1", "S1 licht"], ["S2", "S2 ernstig"]]} /></Veld>
            <Veld label="F"><Keuze waarde={d.F} set={z("F")} opties={[["F1", "F1 zelden/kort"], ["F2", "F2 vaak/lang"]]} /></Veld>
            <Veld label="P"><Keuze waarde={d.P} set={z("P")} opties={[["P1", "P1 mogelijk"], ["P2", "P2 nauwelijks"]]} /></Veld></div>
          <div className="kaart kolom" style={{ boxShadow: "none" }}><div className="rij"><b>Ontwerp</b><span className="ruimte" />{sf.plBehaald ? <Badge soort={sf.voldoet ? "voldoet" : "voldoet niet"}>PL {sf.plBehaald}</Badge> : <Badge soort="grijs">na opslaan</Badge>}</div>
            <Veld label="Categorie"><Keuze waarde={d.categorie} set={z("categorie")} opties={["B", "1", "2", "3", "4"]} /></Veld>
            <div className="grid3" style={{ gridTemplateColumns: "1fr 1fr 1fr" }}><Veld label="MTTFd [jaar]"><input type="number" value={d.mttfd ?? ""} onChange={(e) => z("mttfd")(e.target.value)} /></Veld>
              <Veld label="DCavg [%]"><input type="number" value={d.dc ?? ""} onChange={(e) => z("dc")(e.target.value)} /></Veld><Veld label="CCF [pt]"><input type="number" value={d.ccf ?? ""} onChange={(e) => z("ccf")(e.target.value)} /></Veld></div>
            <Veld label="Componenten (input / logica / output)"><Tekst waarde={d.componenten} set={z("componenten")} /></Veld>
            {(sf.plFouten || []).map((f) => <small key={f} style={{ color: "var(--rood)" }}>{f}</small>)}</div>
        </div>
        <div className="grid2"><Veld label="Validatie (EN ISO 13849-2)"><Keuze leeg={false} waarde={d.validatie} set={z("validatie")} opties={["open", "gepland", "gevalideerd"]} /></Veld><Veld label="Validatiebewijs"><Tekst waarde={d.validatiebewijs} set={z("validatiebewijs")} /></Veld></div>
        <div className="rij">{sf.id && !ctx.leesrecht && <button className="knop gevaar" onClick={() => { ctx.verwijder(sf); onSluit(); }}><Trash2 size={15} />Verwijderen</button>}<span className="ruimte" />{!ctx.leesrecht && <button className="knop primair" onClick={bewaar}>Opslaan</button>}</div>
        {sf.id && <Revisies id={sf.id} />}
      </div>
    </Modal>
  );
}

export function Veiligheidsfuncties({ ctx }) {
  const sfs = ctx.v.items.filter((i) => i.soort === "veiligheidsfunctie");
  const gevaren = ctx.v.items.filter((i) => i.soort === "gevaar");
  const zonder = gevaren.filter((g) => (g.maatregelen || []).some((m) => m.stap === "veiligheidsfunctie") && !sfs.some((s) => (s.gevaren || []).includes(g.id)));
  const [bewerk, setBewerk] = useState(null);
  return (
    <>
      <div className="rij" style={{ marginBottom: 12 }}><p className="muted ruimte">PLr via de risicograaf (EN ISO 13849-1 bijlage A); behaald PL met de vereenvoudigde methode (categorie, MTTFd, DCavg, CCF). Onderbouw de definitieve waarden met SISTEMA.</p>
        {!ctx.leesrecht && <button className="knop primair" onClick={() => setBewerk({})}><Plus size={15} />Veiligheidsfunctie</button>}</div>
      {zonder.length > 0 && <div className="aipaneel"><b>Nog te specificeren:</b> {zonder.map((g) => <div key={g.id}><small>{g.nummer} — {g.omschrijving}</small></div>)}</div>}
      <div className="tabelwrap"><table className="tabel"><thead><tr><th>Nr</th><th>Functie</th><th>PLr</th><th>Cat.</th><th>MTTFd</th><th>DCavg</th><th>PL</th><th>Validatie</th></tr></thead><tbody>
        {sfs.map((s) => <tr key={s.id} className="klik" onClick={() => setBewerk(s)}><td>{s.nummer}</td><td>{s.naam}<div><small>{(s.gevaren || []).map((id) => gevaren.find((g) => g.id === id)?.nummer).filter(Boolean).join(", ")}</small></div></td>
          <td>{s.plr || "—"}</td><td>{s.categorie || "—"}</td><td>{s.mttfd ?? "—"}</td><td>{s.dc ?? "—"}</td><td><Badge soort={s.voldoet ? "voldoet" : "voldoet niet"}>{s.plBehaald || "—"}</Badge></td><td><Badge soort={s.validatie}>{s.validatie || "open"}</Badge></td></tr>)}
        {sfs.length === 0 && <tr><td colSpan={8}><small>Nog geen veiligheidsfuncties.</small></td></tr>}
      </tbody></table></div>
      {bewerk && <SfModal ctx={ctx} sf={bewerk} onSluit={() => setBewerk(null)} />}
    </>
  );
}
