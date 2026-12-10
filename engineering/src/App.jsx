import { useEffect, useMemo, useState } from "react";
import { FolderKanban, BookOpen, Calculator, Users, LogOut, Plus, ShieldCheck, Sparkles } from "lucide-react";
import { api } from "./api.js";
import { AppCtx, useApp, Modal, Veld, Tekst, Lang, Keuze, Badge, useToast } from "./ui.jsx";
import Project from "./Project.jsx";
import { RekenForm } from "./Berekeningen.jsx";

function Login({ onIn }) {
  const [email, setEmail] = useState(""); const [pw, setPw] = useState(""); const [fout, setFout] = useState("");
  const verstuur = async (e) => {
    e.preventDefault(); setFout("");
    try { const r = await api("/api/login", { method: "POST", body: { email, wachtwoord: pw } }); onIn(r.gebruiker); }
    catch (x) { setFout(x.message); }
  };
  return (
    <div className="login">
      <form className="kaart kolom" onSubmit={verstuur}>
        <img src="/clearwork-symbol.svg" alt="" width="48" height="48" />
        <span className="signaalbalk" />
        <h1>Clearwork Engineering</h1>
        <p className="muted">Engineeringproces, risicobeoordeling en CE-dossier, met AI-ondersteuning.</p>
        <Veld label="E-mailadres"><input type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="username" required /></Veld>
        <Veld label="Wachtwoord"><input type="password" value={pw} onChange={(e) => setPw(e.target.value)} autoComplete="current-password" required /></Veld>
        {fout && <p style={{ color: "var(--rood)" }}>{fout}</p>}
        <button className="knop primair" type="submit">Inloggen</button>
      </form>
    </div>
  );
}

function NieuwProject({ onKlaar, onSluit }) {
  const [d, setD] = useState({ naam: "", klant: "", machinetype: "", omschrijving: "", datumInHandel: "" });
  const z = (k) => (v) => setD({ ...d, [k]: v });
  const { toon } = useApp();
  const maak = async () => { try { const r = await api("/api/projecten", { method: "POST", body: d }); onKlaar(r.project.id); } catch (e) { toon(e.message, true); } };
  return (
    <Modal titel="Nieuw engineeringproject" onSluit={onSluit}>
      <div className="kolom">
        <div className="grid2"><Veld label="Projectnaam"><Tekst waarde={d.naam} set={z("naam")} autoFocus /></Veld><Veld label="Klant"><Tekst waarde={d.klant} set={z("klant")} /></Veld></div>
        <div className="grid2"><Veld label="Machinetype"><Tekst waarde={d.machinetype} set={z("machinetype")} placeholder="bv. palletiseercel, hydraulische pers" /></Veld>
          <Veld label="Geplande datum in de handel / ingebruikname" hint="Bepaalt Machinerichtlijn of Machineverordening"><input type="date" value={d.datumInHandel} onChange={(e) => z("datumInHandel")(e.target.value)} /></Veld></div>
        <Veld label="Omschrijving" hint="Wat doet de machine, hoe werkt hij, welke energiebronnen? Hoe vollediger, hoe beter de AI-voorstellen."><Lang waarde={d.omschrijving} set={z("omschrijving")} /></Veld>
        <div className="rij"><span className="ruimte" /><button className="knop primair" onClick={maak} disabled={!d.naam.trim()}>Project aanmaken</button></div>
      </div>
    </Modal>
  );
}

function Projecten({ open }) {
  const [lijst, setLijst] = useState(null); const [nieuw, setNieuw] = useState(false); const [zoek, setZoek] = useState("");
  const { gebruiker, kennis } = useApp();
  useEffect(() => { api("/api/projecten").then(setLijst).catch(() => setLijst([])); }, []);
  const fasenaam = (id) => kennis.fasen.find((f) => f.id === id)?.naam || id;
  const gefilterd = (lijst || []).filter((p) => `${p.code} ${p.naam} ${p.klant} ${p.machinetype}`.toLowerCase().includes(zoek.toLowerCase()));
  return (
    <>
      <div className="kopregel">
        <div><span className="signaalbalk" /><h1>Projecten</h1><p className="muted">Elk project doorloopt negen fasen met gates en vier-ogencontrole.</p></div>
        <div className="rij"><input type="text" placeholder="Zoeken…" value={zoek} onChange={(e) => setZoek(e.target.value)} style={{ width: 220 }} />
          {gebruiker.rol !== "lezer" && <button className="knop primair" onClick={() => setNieuw(true)}><Plus size={16} />Nieuw project</button>}</div>
      </div>
      {!lijst ? <p>Laden…</p> : gefilterd.length === 0 ? <div className="kaart"><p>Nog geen projecten. Maak er een aan om te beginnen.</p></div> : (
        <div className="grid2">
          {gefilterd.map((p) => (
            <div key={p.id} className="kaart klik kolom" onClick={() => open(p.id)}>
              <div className="rij"><small>{p.code}</small><span className="ruimte" /><Badge soort={p.regime === "MVO" ? "" : "oranje"}>{p.regime === "MVO" ? "Machineverordening" : "Machinerichtlijn"}</Badge></div>
              <h3>{p.naam}</h3>
              <small>{[p.klant, p.machinetype].filter(Boolean).join(" · ")}</small>
              <div className="fasen" style={{ gridTemplateColumns: "repeat(9,1fr)", margin: "4px 0" }}>
                {kennis.fasen.map((f) => <div key={f.id} title={f.naam} className={`fase ${p.gates?.[f.id]?.status || ""} ${p.fase === f.id ? "huidig" : ""}`} style={{ padding: 3 }}><div className="streep" /></div>)}
              </div>
              <div className="rij"><Badge>{fasenaam(p.fase)}</Badge><small>{p.kpi.eisen} eisen · {p.kpi.gevaren} gevaren · {p.kpi.sfOk}/{p.kpi.sf} SF ok</small>
                {p.kpi.restHoog > 0 && <Badge soort="hoog">{p.kpi.restHoog} hoog restrisico</Badge>}{p.kpi.wijzigingenOpen > 0 && <Badge soort="oranje">{p.kpi.wijzigingenOpen} wijziging(en)</Badge>}</div>
            </div>
          ))}
        </div>
      )}
      {nieuw && <NieuwProject onSluit={() => setNieuw(false)} onKlaar={(id) => { setNieuw(false); open(id); }} />}
    </>
  );
}

function Bibliotheek() {
  const { kennis } = useApp(); const [zoek, setZoek] = useState(""); const [dom, setDom] = useState("");
  const domeinen = [...new Set(kennis.normen.map((n) => n.domein))].sort();
  const z = zoek.toLowerCase();
  const normen = kennis.normen.filter((n) => (!dom || n.domein === dom) && `${n.code} ${n.titel} ${n.clausules.join(" ")}`.toLowerCase().includes(z));
  return (
    <>
      <div className="kopregel"><div><span className="signaalbalk" /><h1>Normenbibliotheek</h1>
        <p className="muted">Wetgeving en normen met clausuleverwijzingen (peildatum {kennis.peildatum}). Geen normtekst: raadpleeg de officiële uitgave via NEN. Controleer de geharmoniseerde status in het Publicatieblad van de EU.</p></div>
        <div className="rij"><input type="text" placeholder="Zoek op nummer, titel of clausule…" value={zoek} onChange={(e) => setZoek(e.target.value)} style={{ width: 280 }} /><Keuze waarde={dom} set={setDom} opties={domeinen} /></div></div>
      <h2>Wetgeving</h2>
      <div className="grid2" style={{ marginBottom: 24 }}>
        {kennis.wetgeving.filter((w) => `${w.code} ${w.titel} ${w.toelichting}`.toLowerCase().includes(z)).map((w) => (
          <div key={w.id} className="kaart"><div className="rij"><b>{w.code}</b><Badge soort="grijs">{w.soort}</Badge></div><h3 style={{ marginTop: 6 }}>{w.titel}</h3><p>{w.toelichting}</p>
            <ul>{w.verwijzingen.map((v) => <li key={v}><small>{v}</small></li>)}</ul></div>
        ))}
      </div>
      <h2>Normen</h2>
      <div className="tabelwrap"><table className="tabel"><thead><tr><th>Norm</th><th>Type</th><th>Titel en clausules</th><th>Domein</th></tr></thead><tbody>
        {normen.map((n) => <tr key={n.code}><td><b>{n.code}</b></td><td><Badge soort="grijs">{n.type}</Badge></td><td>{n.titel}{n.clausules.length > 0 && <div><small>{n.clausules.join(" · ")}</small></div>}{n.opmerking && <div><small style={{ color: "var(--oranje)" }}>{n.opmerking}</small></div>}</td><td>{n.domein}</td></tr>)}
      </tbody></table></div>
    </>
  );
}

function Rekenmodules() {
  const { kennis } = useApp();
  return (
    <>
      <div className="kopregel"><div><span className="signaalbalk" /><h1>Rekenmodules</h1><p className="muted">Snel rekenen zonder project. Om een berekening vast te leggen en te laten beoordelen, gebruik je het tabblad Berekeningen in een project.</p></div></div>
      <div className="grid2">{kennis.modules.map((m) => <div key={m.id} className="kaart"><h3>{m.naam}</h3><small>{m.norm}</small><RekenForm module={m} /></div>)}</div>
    </>
  );
}

function Gebruikers() {
  const { kennis, toon } = useApp(); const [lijst, setLijst] = useState([]); const [d, setD] = useState({ naam: "", email: "", rol: "engineer", wachtwoord: "" });
  const laad = () => api("/api/gebruikers").then(setLijst);
  useEffect(() => { laad(); }, []);
  const maak = async () => { try { await api("/api/gebruikers", { method: "POST", body: d }); setD({ naam: "", email: "", rol: "engineer", wachtwoord: "" }); laad(); toon("Gebruiker aangemaakt"); } catch (e) { toon(e.message, true); } };
  const zet = async (g, body) => { try { await api(`/api/gebruikers/${g.id}`, { method: "PATCH", body }); laad(); } catch (e) { toon(e.message, true); } };
  return (
    <>
      <div className="kopregel"><div><span className="signaalbalk" /><h1>Gebruikers</h1><p className="muted">Reviewers keuren gates, berekeningen, documenten en wijzigingen goed; nooit hun eigen werk.</p></div></div>
      <div className="tabelwrap" style={{ marginBottom: 16 }}><table className="tabel"><thead><tr><th>Naam</th><th>E-mail</th><th>Rol</th><th>Actief</th></tr></thead><tbody>
        {lijst.map((g) => <tr key={g.id}><td>{g.naam}</td><td>{g.email}</td><td><Keuze leeg={false} waarde={g.rol} set={(rol) => zet(g, { rol })} opties={Object.entries(kennis.rollen)} /></td><td><input type="checkbox" checked={!!g.actief} onChange={(e) => zet(g, { actief: e.target.checked })} /></td></tr>)}
      </tbody></table></div>
      <div className="kaart kolom"><h3>Gebruiker toevoegen</h3>
        <div className="grid3"><Veld label="Naam"><Tekst waarde={d.naam} set={(v) => setD({ ...d, naam: v })} /></Veld><Veld label="E-mail"><Tekst waarde={d.email} set={(v) => setD({ ...d, email: v })} /></Veld>
          <Veld label="Rol"><Keuze leeg={false} waarde={d.rol} set={(v) => setD({ ...d, rol: v })} opties={Object.entries(kennis.rollen)} /></Veld>
          <Veld label="Startwachtwoord" hint="Minimaal 12 tekens"><input type="password" value={d.wachtwoord} onChange={(e) => setD({ ...d, wachtwoord: e.target.value })} /></Veld></div>
        <div><button className="knop primair" onClick={maak}>Toevoegen</button></div></div>
    </>
  );
}

export default function App() {
  const [gebruiker, setGebruiker] = useState(undefined);
  const [kennis, setKennis] = useState(null);
  const [route, setRoute] = useState(() => leesRoute());
  const [toon, toastEl] = useToast();
  useEffect(() => { api("/api/ik").then((r) => setGebruiker(r.gebruiker)).catch(() => setGebruiker(null)); }, []);
  useEffect(() => { if (gebruiker) api("/api/kennis").then(setKennis); }, [gebruiker]);
  useEffect(() => { const f = () => setRoute(leesRoute()); window.addEventListener("popstate", f); return () => window.removeEventListener("popstate", f); }, []);
  const ga = (pad) => { history.pushState(null, "", pad); setRoute(leesRoute()); window.scrollTo(0, 0); };
  const ctx = useMemo(() => ({ gebruiker, kennis, toon, ga }), [gebruiker, kennis, toon]);

  if (gebruiker === undefined) return null;
  if (!gebruiker) return <Login onIn={setGebruiker} />;
  if (!kennis) return <p style={{ padding: 24 }}>Laden…</p>;
  const uit = async () => { await api("/api/logout", { method: "POST" }); setGebruiker(null); };
  const nav = [["projecten", "/", FolderKanban, "Projecten"], ["normen", "/normen", BookOpen, "Normenbibliotheek"], ["reken", "/reken", Calculator, "Rekenmodules"],
    ...(gebruiker.rol === "beheerder" ? [["gebruikers", "/gebruikers", Users, "Gebruikers"]] : [])];
  return (
    <AppCtx.Provider value={ctx}>
      <div className="shell">
        <nav className="side" aria-label="Hoofdmenu">
          <div className="merk"><img src="/clearwork-symbol.svg" alt="" /><div><b>Clearwork</b><span>Engineering</span></div></div>
          {nav.map(([id, pad, Icon, naam]) => <button key={id} className={route.pagina === id || (id === "projecten" && route.pagina === "project") ? "actief" : ""} onClick={() => ga(pad)}><Icon size={18} />{naam}</button>)}
          <div className="onder kolom">
            <span className="rij">{kennis.ai.actief ? <><Sparkles size={14} />AI: {kennis.ai.model}</> : <><ShieldCheck size={14} />AI uit (regelgebaseerd)</>}</span>
            <span>{gebruiker.naam} · {kennis.rollen[gebruiker.rol]}</span>
            <button onClick={uit}><LogOut size={16} />Uitloggen</button>
          </div>
        </nav>
        <main className="main">
          {route.pagina === "project" ? <Project id={route.id} tab={route.tab} />
            : route.pagina === "normen" ? <Bibliotheek />
              : route.pagina === "reken" ? <Rekenmodules />
                : route.pagina === "gebruikers" ? <Gebruikers />
                  : <Projecten open={(id) => ga(`/project/${id}`)} />}
        </main>
      </div>
      {toastEl}
    </AppCtx.Provider>
  );
}

function leesRoute() {
  const d = location.pathname.split("/").filter(Boolean);
  if (d[0] === "project" && d[1]) return { pagina: "project", id: d[1], tab: d[2] || "overzicht" };
  return { pagina: d[0] || "projecten" };
}
