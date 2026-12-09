import React, { useEffect, useState } from "react";
import { ArrowRight, Eye, EyeOff, LockKeyhole, Mail, HardHat, CalendarDays, Building2, Factory, ChartNoAxesCombined, ClipboardList, Loader2 } from "lucide-react";
import { haalPubliek, inloggen, ROL_NAAM } from "./auth.js";

const ROL_ICOON = { management: ChartNoAxesCombined, binnendienst: CalendarDays, werkvoorbereiding: ClipboardList, buitendienst: HardHat, klant: Factory };
const ROL_UITLEG = {
  management: "Cockpit, directie, klantenbestand en beheer",
  binnendienst: "Aanvragen, planbord en klanten",
  werkvoorbereiding: "Werkvoorbereiding, compliance en paspoorten",
  buitendienst: "Werkbon-app: LMRA, uren, foto's en handtekening",
};

export default function Login({ onIngelogd, melding }) {
  const [soort, setSoort] = useState(() => (location.hash.includes("klant") ? "klant" : "medewerker"));
  const [email, setEmail] = useState("");
  const [wachtwoord, setWachtwoord] = useState("");
  const [toon, setToon] = useState(false);
  const [bezig, setBezig] = useState(false);
  const [fout, setFout] = useState(melding || "");
  const [publiek, setPubliek] = useState({ demoAccounts: false, demo: [] });
  useEffect(() => { haalPubliek().then(setPubliek); }, []);

  const log = async (e, mail = email, pw = wachtwoord) => {
    e?.preventDefault();
    if (!mail || !pw) { setFout("Vul uw e-mailadres en wachtwoord in."); return; }
    setBezig(true); setFout("");
    try { onIngelogd(await inloggen(mail.trim(), pw)); }
    catch (err) { setFout(err.message === "Inloggegevens ongeldig" ? "E-mailadres of wachtwoord klopt niet." : err.message); }
    finally { setBezig(false); }
  };

  const demo = publiek.demo || [];
  const medewerkers = demo.filter((d) => d.rol !== "klant");
  const klanten = demo.filter((d) => d.rol === "klant");
  const zichtbaar = soort === "klant" ? klanten : medewerkers;
  const snel = (d) => {
    setEmail(d.email);
    if (publiek.wachtwoordHint) { setWachtwoord(publiek.wachtwoordHint); log(null, d.email, publiek.wachtwoordHint); }
  };

  return (
    <div className="lg-page">
      <aside className="lg-visual">
        <svg className="lg-visual-c" viewBox="0 0 128 128" aria-hidden="true"><path d="M83.14035 36.42240 A36 36 0 1 0 83.14035 91.57760" fill="none" stroke="currentColor" strokeWidth="16" strokeLinecap="round"/><path d="M61 64H100" fill="none" stroke="currentColor" strokeWidth="14" strokeLinecap="round"/></svg>
        <div className="lg-visual-inner">
          <img className="cw-logo lg-logo" src="/brand/logo-reversed.svg" alt="Clearwork" width="220" height="43" />
          <div className="lg-visual-copy">
            <span className="lg-kicker">Voor industriële dienstverlening</span>
            <h1>Grip op werk.</h1>
            <i className="cw-signal-bar" />
            <p>Van aanvraag tot uitvoering. Opdrachten, mensen en middelen in één samenhangend werkproces.</p>
            <ol className="lg-rollen">
              {[["Werkvoorbereiding", "Wat vraagt het werk?"], ["Binnendienst", "Wat moeten we organiseren?"], ["Buitendienst", "Wat gebeurt er op locatie?"], ["Klanten", "Wat is de voortgang?"], ["Management", "Waar is aandacht nodig?"]].map(([rol, vraag], i) => (
                <li key={rol}><span>0{i + 1}</span><b>{rol}</b><small>{vraag}</small></li>
              ))}
            </ol>
          </div>
          <div className="lg-visual-foot"><span>Demo-omgeving · Industrie Service B.V.</span><span>Clearwork · LaunchLAB</span></div>
        </div>
      </aside>

      <main className="lg-main">
        <div className="lg-card">
          <div className="lg-mobile-brand"><img className="cw-logo" src="/brand/logo-primary.svg" alt="Clearwork" width="180" height="35" /><span className="cw-klantlogo"><img className="lg-company" src="/industrie-service-logo.png" alt="Industrie Service B.V." /></span></div>
          <img className="lg-company-desk" src="/industrie-service-logo.png" alt="Industrie Service B.V." />
          <h2>{soort === "klant" ? "Inloggen klantportaal" : "Inloggen medewerkers"}</h2>
          <p className="lg-sub">{soort === "klant" ? "Volg uw aanvragen, werkbonnen en fabriekspaspoort." : "Toegang tot planning, werkvoorbereiding en de werkbon-app."}</p>

          <div className="lg-switch" role="tablist" aria-label="Soort account">
            <button role="tab" aria-selected={soort === "medewerker"} className={soort === "medewerker" ? "on" : ""} onClick={() => { setSoort("medewerker"); setFout(""); }}><HardHat size={15} /> Medewerker</button>
            <button role="tab" aria-selected={soort === "klant"} className={soort === "klant" ? "on" : ""} onClick={() => { setSoort("klant"); setFout(""); }}><Building2 size={15} /> Klant</button>
          </div>

          <form onSubmit={log} className="lg-form" noValidate>
            <label className="lg-field">
              <span>Zakelijk e-mailadres</span>
              <div><Mail size={17} /><input type="email" autoComplete="username" inputMode="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="naam@bedrijf.nl" required /></div>
            </label>
            <label className="lg-field">
              <span>Wachtwoord</span>
              <div><LockKeyhole size={17} /><input type={toon ? "text" : "password"} autoComplete="current-password" value={wachtwoord} onChange={(e) => setWachtwoord(e.target.value)} placeholder="••••••••••••" required />
                <button type="button" className="lg-oog" onClick={() => setToon((x) => !x)} aria-label={toon ? "Wachtwoord verbergen" : "Wachtwoord tonen"}>{toon ? <EyeOff size={17} /> : <Eye size={17} />}</button></div>
            </label>
            {fout && <div className="lg-fout" role="alert">{fout}</div>}
            <button type="submit" className="lg-submit" disabled={bezig}>{bezig ? <><Loader2 size={18} className="lg-spin" /> Bezig met inloggen…</> : <>Inloggen <ArrowRight size={18} /></>}</button>
            <p className="lg-hulp">Wachtwoord vergeten of nog geen account? Neem contact op met Industrie Service — wij maken uw account aan.</p>
          </form>

          {publiek.demoAccounts && zichtbaar.length > 0 && (
            <div className="lg-demo">
              <div className="lg-demo-kop"><span>Demo-accounts</span><small>{publiek.wachtwoordHint ? "Klik om direct in te loggen" : "Wachtwoord: zie DEMO_PASSWORD"}</small></div>
              <div className="lg-demo-lijst">
                {zichtbaar.map((d) => {
                  const I = ROL_ICOON[d.rol] || Building2;
                  return (
                    <button key={d.email} type="button" onClick={() => snel(d)} disabled={bezig}>
                      <span className="lg-demo-icoon"><I size={16} /></span>
                      <span className="lg-demo-tekst"><b>{d.rol === "klant" ? d.naam.match(/\((.*)\)/)?.[1] || d.naam : ROL_NAAM[d.rol]}</b><small>{d.rol === "klant" ? d.naam.replace(/\s*\(.*\)/, "") : ROL_UITLEG[d.rol]}</small></span>
                      <ArrowRight size={15} />
                    </button>
                  );
                })}
              </div>
              <p className="lg-demo-noot">Fictieve demo-bedrijven en -personen. Zet <code>DEMO_ACCOUNTS=0</code> in productie.</p>
            </div>
          )}
        </div>
        <footer className="lg-foot">© Industrie Service B.V. · Oosterhorn 30A, Farmsum · Platform door Clearwork</footer>
      </main>
    </div>
  );
}
