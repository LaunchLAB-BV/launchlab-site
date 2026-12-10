// Engineeringberekeningen. Elke rekenmodule beschrijft zijn invoer (voor het formulier),
// rekent deterministisch en geeft resultaat + stappen + normverwijzing terug.
// Uitkomsten zijn ondersteunend: de engineer blijft verantwoordelijk en een tweede persoon beoordeelt.

const PL = ["a", "b", "c", "d", "e"];
const r2 = (x, n = 2) => Math.round(x * 10 ** n) / 10 ** n;
const getal = (v, naam) => {
  const x = Number(String(v ?? "").replace(",", "."));
  if (!Number.isFinite(x)) throw Object.assign(new Error(`Ongeldige waarde voor ${naam}`), { status: 400 });
  return x;
};

/** PLr volgens de risicograaf van EN ISO 13849-1 bijlage A. */
export function plr({ S, F, P }) {
  const s = S === "S2" ? 1 : 0, f = F === "F2" ? 1 : 0, p = P === "P2" ? 1 : 0;
  return PL[s * 2 + f + p];
}

export const MTTFD_BAND = (j) => (j < 3 ? null : j < 10 ? "laag" : j < 30 ? "middel" : "hoog");
export const DC_BAND = (pct) => (pct < 60 ? "geen" : pct < 90 ? "laag" : pct < 99 ? "middel" : "hoog");

// Vereenvoudigde methode EN ISO 13849-1 (staafdiagram categorie × DCavg × MTTFd).
const PL_TABEL = {
  B: { geen: { laag: "a", middel: "b" } },
  1: { geen: { hoog: "c" } },
  2: { laag: { laag: "a", middel: "b", hoog: "c" }, middel: { laag: "b", middel: "c", hoog: "d" } },
  3: { laag: { laag: "b", middel: "c", hoog: "d" }, middel: { laag: "c", middel: "d", hoog: "d" } },
  4: { hoog: { hoog: "e" } },
};

/** Behaald PL met de vereenvoudigde methode. Retourneert {pl, fouten[]} */
export function behaaldPl({ categorie, mttfd, dc, ccf }) {
  const fouten = [];
  const cat = String(categorie);
  const m = MTTFD_BAND(Number(mttfd));
  const d = DC_BAND(Number(dc));
  if (!m) fouten.push("MTTFd < 3 jaar is niet toegestaan.");
  if (["2", "3", "4"].includes(cat) && Number(ccf) < 65) fouten.push("CCF-score < 65 punten: niet toegestaan voor categorie 2, 3 en 4 (bijlage F).");
  if (cat === "4" && Number(mttfd) > 2500) fouten.push("MTTFd per kanaal wordt voor categorie 4 begrensd op 2500 jaar.");
  const pl = m ? PL_TABEL[cat]?.[d]?.[m] : null;
  if (m && !pl) fouten.push(`Combinatie categorie ${cat}, DCavg ${d}, MTTFd ${m} is in de vereenvoudigde methode niet toegestaan.`);
  return { pl: fouten.length ? null : pl, mttfdBand: m, dcBand: d, fouten };
}

export const plVoldoet = (behaald, vereist) => Boolean(behaald && vereist && PL.indexOf(behaald) >= PL.indexOf(vereist));

export const MODULES = [
  {
    id: "iso13849_plr", naam: "Vereist Performance Level (PLr)", norm: "EN ISO 13849-1:2023 bijlage A",
    invoer: [
      { id: "S", label: "Ernst van letsel", soort: "keuze", opties: [["S1", "S1 — licht, herstelbaar"], ["S2", "S2 — ernstig, onherstelbaar of dodelijk"]] },
      { id: "F", label: "Frequentie/duur blootstelling", soort: "keuze", opties: [["F1", "F1 — zelden tot vaker en/of kort"], ["F2", "F2 — vaak tot continu en/of lang"]] },
      { id: "P", label: "Mogelijkheid om te vermijden", soort: "keuze", opties: [["P1", "P1 — mogelijk onder bepaalde omstandigheden"], ["P2", "P2 — nauwelijks mogelijk"]] },
    ],
    reken(i) {
      const uit = plr(i);
      return { resultaat: { PLr: uit }, oordeel: "info", samenvatting: `PLr = ${uit}`, stappen: [`Pad door risicograaf: ${i.S} → ${i.F} → ${i.P}`, `Vereist PL: ${uit}`] };
    },
  },
  {
    id: "iso13849_pl", naam: "Behaald Performance Level (vereenvoudigd)", norm: "EN ISO 13849-1:2023 §6.2 / bijlagen C, E, F",
    invoer: [
      { id: "categorie", label: "Categorie (architectuur)", soort: "keuze", opties: [["B", "B"], ["1", "1"], ["2", "2"], ["3", "3"], ["4", "4"]] },
      { id: "mttfd", label: "MTTFd per kanaal [jaar]", soort: "getal" },
      { id: "dc", label: "DCavg [%]", soort: "getal" },
      { id: "ccf", label: "CCF-score [punten]", soort: "getal", standaard: 65 },
      { id: "plr", label: "Vereist PLr", soort: "keuze", opties: PL.map((p) => [p, p]) },
    ],
    reken(i) {
      const b = behaaldPl({ categorie: i.categorie, mttfd: getal(i.mttfd, "MTTFd"), dc: getal(i.dc, "DCavg"), ccf: getal(i.ccf ?? 0, "CCF") });
      const ok = plVoldoet(b.pl, i.plr);
      return {
        resultaat: { PL: b.pl || "—", MTTFd: b.mttfdBand || "—", DCavg: b.dcBand },
        oordeel: ok ? "voldoet" : "voldoet niet",
        samenvatting: b.pl ? `PL ${b.pl} ${ok ? "≥" : "<"} PLr ${i.plr}` : "Geen geldig PL",
        stappen: [`MTTFd ${i.mttfd} jaar → ${b.mttfdBand}`, `DCavg ${i.dc}% → ${b.dcBand}`, `Categorie ${i.categorie}`, ...b.fouten, "Verifieer met SISTEMA of de volledige methode (bijlage K) voor de definitieve onderbouwing."],
      };
    },
  },
  {
    id: "mttfd_b10d", naam: "MTTFd uit B10D (slijtende componenten)", norm: "EN ISO 13849-1:2023 bijlage C",
    invoer: [
      { id: "b10d", label: "B10D [schakelingen]", soort: "getal" },
      { id: "dop", label: "Bedrijfsdagen per jaar", soort: "getal", standaard: 220 },
      { id: "hop", label: "Bedrijfsuren per dag", soort: "getal", standaard: 16 },
      { id: "tcyclus", label: "Tijd tussen schakelingen [s]", soort: "getal" },
    ],
    reken(i) {
      const b10d = getal(i.b10d, "B10D"), dop = getal(i.dop, "dop"), hop = getal(i.hop, "hop"), t = getal(i.tcyclus, "tcyclus");
      if (t <= 0) throw Object.assign(new Error("Cyclustijd moet > 0 zijn"), { status: 400 });
      const nop = (dop * hop * 3600) / t;
      const mttfd = b10d / (0.1 * nop);
      const t10d = b10d / nop;
      return {
        resultaat: { nop: Math.round(nop), "MTTFd [jaar]": r2(mttfd, 1), "T10D [jaar]": r2(t10d, 1) },
        oordeel: "info", samenvatting: `MTTFd = ${r2(mttfd, 1)} jaar`,
        stappen: [`nop = dop · hop · 3600 / tcyclus = ${dop} · ${hop} · 3600 / ${t} = ${Math.round(nop)} /jaar`, `MTTFd = B10D / (0,1 · nop) = ${r2(mttfd, 1)} jaar`, `T10D = B10D / nop = ${r2(t10d, 1)} jaar${t10d < 20 ? " → component vervangen vóór T10D (preventief onderhoud in handleiding)" : ""}`],
      };
    },
  },
  {
    id: "iso13855_afstand", naam: "Minimale veiligheidsafstand ESPE (lichtscherm)", norm: "EN ISO 13855:2010 §6",
    invoer: [
      { id: "T", label: "Totale stoptijd T = t1 + t2 [s]", soort: "getal" },
      { id: "d", label: "Detectievermogen d [mm]", soort: "getal" },
    ],
    reken(i) {
      const T = getal(i.T, "T"), d = getal(i.d, "d");
      const stappen = [];
      let S;
      if (d <= 40) {
        const C = Math.max(0, 8 * (d - 14));
        S = 2000 * T + C;
        stappen.push(`d ≤ 40 mm: C = 8·(d − 14) = ${r2(C)} mm`, `S = 2000·T + C = ${r2(S)} mm`);
        if (S < 100) { S = 100; stappen.push("S < 100 mm → S = 100 mm"); }
        else if (S > 500) {
          const S2 = 1600 * T + C;
          stappen.push(`S > 500 mm → herberekenen met K = 1600: S = ${r2(S2)} mm`);
          S = Math.max(500, S2);
          if (S === 500) stappen.push("Minimaal 500 mm aanhouden");
        }
      } else {
        S = 1600 * T + 850;
        stappen.push("d > 40 mm (lichaamsdetectie): S = 1600·T + 850 mm", `S = ${r2(S)} mm`);
      }
      stappen.push("Controleer ook overreiken/onderdoor kruipen (EN ISO 13857) en de geharmoniseerde editie van ISO 13855.");
      return { resultaat: { "S [mm]": Math.ceil(S) }, oordeel: "info", samenvatting: `Minimale afstand S = ${Math.ceil(S)} mm`, stappen };
    },
  },
  {
    id: "iec60204_spanningsval", naam: "Spanningsval draaistroomkabel", norm: "EN IEC 60204-1:2018 §12.5 (≤ 5 %)",
    invoer: [
      { id: "U", label: "Netspanning [V]", soort: "getal", standaard: 400 },
      { id: "I", label: "Stroom [A]", soort: "getal" },
      { id: "L", label: "Kabellengte enkel [m]", soort: "getal" },
      { id: "A", label: "Doorsnede [mm²]", soort: "getal" },
      { id: "cosphi", label: "cos φ", soort: "getal", standaard: 0.85 },
      { id: "materiaal", label: "Geleider", soort: "keuze", opties: [["cu", "Koper"], ["al", "Aluminium"]] },
    ],
    reken(i) {
      const U = getal(i.U, "U"), I = getal(i.I, "I"), L = getal(i.L, "L"), A = getal(i.A, "A"), c = getal(i.cosphi, "cos φ");
      const rho = i.materiaal === "al" ? 0.036 : 0.0225; // Ω·mm²/m bij bedrijfstemperatuur
      const dU = Math.sqrt(3) * I * L * (rho / A) * c;
      const pct = (dU / U) * 100;
      return {
        resultaat: { "ΔU [V]": r2(dU), "ΔU [%]": r2(pct) }, oordeel: pct <= 5 ? "voldoet" : "voldoet niet",
        samenvatting: `Spanningsval ${r2(pct)} % (max. 5 %)`,
        stappen: [`ρ = ${rho} Ω·mm²/m`, `ΔU = √3 · I · L · ρ/A · cos φ = ${r2(dU)} V`, `ΔU% = ${r2(pct)} %`, "Reactantie verwaarloosd (geldig voor kleine doorsneden); controleer ook kortsluitbeveiliging en stroombelastbaarheid."],
      };
    },
  },
  {
    id: "ligger_puntlast", naam: "Ligger op twee steunpunten, puntlast midden", norm: "EN 1993-1-1 §6.2.5 (buiging) + doorbuiging",
    invoer: [
      { id: "F", label: "Puntlast F (rekenwaarde, incl. γ) [kN]", soort: "getal" },
      { id: "L", label: "Overspanning L [mm]", soort: "getal" },
      { id: "W", label: "Weerstandsmoment Wel [cm³]", soort: "getal" },
      { id: "I", label: "Traagheidsmoment I [cm⁴]", soort: "getal" },
      { id: "fy", label: "Vloeigrens fy [N/mm²]", soort: "getal", standaard: 235 },
      { id: "gammaM0", label: "γM0", soort: "getal", standaard: 1.0 },
      { id: "grens", label: "Doorbuigingsgrens L/…", soort: "getal", standaard: 250 },
    ],
    reken(i) {
      const F = getal(i.F, "F") * 1000, L = getal(i.L, "L"), W = getal(i.W, "W") * 1000, I = getal(i.I, "I") * 1e4;
      const fy = getal(i.fy, "fy"), g = getal(i.gammaM0, "γM0"), grens = getal(i.grens, "grens");
      const M = (F * L) / 4; const sigma = M / W; const Mrd = (W * fy) / g;
      const E = 210000; const f = (F * L ** 3) / (48 * E * I); const fmax = L / grens;
      const uc = M / Mrd;
      const ok = uc <= 1 && f <= fmax;
      return {
        resultaat: { "MEd [kNm]": r2(M / 1e6), "Mc,Rd [kNm]": r2(Mrd / 1e6), "UC buiging": r2(uc), "σ [N/mm²]": r2(sigma, 1), "f [mm]": r2(f), "f,max [mm]": r2(fmax) },
        oordeel: ok ? "voldoet" : "voldoet niet", samenvatting: `UC = ${r2(uc)}, doorbuiging ${r2(f)} / ${r2(fmax)} mm`,
        stappen: ["MEd = F·L/4", "Mc,Rd = Wel·fy/γM0 (elastisch)", "f = F·L³/(48·E·I), E = 210 000 N/mm²", "Eigen gewicht, kip en dwarskracht apart controleren."],
      };
    },
  },
  {
    id: "ped_categorie", naam: "PED-categorie drukvat met gas (indicatief)", norm: "2014/68/EU art. 13 + bijlage II tabel 1/2",
    invoer: [
      { id: "groep", label: "Fluïdumgroep", soort: "keuze", opties: [["1", "Groep 1 (gevaarlijk)"], ["2", "Groep 2 (overige, bv. lucht, stikstof)"]] },
      { id: "PS", label: "Maximaal toelaatbare druk PS [bar]", soort: "getal" },
      { id: "V", label: "Volume V [L]", soort: "getal" },
    ],
    reken(i) {
      const PS = getal(i.PS, "PS"), V = getal(i.V, "V"); const pv = PS * V; const g1 = i.groep === "1";
      let cat;
      if (PS <= 0.5) cat = "Buiten PED (PS ≤ 0,5 bar)";
      else if (g1) cat = V <= 1 && PS > 200 ? "III" : (V <= 1 || pv <= 25) ? "Art. 4 lid 3" : pv <= 50 ? "I" : pv <= 200 ? "II" : pv <= 1000 ? "III" : "IV";
      else cat = V <= 1 && PS > 1000 ? "III" : (V <= 1 || pv <= 50) ? "Art. 4 lid 3" : pv <= 200 ? "I" : pv <= 1000 ? "II" : pv <= 3000 ? "III" : "IV";
      return {
        resultaat: { "PS·V [bar·L]": r2(pv), Categorie: cat }, oordeel: "info", samenvatting: `Categorie: ${cat}`,
        stappen: [`Fluïdumgroep ${i.groep}, PS = ${PS} bar, V = ${V} L`, `PS·V = ${r2(pv)} bar·L`, "Indicatief; controleer altijd tegen bijlage II van 2014/68/EU (ook voor vloeistoffen, leidingen en appendages)."],
      };
    },
  },
];

export function reken(moduleId, invoer = {}) {
  const m = MODULES.find((x) => x.id === moduleId);
  if (!m) throw Object.assign(new Error("Onbekende rekenmodule"), { status: 400 });
  for (const v of m.invoer) if (invoer[v.id] === undefined || invoer[v.id] === "") {
    if (v.standaard !== undefined) invoer[v.id] = v.standaard;
    else throw Object.assign(new Error(`Vul "${v.label}" in`), { status: 400 });
  }
  return { module: m.id, naam: m.naam, norm: m.norm, invoer, ...m.reken(invoer) };
}

export const modulesPubliek = () => MODULES.map(({ reken: _r, ...m }) => m);

/* ---------------- Risicoschatting (hybride methode, naar het principe van ISO/TR 14121-2) ---------------- */
// Se 1-4 (ernst), Fr 1-5 (frequentie), Pr 1-5 (waarschijnlijkheid), Av 1/3/5 (vermijdbaarheid).
// Klasse CI = Fr + Pr + Av (3-15). Risico-index R = Se × CI (3-60). Grenzen zijn per organisatie instelbaar.
export const RISICO_GRENZEN = { hoog: 30, middel: 15 };
export function risico({ Se, Fr, Pr, Av } = {}) {
  const s = Number(Se), f = Number(Fr), p = Number(Pr), a = Number(Av);
  if (![s, f, p, a].every((x) => Number.isFinite(x) && x > 0)) return null;
  const ci = f + p + a; const R = s * ci;
  const niveau = R >= RISICO_GRENZEN.hoog || (s === 4 && ci >= 8) ? "hoog" : R >= RISICO_GRENZEN.middel ? "middel" : "laag";
  return { CI: ci, R, niveau };
}
