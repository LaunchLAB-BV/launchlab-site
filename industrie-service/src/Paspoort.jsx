// Fabriekspaspoort (weergave + bewerken) en het Klantenbestand voor interne rollen.
import React, { useMemo, useState } from "react";
import {
  Building2, ShieldCheck, MapPin, PenLine, FlaskConical, Factory, Users, Search, Plus, X, Save,
  CheckCircle2, Clock, AlertTriangle, Phone, Mail, ChevronRight, ArrowLeft, Trash2, ExternalLink, ClipboardList,
} from "lucide-react";
import { PBM_LIJST, SECTOREN, paspoortScore, klantMatch, nieuweKlant } from "./klanten.js";
import "./klanten.css";

const STATUS_LABEL = { raamcontract: "Raamcontract", actief: "Actieve klant", prospect: "Prospect" };
const JNE = [["ja", "Ja"], ["nee", "Nee"], ["", "Onbekend"]];

export function ScoreRing({ pct, size = 54 }) {
  const r = (size - 8) / 2, omtrek = 2 * Math.PI * r;
  const kleur = pct >= 80 ? "var(--cw-green)" : pct >= 50 ? "#c38a17" : "#c83b35";
  return (
    <span className="kb-ring" style={{ width: size, height: size }} title={`Fabriekspaspoort ${pct}% compleet`}>
      <svg width={size} height={size} aria-hidden="true">
        <circle cx={size / 2} cy={size / 2} r={r} stroke="#e5e9e9" strokeWidth="6" fill="none" />
        <circle cx={size / 2} cy={size / 2} r={r} stroke={kleur} strokeWidth="6" fill="none" strokeLinecap="round"
          strokeDasharray={omtrek} strokeDashoffset={omtrek * (1 - pct / 100)} transform={`rotate(-90 ${size / 2} ${size / 2})`} />
      </svg>
      <b>{pct}%</b>
    </span>
  );
}

function Veld({ label, children, breed }) {
  return <label className={"kb-veld" + (breed ? " breed" : "")}><span>{label}</span>{children}</label>;
}
const Invoer = ({ v, z, ...p }) => <input value={v ?? ""} onChange={(e) => z(e.target.value)} {...p} />;
const Tekst = ({ v, z, ...p }) => <textarea rows={2} value={v ?? ""} onChange={(e) => z(e.target.value)} {...p} />;
function Keuze({ v, z, opties }) {
  return <div className="kb-seg">{opties.map(([w, l]) => <button type="button" key={l} className={v === w ? "on" : ""} onClick={() => z(w)}>{l}</button>)}</div>;
}

function Blok({ icoon: I, titel, children, actie }) {
  return (
    <section className="kb-blok">
      <header><span className="kb-blok-icoon"><I size={16} /></span><h3>{titel}</h3>{actie}</header>
      {children}
    </section>
  );
}
function Rij({ k, v }) {
  return <div className="kb-rij"><span>{k}</span><b className={v ? "" : "leeg"}>{v || "Nog niet vastgelegd"}</b></div>;
}

/** Volledige weergave van één fabriekspaspoort; met `opslaan` wordt het bewerkbaar. */
export function PaspoortWeergave({ klant, opslaan, compact = false, beheer = false }) {
  const [concept, setConcept] = useState(null);
  const k = concept || klant;
  const score = paspoortScore(k);
  const zet = (pad, waarde) => setConcept((o) => {
    const basis = structuredClone(o || klant);
    const delen = pad.split(".");
    let doel = basis;
    for (const d of delen.slice(0, -1)) doel = doel[d] = doel[d] || {};
    doel[delen.at(-1)] = waarde;
    return basis;
  });
  const lijst = (naam, idx, veld, waarde) => setConcept((o) => {
    const basis = structuredClone(o || klant);
    basis[naam][idx] = { ...basis[naam][idx], [veld]: waarde };
    return basis;
  });
  const voegToe = (naam, item) => setConcept((o) => { const b = structuredClone(o || klant); b[naam] = [...(b[naam] || []), item]; return b; });
  const verwijder = (naam, idx) => setConcept((o) => { const b = structuredClone(o || klant); b[naam] = b[naam].filter((_, i) => i !== idx); return b; });
  const bewerken = Boolean(concept);
  const bewaar = () => { opslaan({ ...concept, bijgewerkt: new Date().toISOString().slice(0, 10) }); setConcept(null); };

  const goedkeurders = (k.contacten || []).filter((c) => c.goedkeurder);

  return (
    <div className={"kb-paspoort" + (compact ? " compact" : "")}>
      <div className="kb-pp-kop">
        <ScoreRing pct={score.pct} size={64} />
        <div className="kb-pp-titel">
          <span className="cw-kicker">Fabriekspaspoort</span>
          <h2>{k.naam}</h2>
          <p>{[k.locatie, k.plaats].filter(Boolean).join(" · ") || "Locatie nog niet vastgelegd"} · bijgewerkt {k.bijgewerkt || "—"}</p>
        </div>
        {opslaan && (bewerken
          ? <div className="kb-pp-acties"><button className="cw-btn-ghost" onClick={() => setConcept(null)}><X size={15} /> Annuleren</button><button className="cw-btn-primary" onClick={bewaar}><Save size={15} /> Opslaan</button></div>
          : <div className="kb-pp-acties"><button className="cw-btn-primary" onClick={() => setConcept(structuredClone(klant))}><PenLine size={15} /> Paspoort bewerken</button></div>)}
      </div>
      {score.ontbreekt.length > 0 && (
        <div className="kb-ontbreekt"><AlertTriangle size={15} /><div><b>Nog aanvullen voor een vlotte inzet:</b> {score.ontbreekt.join(" · ")}</div></div>
      )}

      {bewerken && beheer && (
        <Blok icoon={Building2} titel="Bedrijfsgegevens">
          <div className="kb-grid">
            <Veld label="Bedrijfsnaam"><Invoer v={k.naam} z={(v) => zet("naam", v)} /></Veld>
            <Veld label="Sector"><select value={k.sector} onChange={(e) => zet("sector", e.target.value)}>{SECTOREN.map((s) => <option key={s}>{s}</option>)}</select></Veld>
            <Veld label="Relatie"><select value={k.status} onChange={(e) => zet("status", e.target.value)}>{Object.entries(STATUS_LABEL).map(([w, l]) => <option key={w} value={w}>{l}</option>)}</select></Veld>
            <Veld label="Contract / afspraken"><Invoer v={k.contract} z={(v) => zet("contract", v)} /></Veld>
            <Veld label="Terrein / locatie"><Invoer v={k.locatie} z={(v) => zet("locatie", v)} /></Veld>
            <Veld label="Plaats"><Invoer v={k.plaats} z={(v) => zet("plaats", v)} /></Veld>
            <Veld label="Adres"><Invoer v={k.adres} z={(v) => zet("adres", v)} /></Veld>
            <Veld label="Afstand vanaf Farmsum (km)"><Invoer type="number" v={k.afstand} z={(v) => zet("afstand", Number(v) || 0)} /></Veld>
            <Veld label="Andere schrijfwijzen (komma-gescheiden)" breed><Invoer v={(k.aliassen || []).join(", ")} z={(v) => zet("aliassen", v.split(",").map((x) => x.trim()).filter(Boolean))} /></Veld>
          </div>
        </Blok>
      )}

      <div className="kb-blokken">
        <Blok icoon={Building2} titel="Aanmelden & toegang">
          {bewerken ? (
            <div className="kb-grid">
              <Veld label="Poort"><Invoer v={k.toegang?.poort} z={(v) => zet("toegang.poort", v)} /></Veld>
              <Veld label="Werktijden"><Invoer v={k.toegang?.werktijden} z={(v) => zet("toegang.werktijden", v)} /></Veld>
              <Veld label="Melden bij" breed><Invoer v={k.toegang?.melden} z={(v) => zet("toegang.melden", v)} /></Veld>
              <Veld label="Toegangsinstructie" breed><Tekst v={k.toegang?.instructie} z={(v) => zet("toegang.instructie", v)} /></Veld>
              <Veld label="Parkeren / opstelplaats" breed><Invoer v={k.toegang?.parkeren} z={(v) => zet("toegang.parkeren", v)} /></Veld>
              <Veld label="Veiligheidsfilm verplicht"><Keuze v={k.toegang?.veiligheidsfilm} z={(v) => zet("toegang.veiligheidsfilm", v)} opties={JNE} /></Veld>
            </div>
          ) : (
            <>
              <Rij k="Poort" v={k.toegang?.poort} /><Rij k="Melden" v={k.toegang?.melden} /><Rij k="Werktijden" v={k.toegang?.werktijden} />
              <Rij k="Instructie" v={k.toegang?.instructie} /><Rij k="Parkeren" v={k.toegang?.parkeren} />
              <Rij k="Veiligheidsfilm" v={{ ja: "Verplicht", nee: "Niet nodig" }[k.toegang?.veiligheidsfilm]} />
            </>
          )}
        </Blok>

        <Blok icoon={ShieldCheck} titel="Veiligheid & PBM">
          {bewerken ? (
            <div className="kb-grid">
              <Veld label="Verplichte PBM" breed>
                <div className="kb-chips">{PBM_LIJST.map((p) => {
                  const aan = (k.veiligheid?.pbm || []).includes(p);
                  return <button type="button" key={p} className={aan ? "on" : ""} onClick={() => zet("veiligheid.pbm", aan ? k.veiligheid.pbm.filter((x) => x !== p) : [...(k.veiligheid?.pbm || []), p])}>{p}</button>;
                })}</div>
              </Veld>
              <Veld label="Aanvullende PBM" breed><Invoer v={k.veiligheid?.extraPbm} z={(v) => zet("veiligheid.extraPbm", v)} /></Veld>
              <Veld label="ATEX-zones aanwezig"><Keuze v={k.veiligheid?.atex} z={(v) => zet("veiligheid.atex", v)} opties={JNE} /></Veld>
              <Veld label="Aardingspunten"><Keuze v={k.veiligheid?.aarding} z={(v) => zet("veiligheid.aarding", v)} opties={JNE} /></Veld>
              <Veld label="ATEX-toelichting" breed><Invoer v={k.veiligheid?.atexToelichting} z={(v) => zet("veiligheid.atexToelichting", v)} /></Veld>
              <Veld label="Vrijgave / werkvergunning" breed><Invoer v={k.veiligheid?.vrijgave} z={(v) => zet("veiligheid.vrijgave", v)} /></Veld>
              <Veld label="Gasmeting" breed><Invoer v={k.veiligheid?.gasmeting} z={(v) => zet("veiligheid.gasmeting", v)} /></Veld>
            </div>
          ) : (
            <>
              <div className="kb-chips lezen">{(k.veiligheid?.pbm || []).map((p) => <span key={p}>{p}</span>)}</div>
              <Rij k="Aanvullend" v={k.veiligheid?.extraPbm} />
              <Rij k="ATEX" v={k.veiligheid?.atex === "ja" ? (k.veiligheid.atexToelichting || "Ja") : k.veiligheid?.atex === "nee" ? "Geen ATEX-zone" : ""} />
              <Rij k="Aarding" v={{ ja: "Aardingspunten aanwezig", nee: "Geen aardingspunten" }[k.veiligheid?.aarding]} />
              <Rij k="Vrijgave" v={k.veiligheid?.vrijgave} /><Rij k="Gasmeting" v={k.veiligheid?.gasmeting} />
            </>
          )}
        </Blok>

        <Blok icoon={MapPin} titel="Lossen & afvoer">
          {bewerken ? (
            <div className="kb-grid">
              <Veld label="Loslocatie bedrijfswater" breed><Invoer v={k.afvoer?.bedrijfswater} z={(v) => zet("afvoer.bedrijfswater", v)} /></Veld>
              <Veld label="Intern lossen mogelijk"><Keuze v={k.afvoer?.lossenIntern} z={(v) => zet("afvoer.lossenIntern", v)} opties={JNE} /></Veld>
              <Veld label="Externe afvoer"><Invoer v={k.afvoer?.lossenExtern} z={(v) => zet("afvoer.lossenExtern", v)} /></Veld>
              <Veld label="Verwerker" breed><Invoer v={k.afvoer?.verwerker} z={(v) => zet("afvoer.verwerker", v)} /></Veld>
            </div>
          ) : (
            <>
              <Rij k="Bedrijfswater" v={k.afvoer?.bedrijfswater} />
              <Rij k="Intern lossen" v={{ ja: "Mogelijk", nee: "Niet mogelijk" }[k.afvoer?.lossenIntern]} />
              <Rij k="Extern" v={k.afvoer?.lossenExtern} /><Rij k="Verwerker" v={k.afvoer?.verwerker} />
            </>
          )}
        </Blok>

        <Blok icoon={PenLine} titel="Contactpersonen & goedkeurders" actie={bewerken && <button className="kb-mini" onClick={() => voegToe("contacten", { naam: "", rol: "", tel: "", email: "", goedkeurder: false })}><Plus size={13} /> Contact</button>}>
          {(k.contacten || []).length === 0 && !bewerken && <Rij k="Contact" v="" />}
          {(k.contacten || []).map((c, i) => bewerken ? (
            <div className="kb-lijstedit" key={i}>
              <Invoer placeholder="Naam" v={c.naam} z={(v) => lijst("contacten", i, "naam", v)} />
              <Invoer placeholder="Functie" v={c.rol} z={(v) => lijst("contacten", i, "rol", v)} />
              <Invoer placeholder="Telefoon" v={c.tel} z={(v) => lijst("contacten", i, "tel", v)} />
              <Invoer placeholder="E-mail" v={c.email} z={(v) => lijst("contacten", i, "email", v)} />
              <label className="kb-check"><input type="checkbox" checked={Boolean(c.goedkeurder)} onChange={(e) => lijst("contacten", i, "goedkeurder", e.target.checked)} /> Mag werkbon tekenen</label>
              <button className="kb-mini rood" onClick={() => verwijder("contacten", i)} aria-label="Contact verwijderen"><Trash2 size={13} /></button>
            </div>
          ) : (
            <div className="kb-contact" key={i}>
              <span className="kb-avatar">{(c.naam || "?").split(" ").filter((x) => x && x[0] === x[0].toUpperCase()).map((x) => x[0]).join("").slice(0, 2).toUpperCase()}</span>
              <div><b>{c.naam}</b><small>{c.rol}{c.goedkeurder ? " · goedkeurder" : ""}</small></div>
              {c.tel && <a href={`tel:${c.tel.replace(/\s/g, "")}`} aria-label={`Bel ${c.naam}`}><Phone size={14} /> <span>{c.tel}</span></a>}
              {c.email && <a href={`mailto:${c.email}`} aria-label={`Mail ${c.naam}`}><Mail size={14} /></a>}
            </div>
          ))}
          {!bewerken && goedkeurders.length === 0 && <div className="kb-waarschuw">Geen goedkeurder vastgelegd: werkbonnen kunnen niet digitaal worden afgetekend.</div>}
        </Blok>
      </div>

      <Blok icoon={Factory} titel={`Installaties (${(k.installaties || []).length})`} actie={bewerken && <button className="kb-mini" onClick={() => voegToe("installaties", { id: "", naam: "", type: "", locatie: "", status: "ok", laatste: "", volgende: "" })}><Plus size={13} /> Installatie</button>}>
        {(k.installaties || []).length === 0 && !bewerken && <p className="kb-leeg">Nog geen installaties vastgelegd.</p>}
        <div className="kb-tabel">
          {(k.installaties || []).map((a, i) => bewerken ? (
            <div className="kb-lijstedit" key={i}>
              <Invoer placeholder="Code (bv. TK-101)" v={a.id} z={(v) => lijst("installaties", i, "id", v.toUpperCase())} />
              <Invoer placeholder="Naam" v={a.naam} z={(v) => lijst("installaties", i, "naam", v)} />
              <Invoer placeholder="Type" v={a.type} z={(v) => lijst("installaties", i, "type", v)} />
              <Invoer placeholder="Locatie" v={a.locatie} z={(v) => lijst("installaties", i, "locatie", v)} />
              <select value={a.status} onChange={(e) => lijst("installaties", i, "status", e.target.value)}><option value="ok">In orde</option><option value="aandacht">Aandacht</option><option value="gepland">Stop gepland</option></select>
              <button className="kb-mini rood" onClick={() => verwijder("installaties", i)} aria-label="Installatie verwijderen"><Trash2 size={13} /></button>
            </div>
          ) : (
            <div className="kb-tabelrij" key={i}>
              <code className="kb-tag">{a.id}</code>
              <div className="kb-tabel-hoofd"><b>{a.naam}</b><small>{[a.type, a.locatie].filter(Boolean).join(" · ")}</small></div>
              <small className="kb-tabel-meta">{a.laatste && <>Laatste {a.laatste}<br /></>}{a.volgende && <>Volgende {a.volgende}</>}</small>
              <span className={"kb-status " + a.status}>{{ ok: "In orde", aandacht: "Aandacht", gepland: "Stop gepland" }[a.status] || a.status}</span>
            </div>
          ))}
        </div>
      </Blok>

      <Blok icoon={FlaskConical} titel="Producten & afvalstroomnummers" actie={bewerken && <button className="kb-mini" onClick={() => voegToe("producten", { naam: "", asn: "", status: "geen", msds: false, agressief: false })}><Plus size={13} /> Product</button>}>
        {(k.producten || []).length === 0 && !bewerken && <p className="kb-leeg">Nog geen producten vastgelegd.</p>}
        <div className="kb-tabel">
          {(k.producten || []).map((p, i) => bewerken ? (
            <div className="kb-lijstedit" key={i}>
              <Invoer placeholder="Product" v={p.naam} z={(v) => lijst("producten", i, "naam", v)} />
              <Invoer placeholder="Afvalstroomnummer (ASN)" v={p.asn} z={(v) => lijst("producten", i, "asn", v)} />
              <select value={p.status} onChange={(e) => lijst("producten", i, "status", e.target.value)}><option value="geregeld">ASN geregeld</option><option value="loopt">Analyse loopt</option><option value="geen">Niet geregeld</option></select>
              <label className="kb-check"><input type="checkbox" checked={Boolean(p.msds)} onChange={(e) => lijst("producten", i, "msds", e.target.checked)} /> VIB/MSDS</label>
              <label className="kb-check"><input type="checkbox" checked={Boolean(p.agressief)} onChange={(e) => lijst("producten", i, "agressief", e.target.checked)} /> Agressief</label>
              <button className="kb-mini rood" onClick={() => verwijder("producten", i)} aria-label="Product verwijderen"><Trash2 size={13} /></button>
            </div>
          ) : (
            <div className="kb-tabelrij" key={i}>
              <FlaskConical size={16} className="kb-tabel-icoon" />
              <div className="kb-tabel-hoofd"><b>{p.naam}</b><small>{p.msds ? "VIB/MSDS aanwezig" : "VIB/MSDS ontbreekt"}{p.agressief ? " · agressief product" : ""}</small></div>
              <small className="kb-tabel-meta mono">{p.asn || "—"}</small>
              <span className={"kb-status " + (p.status === "geregeld" ? "ok" : p.status === "loopt" ? "gepland" : "aandacht")}>{p.status === "geregeld" ? <><CheckCircle2 size={12} /> Geregeld</> : p.status === "loopt" ? <><Clock size={12} /> Analyse loopt</> : "Niet geregeld"}</span>
            </div>
          ))}
        </div>
      </Blok>

      <Blok icoon={ClipboardList} titel="Huisregels" actie={bewerken && <button className="kb-mini" onClick={() => voegToe("regels", "")}><Plus size={13} /> Regel</button>}>
        {bewerken ? (k.regels || []).map((r, i) => (
          <div className="kb-lijstedit kort" key={i}>
            <Invoer v={r} z={(v) => setConcept((o) => { const b = structuredClone(o); b.regels[i] = v; return b; })} />
            <button className="kb-mini rood" onClick={() => verwijder("regels", i)} aria-label="Regel verwijderen"><Trash2 size={13} /></button>
          </div>
        )) : (k.regels || []).length ? <ul className="kb-regels">{k.regels.map((r) => <li key={r}>{r}</li>)}</ul> : <p className="kb-leeg">Geen huisregels vastgelegd.</p>}
      </Blok>
      {bewerken && <div className="kb-pp-acties onder"><button className="cw-btn-ghost" onClick={() => setConcept(null)}>Annuleren</button><button className="cw-btn-primary" onClick={bewaar}><Save size={15} /> Paspoort opslaan</button></div>}
    </div>
  );
}

/** Klantenbestand voor binnendienst, werkvoorbereiding en management. */
export function Klantenbestand({ klanten, setKlanten, aanvragen, opdrachten, bonnen, meld, magBeheren, openPortaal, nieuweAanvraag }) {
  const [zoek, setZoek] = useState("");
  const [filter, setFilter] = useState("alle");
  const [openId, setOpenId] = useState(null);
  const [nieuw, setNieuw] = useState("");

  const verrijkt = useMemo(() => klanten.map((k) => {
    const av = aanvragen.filter((a) => klantMatch(a.klant, k));
    const op = opdrachten.filter((o) => klantMatch(o.klant, k));
    const wb = bonnen.filter((b) => klantMatch(b.klant, k));
    return { k, score: paspoortScore(k), open: av.filter((a) => a.status === "nieuw").length, opdrachten: op.length, bonnen: wb.length, lopend: wb.filter((b) => ["gepland", "uitvoering"].includes(b.status)).length };
  }), [klanten, aanvragen, opdrachten, bonnen]);

  const zichtbaar = verrijkt.filter(({ k, score }) => {
    const t = zoek.trim().toLowerCase();
    if (t && ![k.naam, k.plaats, k.sector, k.locatie, ...(k.aliassen || [])].join(" ").toLowerCase().includes(t)) return false;
    if (filter === "onvolledig") return score.pct < 80;
    if (filter !== "alle") return k.status === filter;
    return true;
  });
  const gem = verrijkt.length ? Math.round(verrijkt.reduce((s, x) => s + x.score.pct, 0) / verrijkt.length) : 0;
  const open = klanten.find((k) => k.id === openId);

  const bewaar = (k) => {
    setKlanten((lijst) => lijst.map((x) => (x.id === k.id ? k : x)));
    meld(`Fabriekspaspoort ${k.naam} bijgewerkt (${paspoortScore(k).pct}% compleet).`);
  };
  const voegToe = (e) => {
    e.preventDefault();
    const naam = nieuw.trim();
    if (!naam) return;
    let k = nieuweKlant(naam);
    if (klanten.some((x) => x.id === k.id)) k = { ...k, id: `${k.id}-${Date.now().toString(36).slice(-4)}` };
    setKlanten((lijst) => [...lijst, k]);
    setNieuw("");
    setOpenId(k.id);
    meld(`${naam} toegevoegd aan het klantenbestand — vul het fabriekspaspoort aan.`);
  };
  const verwijderKlant = (k) => {
    if (!confirm(`${k.naam} uit het klantenbestand verwijderen? Bestaande aanvragen en werkbonnen blijven bewaard.`)) return;
    setKlanten((lijst) => lijst.filter((x) => x.id !== k.id));
    setOpenId(null);
    meld(`${k.naam} verwijderd uit het klantenbestand.`);
  };

  if (open) {
    const x = verrijkt.find((v) => v.k.id === open.id);
    return (
      <main className="cw-page kb-page">
        <button className="kb-terug" onClick={() => setOpenId(null)}><ArrowLeft size={16} /> Klantenbestand</button>
        <div className="kb-detail-kpis">
          <div><small>Relatie</small><b>{STATUS_LABEL[open.status] || open.status}</b><span>{open.contract || "Geen contract vastgelegd"}</span></div>
          <div><small>Nieuwe aanvragen</small><b>{x?.open ?? 0}</b><span>wachten op planning</span></div>
          <div><small>Opdrachten</small><b>{x?.opdrachten ?? 0}</b><span>{x?.lopend ?? 0} werkbon(nen) open</span></div>
          <div className="kb-detail-acties">
            <button className="cw-btn-primary" onClick={() => nieuweAanvraag(open)}><Plus size={15} /> Aanvraag namens klant</button>
            <button className="cw-btn-ghost" onClick={() => openPortaal(open)}><ExternalLink size={15} /> Bekijk klantportaal</button>
          </div>
        </div>
        <PaspoortWeergave klant={open} opslaan={magBeheren ? bewaar : null} beheer />
        {magBeheren && <button className="kb-verwijder" onClick={() => verwijderKlant(open)}><Trash2 size={14} /> Klant verwijderen</button>}
      </main>
    );
  }

  return (
    <main className="cw-page kb-page">
      <div className="cw-page-head">
        <div>
          <div className="cw-breadcrumb">Clearwork <ChevronRight size={12} /> Industrie Service <ChevronRight size={12} /> Klantenbestand</div>
          <h1 className="cw-title">Klantenbestand <span>& fabriekspaspoorten</span></h1>
          <p className="cw-subtitle">Elke industriële klant met toegang, veiligheid, installaties en afvalstromen — zodat de ploeg met complete papieren aanrijdt.</p>
        </div>
      </div>

      <div className="kb-kpis">
        <div><Users size={18} /><b>{klanten.length}</b><span>klanten</span></div>
        <div><ShieldCheck size={18} /><b>{gem}%</b><span>gem. paspoort compleet</span></div>
        <div><AlertTriangle size={18} /><b>{verrijkt.filter((x) => x.score.pct < 80).length}</b><span>paspoorten onvolledig</span></div>
        <div><ClipboardList size={18} /><b>{verrijkt.reduce((s, x) => s + x.open, 0)}</b><span>nieuwe aanvragen</span></div>
      </div>

      <div className="kb-toolbar">
        <label className="kb-zoek"><Search size={16} /><input value={zoek} onChange={(e) => setZoek(e.target.value)} placeholder="Zoek op bedrijf, plaats of sector…" aria-label="Zoek klant" /></label>
        <div className="kb-filters" role="tablist">
          {[["alle", "Alle"], ["raamcontract", "Raamcontract"], ["actief", "Actief"], ["prospect", "Prospect"], ["onvolledig", "Onvolledig"]].map(([w, l]) => (
            <button key={w} role="tab" aria-selected={filter === w} className={filter === w ? "on" : ""} onClick={() => setFilter(w)}>{l}</button>
          ))}
        </div>
        {magBeheren && (
          <form className="kb-nieuw" onSubmit={voegToe}>
            <input value={nieuw} onChange={(e) => setNieuw(e.target.value)} placeholder="Nieuwe klant…" aria-label="Naam nieuwe klant" />
            <button className="cw-btn-primary" disabled={!nieuw.trim()}><Plus size={15} /> Toevoegen</button>
          </form>
        )}
      </div>

      <div className="kb-kaarten">
        {zichtbaar.map(({ k, score, open: nieuwAv, opdrachten: nOp, lopend }) => (
          <button key={k.id} className="kb-kaart" onClick={() => setOpenId(k.id)}>
            <div className="kb-kaart-kop">
              <span className="kb-logo" style={{ background: k.kleur || "var(--cw-green)" }}>{k.naam.replace(/[^A-Za-z ]/g, "").split(" ").filter(Boolean).map((w) => w[0]).join("").slice(0, 2)}</span>
              <div className="kb-kaart-naam"><b>{k.naam}</b><small>{k.sector} · {k.plaats || "—"}</small></div>
              <ScoreRing pct={score.pct} size={46} />
            </div>
            <div className="kb-kaart-badges">
              <span className={"kb-rel " + k.status}>{STATUS_LABEL[k.status] || k.status}</span>
              {k.veiligheid?.atex === "ja" && <span className="kb-rel atex">ATEX</span>}
              {nieuwAv > 0 && <span className="kb-rel nieuw">{nieuwAv} nieuw</span>}
            </div>
            <div className="kb-kaart-feiten">
              <span><MapPin size={13} /> {k.toegang?.poort || "Poort onbekend"}</span>
              <span><Factory size={13} /> {(k.installaties || []).length} installaties</span>
              <span><ClipboardList size={13} /> {nOp} opdrachten{lopend ? ` · ${lopend} open` : ""}</span>
            </div>
            {score.ontbreekt.length > 0 && <div className="kb-kaart-mist">Mist: {score.ontbreekt.slice(0, 3).join(", ")}{score.ontbreekt.length > 3 ? ` +${score.ontbreekt.length - 3}` : ""}</div>}
          </button>
        ))}
        {zichtbaar.length === 0 && <div className="kb-leeg groot">Geen klanten gevonden voor deze selectie.</div>}
      </div>
      <p className="kb-voetnoot">Demo-omgeving: de getoonde bedrijven, personen en installaties zijn fictief.</p>
    </main>
  );
}
