import React, { useEffect, useState } from "react";
import { ArrowRight, Eye, EyeOff, LockKeyhole, Mail, ShieldCheck, HardHat, CalendarDays, Building2, Factory, ChartNoAxesCombined, ClipboardList, Phone, Loader2 } from "lucide-react";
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
        <div className="lg-visual-photo" />
        <div className="lg-visual-inner">
          <div className="lg-brand">
            <img src="/clearwork-symbol.svg" alt="" />
            <div><b>clearwork<span>.</span></b><small>INDUSTRIAL OPERATIONS</small></div>
          </div>
          <div className="lg-visual-copy">
            <span className="lg-kicker"><i /> Industrie Service B.V. · Farmsum</span>
            <h1>Uw probleem is <span>onze uitdaging.</span></h1>
            <p>Eén veilige omgeving voor aanvragen, fabriekspaspoorten, planning, werkbonnen en oplevering — voor kantoor, werkvloer én opdrachtgever.</p>
            <ul>
              <li><ShieldCheck size={17} /> Toegang per rol: iedereen ziet alleen wat nodig is</li>
              <li><Factory size={17} /> Fabriekspaspoort per klant: veilig en compleet op locatie</li>
              <li><HardHat size={17} /> Werkbon-app met LMRA, foto's en digitale handtekening</li>
            </ul>
          </div>
          <div className="lg-visual-foot"><Phone size={14} /> Spoed 24/7: <a href="tel:0596634951">0596 634 951</a></div>
        </div>
      </aside>

      <main className="lg-main">
        <div className="lg-card">
          <div className="lg-mobile-brand"><img src="/clearwork-symbol.svg" alt="" /><b>clearwork<span>.</span></b><img className="lg-company" src="/industrie-service-logo.png" alt="Industrie Service B.V." /></div>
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
