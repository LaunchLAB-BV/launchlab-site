import { useCallback, useEffect, useState } from "react";
import { CheckCircle2, XCircle, ClipboardCheck, Scale, ListChecks, AlertTriangle, ShieldCheck, Calculator, FolderArchive, GitPullRequest, MessageSquare, History, Download, Plus, Trash2 } from "lucide-react";
import { api } from "./api.js";
import { useApp, Modal, Veld, Tekst, Lang, Keuze, Badge, AiKnop, BronLabel, Revisies, datumTijd } from "./ui.jsx";
import { Gevaren, Veiligheidsfuncties } from "./Risico.jsx";
import { Berekeningen } from "./Berekeningen.jsx";
import { Dossier } from "./Dossier.jsx";
import { Copilot } from "./Copilot.jsx";

const TABS = [
  ["overzicht", "Proces", ClipboardCheck], ["scope", "Scope en regelgeving", Scale], ["eisen", "Eisen", ListChecks], ["risico", "Risicobeoordeling", AlertTriangle],
  ["veiligheid", "Veiligheidsfuncties", ShieldCheck], ["berekeningen", "Berekeningen", Calculator], ["dossier", "Technisch dossier", FolderArchive],
  ["wijzigingen", "Wijzigingen", GitPullRequest], ["copilot", "Copilot", MessageSquare], ["historie", "Historie", History],
];

export default function Project({ id, tab }) {
  const { ga, toon, gebruiker } = useApp();
  const [v, setV] = useState(null);
  const herlaad = useCallback(() => api(`/api/projecten/${id}`).then(setV).catch((e) => toon(e.message, true)), [id, toon]);
  useEffect(() => { herlaad(); }, [herlaad]);
  if (!v) return <p>Laden…</p>;
  const p = v.project;
  const tel = (s) => v.items.filter((i) => i.soort === s).length;
  const tellers = { eisen: tel("eis"), risico: tel("gevaar"), veiligheid: tel("veiligheidsfunctie"), berekeningen: tel("berekening"), wijzigingen: v.analyse.wijzigingen.open };
  const ctx = {
    v, p, herlaad, setV,
    leesrecht: gebruiker.rol === "lezer",
    async nieuw(soort, data) { try { const r = await api(`/api/projecten/${id}/items`, { method: "POST", body: { soort, data } }); await herlaad(); return r; } catch (e) { toon(e.message, true); } },
    async bewaar(item, data) { try { const r = await api(`/api/items/${item.id}`, { method: "PATCH", body: { data, versie: item.versie } }); await herlaad(); toon(`${item.nummer} opgeslagen`); return r; } catch (e) { toon(e.message, true); if (e.status === 409) herlaad(); } },
    async verwijder(item) { if (!confirm(`${item.nummer} verwijderen?`)) return; try { await api(`/api/items/${item.id}`, { method: "DELETE" }); await herlaad(); } catch (e) { toon(e.message, true); } },
    async project(body) { try { setV(await api(`/api/projecten/${id}`, { method: "PATCH", body: { ...body, versie: p.versie } })); toon("Opgeslagen"); return true; } catch (e) { toon(e.message, true); if (e.status === 409) herlaad(); } },
  };
  const T = { overzicht: Overzicht, scope: Scope, eisen: Eisen, risico: Gevaren, veiligheid: Veiligheidsfuncties, berekeningen: Berekeningen, dossier: Dossier, wijzigingen: Wijzigingen, copilot: Copilot, historie: Historie }[tab] || Overzicht;
  return (
    <>
      <div className="kopregel">
        <div><small>{p.code} · {p.klant}</small><h1>{p.naam}</h1>
          <div className="rij"><Badge soort={p.regime === "MVO" ? "" : "oranje"}>{p.regime === "MVO" ? "Machineverordening (EU) 2023/1230" : "Machinerichtlijn 2006/42/EG"}</Badge>{p.machinetype && <Badge soort="grijs">{p.machinetype}</Badge>}</div></div>
        <div className="rij"><a className="knop" href={`/api/projecten/${id}/dossier.html`} target="_blank" rel="noreferrer"><Download size={15} />Dossier (print/PDF)</a><a className="knop" href={`/api/projecten/${id}/export.json`}><Download size={15} />Export JSON</a></div>
      </div>
      <Fasenbalk v={v} onKies={(f) => ga(`/project/${id}/overzicht?fase=${f}`)} />
      <div className="tabs" role="tablist">
        {TABS.map(([t, naam, Icon]) => <button key={t} role="tab" aria-selected={tab === t} className={tab === t ? "actief" : ""} onClick={() => ga(`/project/${id}/${t}`)}><Icon size={15} />{naam}{tellers[t] ? <span className="teller">{tellers[t]}</span> : null}</button>)}
      </div>
      <T ctx={ctx} />
    </>
  );
}

function Fasenbalk({ v, onKies }) {
  const { kennis } = useApp();
  const gekozen = new URLSearchParams(location.search).get("fase");
  return (
    <div className="fasen">
      {kennis.fasen.map((f, i) => {
        const g = v.project.gates[f.id]; const open = v.criteria[f.id].filter((c) => !c.ok).length;
        return <button key={f.id} className={`fase ${g?.status || ""} ${v.project.fase === f.id ? "huidig" : ""} ${gekozen === f.id ? "gekozen" : ""}`} onClick={() => onKies(f.id)} title={f.doel}>
          <small>Fase {i + 1}</small><b>{f.naam}</b><div className="streep" /><small>{g?.status || (open ? `${open} open` : "criteria ok")}</small></button>;
      })}
    </div>
  );
}

/* ---------------- Proces / gates ---------------- */
function Overzicht({ ctx }) {
  const { v, p, setV } = ctx;
  const { kennis, gebruiker, toon } = useApp();
  const fase = new URLSearchParams(location.search).get("fase") || p.fase;
  const f = kennis.fasen.find((x) => x.id === fase);
  const g = p.gates[fase] || {};
  const [review, setReview] = useState(null); const [bezig, setBezig] = useState(false); const [opm, setOpm] = useState("");
  useEffect(() => setReview(null), [fase]);
  const actie = async (pad, body) => { try { setV(await api(`/api/projecten/${p.id}/gates/${fase}/${pad}`, { method: "POST", body })); setOpm(""); } catch (e) { toon(e.message, true); } };
  const aiReview = async () => { setBezig(true); try { setReview(await api(`/api/projecten/${p.id}/ai/review/${fase}`, { method: "POST" })); } catch (e) { toon(e.message, true); } setBezig(false); };
  const a = v.analyse;
  const magKeuren = ["reviewer", "beheerder"].includes(gebruiker.rol);
  return (
    <div className="grid2" style={{ gridTemplateColumns: "minmax(320px,2fr) minmax(280px,1fr)" }}>
      <div className="kolom">
        <div className="kaart kolom">
          <div className="rij"><h2 style={{ margin: 0 }}>{f.naam}</h2><Badge soort={g.status || "grijs"}>{g.status || "open"}</Badge><span className="ruimte" /><small>{f.ref}</small></div>
          <p>{f.doel}</p>
          <h3>Automatische criteria</h3>
          {v.criteria[fase].map((c) => <div key={c.tekst} className={`crit ${c.ok ? "ok" : "nok"}`}>{c.ok ? <CheckCircle2 size={18} /> : <XCircle size={18} />}<span>{c.tekst}{!c.ok && c.aantal ? ` (${c.aantal})` : ""}</span></div>)}
          <h3 style={{ marginTop: 10 }}>Checklist</h3>
          {f.checklist.map((t) => { const val = g.checklist?.[t]; return (
            <label key={t} className="check"><input type="checkbox" checked={!!val} disabled={ctx.leesrecht || g.status === "goedgekeurd"} onChange={(e) => actie("checklist", { tekst: t, waarde: e.target.checked })} />
              <span>{t}{val && <small> — {val.door}, {datumTijd(val.op)}</small>}</span></label>); })}
          <hr style={{ border: 0, borderTop: "1px solid var(--line)", width: "100%" }} />
          {g.aangevraagdNaam && <small>Aangeboden door {g.aangevraagdNaam} op {datumTijd(g.aangevraagdOp)}{g.opmerking ? `: “${g.opmerking}”` : ""}</small>}
          {g.besluitDoor && <small>{g.status === "goedgekeurd" ? "Goedgekeurd" : "Besluit"} door {g.besluitDoor} op {datumTijd(g.besluitOp)}{g.besluitOpmerking ? `: “${g.besluitOpmerking}”` : ""}</small>}
          {g.status === "heropend" && <small style={{ color: "var(--oranje)" }}>Heropend door wijziging: {g.reden}</small>}
          {!ctx.leesrecht && g.status !== "goedgekeurd" && <Veld label="Opmerking bij aanvraag of besluit"><Tekst waarde={opm} set={setOpm} /></Veld>}
          <div className="rij">
            {!ctx.leesrecht && !["goedgekeurd", "aangevraagd"].includes(g.status) && <button className="knop primair" onClick={() => actie("aanvragen", { opmerking: opm })}>Gate ter goedkeuring aanbieden</button>}
            {g.status === "aangevraagd" && magKeuren && <>
              <button className="knop primair" onClick={() => actie("besluit", { besluit: "goedgekeurd", opmerking: opm })}>Goedkeuren en baseline vastleggen</button>
              <button className="knop gevaar" onClick={() => actie("besluit", { besluit: "afgekeurd", opmerking: opm })}>Afkeuren</button></>}
            {g.status === "aangevraagd" && !magKeuren && <small>Wacht op beoordeling door een reviewer.</small>}
            <span className="ruimte" /><AiKnop onClick={aiReview} bezig={bezig}>AI-gate-review</AiKnop>
          </div>
        </div>
        {review && (
          <div className="aipaneel kolom">
            <div className="rij"><h3 style={{ margin: 0 }}>AI-review: {review.oordeel}</h3><span className="ruimte" /><BronLabel {...review} /></div>
            <p>{review.samenvatting}</p>
            {review.bevindingen.map((b, i) => <div key={i} className="voorstel"><Badge soort={b.ernst === "kritiek" ? "hoog" : b.ernst === "major" ? "middel" : "grijs"}>{b.ernst}</Badge><div><b>{b.tekst}</b><div>{b.actie}</div>{b.ref && <small>{b.ref}</small>}</div></div>)}
          </div>
        )}
      </div>
      <div className="kolom">
        <div className="grid3" style={{ gridTemplateColumns: "1fr 1fr" }}>
          <div className="kaart kpi"><small>Eisen geverifieerd</small><b>{a.eisen.geverifieerd}/{a.eisen.totaal}</b></div>
          <div className="kaart kpi"><small>Gevaren</small><b>{a.gevaren.totaal}</b>{a.gevaren.restHoog > 0 && <Badge soort="hoog">{a.gevaren.restHoog} hoog rest</Badge>}</div>
          <div className="kaart kpi"><small>Veiligheidsfuncties PL ≥ PLr</small><b>{a.veiligheid.voldoet}/{a.veiligheid.totaal}</b></div>
          <div className="kaart kpi"><small>Berekeningen beoordeeld</small><b>{a.berekeningen.beoordeeld}/{a.berekeningen.totaal}</b></div>
          <div className="kaart kpi"><small>Dossier goedgekeurd</small><b>{a.dossier.goedgekeurd}/{a.dossier.handmatig}</b></div>
          <div className="kaart kpi"><small>Open wijzigingen / acties</small><b>{a.wijzigingen.open} / {a.acties.open}</b></div>
        </div>
        <div className="kaart"><h3>Risicoprofiel</h3>
          <div className="matrix"><div /><div><b>Hoog</b></div><div><b>Middel</b></div><div><b>Laag</b></div>
            <div style={{ textAlign: "left" }}>Vóór maatregelen</div>{a.gevaren.niveaus.map((n) => <div key={n.niveau} className={`badge ${n.niveau}`}>{n.voor}</div>)}
            <div style={{ textAlign: "left" }}>Restrisico</div>{a.gevaren.niveaus.map((n) => <div key={n.niveau} className={`badge ${n.niveau}`}>{n.na}</div>)}</div></div>
        {v.toepasselijkheid.notities.length > 0 && <div className="kaart"><h3>Aandachtspunten</h3><ul>{v.toepasselijkheid.notities.map((n) => <li key={n}>{n}</li>)}</ul></div>}
      </div>
    </div>
  );
}

/* ---------------- Scope en regelgeving ---------------- */
function Scope({ ctx }) {
  const { v, p } = ctx;
  const { kennis, toon } = useApp();
  const velden = ["naam", "klant", "machinetype", "omschrijving", "fabrikant", "fabrikantAdres", "beoogdGebruik", "misbruik", "grenzen", "conceptOmschrijving", "datumInHandel", "serienummer", "aangemeldeInstantie", "ondertekenaar", "plaats"];
  const [d, setD] = useState(() => Object.fromEntries(velden.map((k) => [k, p[k] || ""])));
  const [km, setKm] = useState(p.kenmerken || {});
  const [advies, setAdvies] = useState(null); const [bezig, setBezig] = useState(false);
  const z = (k) => (w) => setD({ ...d, [k]: w });
  const opslaan = () => ctx.project({ ...d, kenmerken: km, kenmerkenIngevuld: true });
  const vraagAdvies = async () => { setBezig(true); try { setAdvies(await api(`/api/projecten/${p.id}/ai/normen`, { method: "POST" })); } catch (e) { toon(e.message, true); } setBezig(false); };
  const neemOver = (n) => ctx.project({ normenExtra: [...(p.normenExtra || []), { code: n.code, reden: n.reden }] });
  const wet = (id) => kennis.wetgeving.find((w) => w.id === id);
  const vast = p.gates.intake?.status === "goedgekeurd";
  return (
    <div className="grid2" style={{ gridTemplateColumns: "minmax(320px,3fr) minmax(300px,2fr)" }}>
      <div className="kaart kolom">
        <h2>Opdracht, scope en grenzen</h2><small>EN ISO 12100 §5.3. {vast && "Beoogd gebruik, misbruik en grenzen zijn vrijgegeven; wijzigen via een wijzigingsverzoek."}</small>
        <div className="grid2"><Veld label="Projectnaam"><Tekst waarde={d.naam} set={z("naam")} /></Veld><Veld label="Klant"><Tekst waarde={d.klant} set={z("klant")} /></Veld></div>
        <div className="grid2"><Veld label="Machinetype"><Tekst waarde={d.machinetype} set={z("machinetype")} /></Veld>
          <Veld label="Datum in de handel / ingebruikname" hint={`Vanaf ${kennis.machineverordeningVanaf} geldt de Machineverordening`}><input type="date" value={d.datumInHandel} onChange={(e) => z("datumInHandel")(e.target.value)} /></Veld></div>
        <Veld label="Omschrijving en werking"><Lang waarde={d.omschrijving} set={z("omschrijving")} /></Veld>
        <Veld label="Beoogd gebruik"><Lang waarde={d.beoogdGebruik} set={z("beoogdGebruik")} disabled={vast} /></Veld>
        <Veld label="Redelijkerwijs voorzienbaar misbruik"><Lang waarde={d.misbruik} set={z("misbruik")} disabled={vast} /></Veld>
        <Veld label="Grenzen (gebruik, ruimte, tijd, overige)"><Lang waarde={d.grenzen} set={z("grenzen")} disabled={vast} /></Veld>
        <Veld label="Concept en ontwerpkeuzes" hint="Fase 3: gekozen concept, alternatieven en inherent veilige ontwerpkeuzes"><Lang waarde={d.conceptOmschrijving} set={z("conceptOmschrijving")} /></Veld>
        <h3>Fabrikant en verklaring</h3>
        <div className="grid2"><Veld label="Fabrikant"><Tekst waarde={d.fabrikant} set={z("fabrikant")} /></Veld><Veld label="Adres fabrikant"><Tekst waarde={d.fabrikantAdres} set={z("fabrikantAdres")} /></Veld>
          <Veld label="Serienummer"><Tekst waarde={d.serienummer} set={z("serienummer")} /></Veld><Veld label="Aangemelde instantie (indien van toepassing)"><Tekst waarde={d.aangemeldeInstantie} set={z("aangemeldeInstantie")} /></Veld>
          <Veld label="Gemachtigde voor het technisch dossier"><Tekst waarde={d.ondertekenaar} set={z("ondertekenaar")} /></Veld><Veld label="Plaats"><Tekst waarde={d.plaats} set={z("plaats")} /></Veld></div>
        <h3>Toepasselijkheid</h3>
        {kennis.kenmerken.map((k) => <label key={k.id} className="check"><input type="checkbox" checked={!!km[k.id]} onChange={(e) => setKm({ ...km, [k.id]: e.target.checked })} />{k.vraag}</label>)}
        {!ctx.leesrecht && <div><button className="knop primair" onClick={opslaan}>Opslaan</button></div>}
      </div>
      <div className="kolom">
        <div className="kaart kolom"><h2>Toepasselijke wetgeving</h2>
          {v.toepasselijkheid.wetgeving.map((w) => <div key={w.id}><b>{wet(w.id)?.code}</b> {wet(w.id)?.titel}<br /><small>{w.reden}</small></div>)}
          {v.toepasselijkheid.notities.map((n) => <div key={n} className="rij"><AlertTriangle size={15} color="var(--oranje)" /><small>{n}</small></div>)}
        </div>
        <div className="kaart kolom"><h2>Toe te passen normen</h2>
          {[...v.toepasselijkheid.normen, ...(p.normenExtra || []).map((n) => ({ ...n, extra: true }))].map((n) => <div key={n.code} className="rij"><b>{n.code}</b><small>{n.reden}</small>{n.extra && <Badge soort="ai">aanvulling</Badge>}</div>)}
          <AiKnop onClick={vraagAdvies} bezig={bezig}>Vraag AI om ontbrekende C-normen</AiKnop>
          {advies && <div className="aipaneel"><BronLabel {...advies} />
            {advies.aanvullingen.map((n) => <div key={n.code} className="voorstel"><div className="ruimte"><b>{n.code}</b> {n.titel}<br /><small>{n.reden}</small></div>{!ctx.leesrecht && <button className="knop klein" onClick={() => neemOver(n)}>Overnemen</button>}</div>)}
            {advies.aandachtspunten.length > 0 && <ul>{advies.aandachtspunten.map((a) => <li key={a}>{a}</li>)}</ul>}
            {advies.aanvullingen.length === 0 && <small>Geen aanvullingen.</small>}</div>}
        </div>
      </div>
    </div>
  );
}

/* ---------------- Eisen ---------------- */
const VERIFICATIE = ["inspectie", "analyse", "berekening", "beproeving", "FAT", "SAT", "review"];
const CATEGORIE = ["functioneel", "veiligheid", "elektrisch", "mechanisch", "besturing", "documentatie", "omgeving", "cyber", "kwaliteit"];
function Eisen({ ctx }) {
  const { v, p } = ctx; const { toon } = useApp();
  const eisen = v.items.filter((i) => i.soort === "eis");
  const [bewerk, setBewerk] = useState(null); const [voorstel, setVoorstel] = useState(null); const [kies, setKies] = useState({}); const [bezig, setBezig] = useState(false);
  const ai = async () => { setBezig(true); try { const r = await api(`/api/projecten/${p.id}/ai/eisen`, { method: "POST" }); setVoorstel(r); setKies(Object.fromEntries(r.eisen.map((_, i) => [i, true]))); } catch (e) { toon(e.message, true); } setBezig(false); };
  const overnemen = async () => { try { await api(`/api/projecten/${p.id}/items/bulk`, { method: "POST", body: { soort: "eis", items: voorstel.eisen.filter((_, i) => kies[i]) } }); setVoorstel(null); ctx.herlaad(); toon("Eisen overgenomen"); } catch (e) { toon(e.message, true); } };
  return (
    <>
      <div className="rij" style={{ marginBottom: 12 }}><p className="muted ruimte">Eisen zijn traceerbaar naar hun bron en hebben een verificatiemethode. In fase 7 wordt elke eis geverifieerd met bewijs.</p>
        {!ctx.leesrecht && <><AiKnop onClick={ai} bezig={bezig}>Eisen voorstellen</AiKnop><button className="knop primair" onClick={() => setBewerk({ prioriteit: "must", status: "concept" })}><Plus size={15} />Eis</button></>}</div>
      {voorstel && <div className="aipaneel"><div className="rij"><h3 style={{ margin: 0 }}>Voorstel: {voorstel.eisen.length} eisen</h3><span className="ruimte" /><BronLabel {...voorstel} /></div>
        {voorstel.eisen.map((e, i) => <label key={i} className="voorstel check"><input type="checkbox" checked={!!kies[i]} onChange={(x) => setKies({ ...kies, [i]: x.target.checked })} /><div><b>{e.tekst}</b><br /><small>{e.bron} · {e.categorie} · {e.verificatie} · {e.prioriteit}</small></div></label>)}
        <div className="rij"><button className="knop primair" onClick={overnemen}>Geselecteerde overnemen</button><button className="knop" onClick={() => setVoorstel(null)}>Sluiten</button></div></div>}
      <div className="tabelwrap"><table className="tabel"><thead><tr><th>Nr</th><th>Eis</th><th>Bron</th><th>Verificatie</th><th>Status</th></tr></thead><tbody>
        {eisen.map((e) => <tr key={e.id} className="klik" onClick={() => setBewerk(e)}><td>{e.nummer}</td><td>{e.tekst}{e.bronAi && <> <Badge soort="ai">AI</Badge></>}</td><td><small>{e.bron}</small></td><td>{e.verificatie}</td><td><Badge soort={e.status}>{e.status}</Badge></td></tr>)}
        {eisen.length === 0 && <tr><td colSpan={5}><small>Nog geen eisen.</small></td></tr>}
      </tbody></table></div>
      {bewerk && <EisModal ctx={ctx} eis={bewerk} onSluit={() => setBewerk(null)} />}
    </>
  );
}
function EisModal({ ctx, eis, onSluit }) {
  const [d, setD] = useState(eis); const z = (k) => (w) => setD({ ...d, [k]: w });
  const bewaar = async () => { const r = eis.id ? await ctx.bewaar(eis, d) : await ctx.nieuw("eis", d); if (r) onSluit(); };
  return (
    <Modal titel={eis.nummer || "Nieuwe eis"} onSluit={onSluit}>
      <div className="kolom">
        <Veld label="Eis" hint="Eén toetsbare eis per regel (moet / mag niet)"><Lang waarde={d.tekst} set={z("tekst")} /></Veld>
        <div className="grid3"><Veld label="Bron (wet, norm + clausule, of klant)"><Tekst waarde={d.bron} set={z("bron")} /></Veld><Veld label="Categorie"><Keuze waarde={d.categorie} set={z("categorie")} opties={CATEGORIE} /></Veld>
          <Veld label="Verificatie"><Keuze waarde={d.verificatie} set={z("verificatie")} opties={VERIFICATIE} /></Veld><Veld label="Prioriteit"><Keuze waarde={d.prioriteit} set={z("prioriteit")} opties={["must", "should", "could"]} /></Veld>
          <Veld label="Status"><Keuze leeg={false} waarde={d.status} set={z("status")} opties={["concept", "geverifieerd", "afgekeurd"]} /></Veld></div>
        <Veld label="Bewijs van verificatie" hint="Verwijzing naar testrapport, berekening (CALC-…) of inspectie"><Tekst waarde={d.bewijs} set={z("bewijs")} /></Veld>
        <div className="rij">{eis.id && !ctx.leesrecht && <button className="knop gevaar" onClick={() => { ctx.verwijder(eis); onSluit(); }}><Trash2 size={15} />Verwijderen</button>}<span className="ruimte" />{!ctx.leesrecht && <button className="knop primair" onClick={bewaar}>Opslaan</button>}</div>
        {eis.id && <Revisies id={eis.id} />}
      </div>
    </Modal>
  );
}

/* ---------------- Wijzigingen ---------------- */
function Wijzigingen({ ctx }) {
  const { v } = ctx; const { kennis, gebruiker, toon } = useApp();
  const wijz = v.items.filter((i) => i.soort === "wijziging"); const acties = v.items.filter((i) => i.soort === "actie");
  const [nieuw, setNieuw] = useState(null); const [bezig, setBezig] = useState(null);
  const impact = async (w) => { setBezig(w.id); try { await api(`/api/items/${w.id}/ai/impact`, { method: "POST" }); ctx.herlaad(); } catch (e) { toon(e.message, true); } setBezig(null); };
  const besluit = async (w, b) => { try { await api(`/api/items/${w.id}/besluit`, { method: "POST", body: { besluit: b } }); ctx.herlaad(); toon(`${w.nummer}: ${b}`); } catch (e) { toon(e.message, true); } };
  const magKeuren = ["reviewer", "beheerder"].includes(gebruiker.rol);
  const fasenaam = (id) => kennis.fasen.find((f) => f.id === id)?.naam || id;
  return (
    <>
      <div className="rij" style={{ marginBottom: 12 }}><p className="muted ruimte">Na vrijgave van een fase liggen de gegevens vast (baseline). Wijzigen gaat via een wijzigingsverzoek met impactanalyse; bij goedkeuring worden de geraakte fasen heropend en acties aangemaakt (ISO 9001 §8.5.6).</p>
        {!ctx.leesrecht && <button className="knop primair" onClick={() => setNieuw({ titel: "", omschrijving: "", reden: "", vanafFase: "detail" })}><Plus size={15} />Wijzigingsverzoek</button>}</div>
      <div className="kolom">
        {wijz.map((w) => (
          <div key={w.id} className="kaart kolom">
            <div className="rij"><b>{w.nummer}</b><h3 style={{ margin: 0 }}>{w.titel}</h3><Badge soort={w.status}>{w.status}</Badge><span className="ruimte" /><small>{datumTijd(w.created_at)}</small></div>
            <p>{w.omschrijving}</p>{w.reden && <small>Reden: {w.reden}</small>}
            {w.impact && <div className="aipaneel"><div className="rij"><b>Impactanalyse</b><BronLabel {...w.impact} />{w.impact.ingrijpend && <Badge soort="hoog">mogelijk ingrijpend</Badge>}</div>
              <p>{w.impact.samenvatting}</p><small>Heropenen vanaf: <b>{fasenaam(w.impact.vroegsteFase)}</b> · Geraakt: {w.impact.geraakt.join(", ") || "—"}</small>
              <ul>{w.impact.acties.map((a) => <li key={a}>{a}</li>)}</ul><small>{w.impact.toelichting}</small></div>}
            <div className="rij">
              {!ctx.leesrecht && w.status === "ingediend" && <AiKnop onClick={() => impact(w)} bezig={bezig === w.id}>{w.impact ? "Impact opnieuw analyseren" : "Impact analyseren"}</AiKnop>}
              {magKeuren && w.status === "ingediend" && <><button className="knop primair" onClick={() => besluit(w, "goedgekeurd")}>Goedkeuren</button><button className="knop gevaar" onClick={() => besluit(w, "afgewezen")}>Afwijzen</button></>}
              {magKeuren && w.status === "goedgekeurd" && <button className="knop" onClick={() => besluit(w, "afgerond")}>Afronden</button>}
            </div>
          </div>
        ))}
        {wijz.length === 0 && <div className="kaart"><small>Geen wijzigingsverzoeken.</small></div>}
        {acties.length > 0 && <div className="kaart"><h3>Acties</h3>{acties.map((a) => <label key={a.id} className="check"><input type="checkbox" checked={a.status === "gereed"} disabled={ctx.leesrecht} onChange={(e) => ctx.bewaar(a, { status: e.target.checked ? "gereed" : "open" })} /><span>{a.nummer} {a.titel} {a.wijziging && <small>({a.wijziging})</small>}</span></label>)}</div>}
      </div>
      {nieuw && <Modal titel="Nieuw wijzigingsverzoek" onSluit={() => setNieuw(null)}><div className="kolom">
        <Veld label="Titel"><Tekst waarde={nieuw.titel} set={(t) => setNieuw({ ...nieuw, titel: t })} /></Veld>
        <Veld label="Omschrijving van de wijziging"><Lang waarde={nieuw.omschrijving} set={(t) => setNieuw({ ...nieuw, omschrijving: t })} /></Veld>
        <Veld label="Reden"><Tekst waarde={nieuw.reden} set={(t) => setNieuw({ ...nieuw, reden: t })} /></Veld>
        <Veld label="Vermoedelijk heropenen vanaf fase" hint="De impactanalyse kan een eerdere fase aanwijzen; de vroegste wint"><Keuze leeg={false} waarde={nieuw.vanafFase} set={(t) => setNieuw({ ...nieuw, vanafFase: t })} opties={kennis.fasen.map((f) => [f.id, f.naam])} /></Veld>
        <div className="rij"><span className="ruimte" /><button className="knop primair" disabled={!nieuw.titel.trim()} onClick={async () => { if (await ctx.nieuw("wijziging", nieuw)) setNieuw(null); }}>Indienen</button></div></div></Modal>}
    </>
  );
}

/* ---------------- Historie ---------------- */
function Historie({ ctx }) {
  const [log, setLog] = useState([]);
  useEffect(() => { api(`/api/projecten/${ctx.p.id}/audit`).then(setLog); }, [ctx.p.id, ctx.p.updated_at]);
  return (
    <div className="grid2" style={{ gridTemplateColumns: "2fr 1fr" }}>
      <div className="tabelwrap"><table className="tabel"><thead><tr><th>Tijd</th><th>Wie</th><th>Actie</th></tr></thead><tbody>
        {log.map((r, i) => <tr key={i}><td><small>{datumTijd(r.tijd)}</small></td><td>{r.naam || "systeem"}</td><td>{r.actie}{r.details && <div><small>{r.details}</small></div>}</td></tr>)}
      </tbody></table></div>
      <div className="kaart"><h3>Baselines</h3><small>Bevroren stand bij elke goedgekeurde gate.</small>
        {ctx.v.baselines.map((b) => <div key={b.id}><b>{b.fase}</b> · <small>{datumTijd(b.tijd)} · {b.naam}</small></div>)}
        {ctx.v.baselines.length === 0 && <p><small>Nog geen baselines.</small></p>}</div>
    </div>
  );
}
