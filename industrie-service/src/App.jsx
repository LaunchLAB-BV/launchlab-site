import React, { useState, useRef, useEffect } from "react";
import { useGedeeldeState, uploadFoto, uploadBijlage, aiIntake, aiRapport } from "./sync.js";
import CommandCenter from "./CommandCenter.jsx";
import ComplianceCenter from "./ComplianceCenter.jsx";
import { DIENSTEN, VERHUUR_CATEGORIEEN } from "./services.js";
import { KLANTEN_SEED, paspoortScore, paspoortVoorvul, zoekKlant, klantMatch } from "./klanten.js";
import { PaspoortWeergave, Klantenbestand } from "./Paspoort.jsx";
import { ROL_NAAM, initialen } from "./auth.js";
import {
  Phone, AlertTriangle, Truck, HardHat, FileText, Download, Camera, CheckCircle2,
  Clock, CalendarDays, MapPin, ShieldCheck, Wrench, Users, Activity, ChevronRight,
  ArrowLeft, ChevronLeft, ClipboardCheck, Droplets, Factory, Gauge, BadgeCheck,
  PenLine, X, Send, FlaskConical, Building2, QrCode, Play, Pause, XCircle, Plus,
  Minus, WifiOff, Cloud, RotateCcw, Package, MessageSquare, Inbox, Receipt, Zap,
  TrendingUp, Radio, Wind, Menu, Globe, Briefcase, Star, Flame, Hammer, Trees, Snowflake, Route, Layers, Waves, Bell, Settings2, Search
} from "lucide-react";

/* ==================================================================
   INDUSTRIE SERVICE — geïntegreerde demo
   Deel 1 intake · Deel 2 planning · Deel 3 werkbon · Deel 4 facturatie
   Alle rollen delen dezelfde state, dus de keten loopt echt door.
   ================================================================== */

const C = {
  staalDonker: "#102F2D", staal: "#204C45", staalLijn: "#416B5C",
  beton: "#F4F7F6", oranje: "#258056", oranjeDiep: "#176A45",
  geel: "#FFDA44", groen: "#258056", groenDiep: "#176A45", amber: "#C38A17",
  rood: "#C83B35", roodDiep: "#A32B29", blauw: "#437B98",
  inkt: "#203A35", grijs: "#718381",
};
const DISPLAY = "'Space Grotesk', sans-serif";
const MONO = "'IBM Plex Mono', monospace";

/* ================= STATISCHE DATA ================= */

const PRODUCTEN = [
  { naam: "Natronloog 50% (NaOH)", asn: "ASN 0854-NL-26", asnStatus: "geregeld", msds: true, agressief: true },
  { naam: "Koelwaterslib", asn: "ASN 0712-NL-26", asnStatus: "geregeld", msds: true, agressief: false },
  { naam: "Zwavelhoudende slurry", asn: "Analyse loopt tot 5 aug", asnStatus: "loopt", msds: true, agressief: false },
  { naam: "Proceswater / spoelwater", asn: "ASN 0341-NL-26", asnStatus: "geregeld", msds: true, agressief: false },
  { naam: "Anders / nog onbekend", asn: null, asnStatus: "geen", msds: false, agressief: false },
];

const DIENST_ICOON = { truck: Truck, droplets: Droplets, wrench: Wrench, waves: Waves, wind: Wind, flame: Flame, blocks: Layers, hammer: Hammer, trees: Trees, route: Route, snowflake: Snowflake, sparkles: Star };
const WERKSOORTEN = DIENSTEN.map(d => ({ id: d.id, naam: d.naam, uren: d.duur, icoon: DIENST_ICOON[d.icoon] || Wrench, soort: d.soort, materieel: d.materieel, groep: d.groep }));

const PBM_OPTIES = ["Helm", "Veiligheidsbril", "Gehoorbescherming", "Veiligheidsschoenen S3", "Lange kleding", "Hi-vis hesje", "Haarnet", "Gelaatsscherm", "Zuurpak"];

const ASSETS = [
  { id: "TK-101", naam: "Opslagtank natronloog 50%", type: "Opslagtank 120 m³", locatie: "Tankput Noord", status: "aandacht", laatste: "30 jun 2026", volgende: "11 aug 2026" },
  { id: "R-301", naam: "Reactor batchproces", type: "Reactor 45 m³", locatie: "Hal 3", status: "gepland", laatste: "14 feb 2026", volgende: "Stop 4–8 aug" },
  { id: "P-204", naam: "Koelwaterpomp", type: "Centrifugaalpomp", locatie: "Pompkelder", status: "ok", laatste: "22 jul 2026", volgende: "okt 2026" },
  { id: "WB-12", naam: "Warmtewisselaar koelcircuit", type: "Platenwisselaar", locatie: "Hal 2", status: "ok", laatste: "18 jul 2026", volgende: "jan 2027" },
  { id: "RIO-N", naam: "Rioolstelsel noordterrein", type: "Bedrijfsriolering", locatie: "Noordterrein", status: "ok", laatste: "9 jul 2026", volgende: "sep 2026" },
];

const TK101_HISTORIE = [
  { d: "30 jun 2026", t: "reiniging", txt: "Vacuümreiniging, 14 uur zuigwerk. Sediment boven verwachting." },
  { d: "12 mei 2026", t: "inspectie", txt: "Bodeminspectie na reiniging — wanddikte akkoord." },
  { d: "3 apr 2026", t: "reiniging", txt: "Vacuümreiniging, 11 uur zuigwerk." },
  { d: "19 feb 2026", t: "storing", txt: "Niveaumeting vervuild — spoedreiniging, respons 55 min." },
  { d: "8 jan 2026", t: "reiniging", txt: "Vacuümreiniging, 9 uur zuigwerk." },
];
const TK101_TREND = [{ p: "nov", v: 6 }, { p: "jan", v: 9 }, { p: "apr", v: 11 }, { p: "jun", v: 14 }];
const ADVIEZEN = [
  { titel: "Reinigingsinterval vervroegen of oorzaak wegnemen", tag: "Betrouwbaarheid", tekst: "Zuiguren per beurt stijgen van 6 naar 14 in acht maanden. Bij ongewijzigd proces adviseren wij het interval van 12 naar 8 weken te brengen — of de oorzaak aan te pakken." },
  { titel: "Tracing leiding L-118 controleren", tag: "Procesoorzaak", tekst: "Het sedimentbeeld past bij kristallisatie van natronloog onder 18 °C. De storing van 19 februari wijst dezelfde kant op. Controle kost minder dan één extra reinigingsbeurt." },
  { titel: "Afvoer combineren met rioolbeurt", tag: "Besparing", tekst: "Sedimentafvoer van TK-101 laten meeliften met de periodieke beurt van RIO-N scheelt een transportbeweging — indicatief € 1.400 per jaar." },
];

// Het actuele klantenbestand (wordt door AppKern bij elke render bijgewerkt).
let KLANTEN_ACTUEEL = KLANTEN_SEED;
function klantVanForm(f) {
  return (f.klantId && KLANTEN_ACTUEEL.find((k) => k.id === f.klantId)) || (f.bekendeKlant === "ja" ? zoekKlant(f.fabriek, KLANTEN_ACTUEEL) : null);
}
function productenVoor(f) {
  const k = klantVanForm(f);
  if (!k?.producten?.length) return PRODUCTEN;
  return [...k.producten.map((p) => ({ naam: p.naam, asn: p.asn || null, asnStatus: p.status, msds: p.msds, agressief: p.agressief })), PRODUCTEN[PRODUCTEN.length - 1]];
}
function assetsVoor(f) {
  const k = klantVanForm(f);
  return k?.installaties?.length ? k.installaties : ASSETS;
}


const CERTIFICATEN = [
  { naam: "VCA / persoonscertificaten", geldig: "Controleer het actuele certificaat per medewerker" },
  { naam: "Keuringen machines en slangen", geldig: "Per materieelobject en uitvoeringsdatum controleren" },
  { naam: "Werkvergunning en TRA/LMRA", geldig: "Afstemmen op installatie en locatie" },
  { naam: "ADR en afvaldocumenten", geldig: "Afhankelijk van product, transport en werkpakket" },
];

/* ---- Datum- en capaciteitsmodel: doorplannen over weken en maanden ---- */

const DAGNAMEN = ["ma", "di", "wo", "do", "vr", "za", "zo"];
const MAANDNAMEN = ["jan", "feb", "mrt", "apr", "mei", "jun", "jul", "aug", "sep", "okt", "nov", "dec"];
// Lokale datum, zodat dagstart/keuringen op de werkelijke uitvoeringsdag worden getoetst.
const VANDAAG_ISO = (() => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}-${String(d.getDate()).padStart(2,"0")}`; })();

function isoNaarDatum(iso) { const [j, m, d] = iso.split("-").map(Number); return new Date(j, m - 1, d); }
function datumNaarIso(d) { return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; }
function plusDagen(iso, n) { const d = isoNaarDatum(iso); d.setDate(d.getDate() + n); return datumNaarIso(d); }
function maandagVan(iso) { const d = isoNaarDatum(iso); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return datumNaarIso(d); }
function dagIndex(iso) { return (isoNaarDatum(iso).getDay() + 6) % 7; }   // 0=ma
function labelKort(iso) { const d = isoNaarDatum(iso); return `${DAGNAMEN[dagIndex(iso)]} ${d.getDate()} ${MAANDNAMEN[d.getMonth()]}`; }
function labelDatum(iso) { const d = isoNaarDatum(iso); return `${d.getDate()} ${MAANDNAMEN[d.getMonth()]} ${d.getFullYear()}`; }
function weeknummer(iso) {
  const d = isoNaarDatum(iso);
  const don = new Date(d.getFullYear(), d.getMonth(), d.getDate() - ((d.getDay() + 6) % 7) + 3);
  const eerste = new Date(don.getFullYear(), 0, 4);
  return 1 + Math.round(((don - eerste) / 864e5 - 3 + ((eerste.getDay() + 6) % 7)) / 7);
}
function reeks(van, tot) {
  const uit = [];
  let d = van;
  while (d <= tot) { uit.push(d); d = plusDagen(d, 1); }
  return uit;
}
function dagenTussen(van, tot) { return Math.round((isoNaarDatum(tot) - isoNaarDatum(van)) / 864e5) + 1; }
function dagenTot(van, tot) { return Math.round((isoNaarDatum(tot) - isoNaarDatum(van)) / 864e5); }

// Basiscapaciteit per weekdag (ma..zo). Woensdag is opleidingsdag, vrijdag korter.
const CAP_WEEKDAG = [8, 8, 6, 8, 5, 0, 0];
// Uitzonderingen: bouwvak, feestdagen, extra inhuur bij stops.
const CAP_UITZONDERING = {
  "2026-08-31": 10, "2026-09-01": 10, "2026-09-02": 10,   // extra inhuur rond de septemberstop
  "2026-10-05": 12, "2026-10-06": 12, "2026-10-07": 12, "2026-10-08": 12, "2026-10-09": 12,
  "2026-10-12": 12, "2026-10-13": 12, "2026-10-14": 12, "2026-10-15": 12, "2026-10-16": 12,
  "2026-12-25": 0, "2026-12-26": 0,
};
function manCapaciteit(iso) {
  if (CAP_UITZONDERING[iso] !== undefined) return CAP_UITZONDERING[iso];
  return CAP_WEEKDAG[dagIndex(iso)];
}

// Weekdagen als planbare kolommen. aantal=5 (werkweek) of 7.
function weekDagen(weekStart, aantal = 5) {
  return Array.from({ length: aantal }, (_, i) => {
    const iso = plusDagen(weekStart, i);
    return { id: iso, label: labelKort(iso), man: manCapaciteit(iso) };
  });
}

// Meerdaagse capaciteitsreservering: stops en turnarounds worden maanden
// vooruit geblokkeerd, vaak voordat de scope bekend is.
const START_RESERVERINGEN = [
  { id: "RES-01", klant: "NoordChem B.V.", titel: "Turnaround unit 4", van: "2026-10-05", tot: "2026-10-16", man: 6, wagens: 2, status: "vast", notitie: "Scope nog niet definitief; capaciteit vastgelegd in raamcontract." },
  { id: "RES-02", klant: "Delta Coatings", titel: "Jaarstop mengstraat", van: "2026-09-14", tot: "2026-09-18", man: 4, wagens: 1, status: "optie", notitie: "Wacht op bevestiging stopvenster." },
  { id: "RES-03", klant: "NoordChem B.V.", titel: "Inspectiestop tankput", van: "2026-08-31", tot: "2026-09-02", man: 4, wagens: 1, status: "vast", notitie: "Reiniging voorafgaand aan wanddiktemeting." },
  { id: "RES-04", klant: "Eemsport", titel: "Kadeonderhoud najaar", van: "2026-11-02", tot: "2026-11-06", man: 3, wagens: 1, status: "optie", notitie: "Afhankelijk van vergunning." },
];

function dektReservering(r, iso) { return iso >= r.van && iso <= r.tot; }
function gereserveerdOpDag(reserveringen, iso, alleenVast = true) {
  return reserveringen
    .filter((r) => dektReservering(r, iso) && (!alleenVast || r.status === "vast"))
    .reduce((s, r) => s + r.man, 0);
}

// ---- Materieel: op papier beschikbaar is niet hetzelfde als mogen rijden ----
const MATERIEEL_SOORTEN = ["Vacuümwagen", "Combiwagen", "Spuitunit", "Verhuurunit", "Aanhanger"];
const KEURING_SOORTEN = ["APK", "ADR-tankkeuring", "Hijskeuring", "Drukvatkeuring", "Slangenkeuring", "Keuring hogedrukapparatuur"];
const ONDERHOUD_REDENEN = ["Periodiek onderhoud", "Reparatie", "Keuring", "Schadeherstel", "Verhuurd"];

const START_MATERIEEL = [
  {
    id: "VW28", naam: "Vacuümwagen 28", soort: "Vacuümwagen", kenteken: "BX-42-JD", bouwjaar: 2019,
    dagtarief: 145, actief: true, planbaar: true, draaiuren: 8420, onderhoudBij: 9000,
    keuringen: [{ naam: "APK", verlooptOp: "2027-02-18" }, { naam: "ADR-tankkeuring", verlooptOp: "2026-09-30" }, { naam: "Slangenkeuring", verlooptOp: "2026-11-12" }],
    onderhoud: [{ van: "2026-08-19", tot: "2026-08-20", reden: "Periodiek onderhoud" }],
    meldingen: [],
  },
  {
    id: "VW31", naam: "Vacuümwagen 31", soort: "Vacuümwagen", kenteken: "GT-88-VN", bouwjaar: 2022,
    dagtarief: 145, actief: true, planbaar: true, draaiuren: 3110, onderhoudBij: 4000,
    keuringen: [{ naam: "APK", verlooptOp: "2027-06-04" }, { naam: "ADR-tankkeuring", verlooptOp: "2027-01-22" }, { naam: "Slangenkeuring", verlooptOp: "2026-12-01" }],
    onderhoud: [],
    meldingen: [{ datum: "2026-07-28", tekst: "Vacuümpomp maakt geluid bij vollast", open: true }],
  },
  {
    id: "CW12", naam: "Combiwagen 12", soort: "Combiwagen", kenteken: "VD-11-KP", bouwjaar: 2017,
    dagtarief: 175, actief: true, planbaar: true, draaiuren: 12960, onderhoudBij: 13000,
    keuringen: [{ naam: "APK", verlooptOp: "2026-09-08" }, { naam: "ADR-tankkeuring", verlooptOp: "2026-08-21" }, { naam: "Keuring hogedrukapparatuur", verlooptOp: "2027-03-15" }],
    onderhoud: [{ van: "2026-08-24", tot: "2026-08-26", reden: "Keuring" }],
    meldingen: [],
  },
  {
    id: "SU05", naam: "Spuitunit 5", soort: "Spuitunit", kenteken: "—", bouwjaar: 2021,
    dagtarief: 95, actief: true, planbaar: true, draaiuren: 2240, onderhoudBij: 2500,
    keuringen: [{ naam: "Keuring hogedrukapparatuur", verlooptOp: "2026-10-02" }, { naam: "Slangenkeuring", verlooptOp: "2026-08-28" }],
    onderhoud: [],
    meldingen: [],
  },
  {
    id: "VW22", naam: "Vacuümwagen 22", soort: "Vacuümwagen", kenteken: "RJ-04-XZ", bouwjaar: 2014,
    dagtarief: 130, actief: true, planbaar: true, draaiuren: 21500, onderhoudBij: 21000,
    keuringen: [{ naam: "APK", verlooptOp: "2026-07-15" }, { naam: "ADR-tankkeuring", verlooptOp: "2026-10-09" }],
    onderhoud: [],
    meldingen: [{ datum: "2026-07-16", tekst: "APK afgekeurd op remleidingen — wacht op onderdelen", open: true }],
  },
  {
    id: "HD02", naam: "Hogedrukunit 250 bar", soort: "Verhuurunit", kenteken: "—", bouwjaar: 2020,
    dagtarief: 145, actief: true, planbaar: false, draaiuren: 4100, onderhoudBij: 4500,
    keuringen: [{ naam: "Keuring hogedrukapparatuur", verlooptOp: "2027-01-11" }],
    onderhoud: [], verhuurdagen: 18, meldingen: [],
  },
  {
    id: "VM01", naam: "Veegmachine compact", soort: "Verhuurunit", kenteken: "—", bouwjaar: 2018,
    dagtarief: 210, actief: true, planbaar: false, draaiuren: 6800, onderhoudBij: 7000,
    keuringen: [], onderhoud: [], verhuurdagen: 11, meldingen: [],
  },
  {
    id: "VU03", naam: "Vacuümunit klein", soort: "Verhuurunit", kenteken: "—", bouwjaar: 2023,
    dagtarief: 320, actief: true, planbaar: false, draaiuren: 1200, onderhoudBij: 2000,
    keuringen: [{ naam: "Drukvatkeuring", verlooptOp: "2027-05-19" }], onderhoud: [], verhuurdagen: 22, meldingen: [],
  },
  {
    id: "AG05", naam: "Aggregaat 60 kVA", soort: "Verhuurunit", kenteken: "—", bouwjaar: 2016,
    dagtarief: 95, actief: true, planbaar: false, draaiuren: 9900, onderhoudBij: 10000,
    keuringen: [], onderhoud: [], verhuurdagen: 6,
    meldingen: [{ datum: "2026-07-30", tekst: "Startaccu zwak, gemeld via QR door huurder", open: true }],
  },
];

function keuringOp(w, iso) {
  const verlopen = (w.keuringen || []).filter((k) => k.verlooptOp < iso);
  const bijna = (w.keuringen || []).filter((k) => k.verlooptOp >= iso && dagenTot(iso, k.verlooptOp) <= 45);
  return { verlopen, bijna };
}
function onderhoudOp(w, iso) {
  const per = (w.onderhoud || []).find((o) => iso >= o.van && iso <= o.tot);
  return per ? per.reden : null;
}
// Inzetbaarheid van materieel op een specifieke datum — dezelfde toets als bij mensen.
function materieelInzetbaar(w, iso) {
  if (!w.actief) return { kan: false, reden: "Buiten dienst" };
  const werk = onderhoudOp(w, iso);
  if (werk) return { kan: false, reden: werk };
  const { verlopen, bijna } = keuringOp(w, iso);
  if (verlopen.length) return { kan: false, reden: `${verlopen[0].naam} verlopen` };
  if ((w.meldingen || []).some((m) => m.open && m.blokkeert)) return { kan: false, reden: "Storing — niet inzetbaar" };
  if (bijna.length) return { kan: true, waarschuwing: `${bijna[0].naam} verloopt over ${dagenTot(iso, bijna[0].verlooptOp)} dagen` };
  if (w.draaiuren >= w.onderhoudBij) return { kan: true, waarschuwing: "Onderhoudsinterval overschreden" };
  return { kan: true };
}

// ---- Mensen: op een BRZO-terrein is niet de wagen de schaarste, maar de man met papieren ----
const ROLCODE = {
  "Machinist": "machinist",
  "Spuiter / slangman": "spuiter",
  "Mangatwacht": "mangatwacht",
  "Noodstopman": "noodstop",
};
const ROLNAAM = {
  machinist: "Machinist", spuiter: "Spuiter/slangman", mangatwacht: "Mangatwacht",
  noodstop: "Noodstopman", gasmeten: "Gasmeetbevoegd", adr: "ADR-chauffeur",
};
const BEVOEGDHEDEN = ["machinist", "spuiter", "mangatwacht", "noodstop", "gasmeten", "adr"];
const CERT_SOORTEN = ["VCA Basis", "VCA VOL", "ADR", "Mangatwacht", "Gasmeten", "Adembescherming", "Heftruck", "BHV"];
const AFWEZIG_REDENEN = ["Verlof", "Ziek gemeld", "Cursus", "Bijzonder verlof", "Detachering"];

// Certificaten hebben een echte vervaldatum. Dat maakt vooruitplannen eerlijk:
// iemand kan vandaag inzetbaar zijn en in november niet meer.
const START_MEDEWERKERS = [
  { id: "mdb", naam: "M. de Boer", functie: "Machinist / ploegleider", actief: true,
    bevoegd: ["machinist", "spuiter", "noodstop", "gasmeten", "adr"],
    certificaten: [{ naam: "VCA VOL", verlooptOp: "2027-03-31" }, { naam: "ADR", verlooptOp: "2026-12-01" }, { naam: "Gasmeten", verlooptOp: "2027-05-30" }],
    afwezigheden: [] },
  { id: "kve", naam: "K. Venema", functie: "Allround reiniger", actief: true,
    bevoegd: ["spuiter", "noodstop", "mangatwacht"],
    certificaten: [{ naam: "VCA Basis", verlooptOp: "2026-09-02" }, { naam: "Mangatwacht", verlooptOp: "2027-01-30" }],
    afwezigheden: [] },
  { id: "twi", naam: "T. Wieringa", functie: "Mangatwacht / reiniger", actief: true,
    bevoegd: ["mangatwacht", "spuiter", "noodstop", "gasmeten"],
    certificaten: [{ naam: "VCA VOL", verlooptOp: "2027-09-07" }, { naam: "Mangatwacht", verlooptOp: "2026-11-06" }, { naam: "Gasmeten", verlooptOp: "2027-03-01" }],
    afwezigheden: [{ van: "2026-08-06", tot: "2026-08-14", reden: "Verlof" }] },
  { id: "sbo", naam: "S. Bosma", functie: "Reiniger", actief: true,
    bevoegd: ["spuiter", "noodstop"],
    certificaten: [{ naam: "VCA Basis", verlooptOp: "2027-12-16" }],
    afwezigheden: [] },
  { id: "jsm", naam: "J. Smid", functie: "Machinist", actief: true,
    bevoegd: ["machinist", "spuiter", "adr"],
    certificaten: [{ naam: "VCA VOL", verlooptOp: "2027-06-09" }, { naam: "ADR", verlooptOp: "2026-09-12" }],
    afwezigheden: [{ van: "2026-08-05", tot: "2026-08-05", reden: "Cursus" }, { van: "2026-08-12", tot: "2026-08-12", reden: "Cursus" }] },
  { id: "rjo", naam: "R. Jonker", functie: "Reiniger (in opleiding)", actief: true,
    bevoegd: ["spuiter"],
    certificaten: [{ naam: "VCA Basis", verlooptOp: "2026-07-22" }],
    afwezigheden: [] },
  { id: "pal", naam: "P. Alberts", functie: "Reiniger", actief: true,
    bevoegd: ["spuiter", "noodstop", "gasmeten"],
    certificaten: [{ naam: "VCA Basis", verlooptOp: "2028-04-14" }, { naam: "Gasmeten", verlooptOp: "2026-12-21" }],
    afwezigheden: [] },
  { id: "hde", naam: "H. Dekker", functie: "Machinist / mangatwacht", actief: true,
    bevoegd: ["machinist", "mangatwacht", "spuiter", "noodstop"],
    certificaten: [{ naam: "VCA VOL", verlooptOp: "2026-12-31" }, { naam: "Mangatwacht", verlooptOp: "2027-04-20" }],
    afwezigheden: [{ van: "2026-08-03", tot: "2026-08-04", reden: "Ziek gemeld" }] },
];

function afwezigOp(p, iso) {
  const per = (p.afwezigheden || []).find((a) => iso >= a.van && iso <= a.tot);
  return per ? per.reden : null;
}
// Certificaten getoetst op de uitvoeringsdatum, niet op vandaag.
function certOp(p, iso) {
  const verlopen = (p.certificaten || []).filter((c) => c.verlooptOp < iso);
  const bijna = (p.certificaten || []).filter((c) => c.verlooptOp >= iso && dagenTot(iso, c.verlooptOp) <= 45);
  return { verlopen, bijna };
}

const START_BEZETTING = {
  "VW28-2026-08-03": { titel: "RIO-N rioolbeurt", klant: "NoordChem", type: "gepland", man: 2, mensen: ["jsm", "sbo"], namen: ["J. Smid", "S. Bosma"] },
  "VW28-2026-08-04": { titel: "RIO-N rioolbeurt", klant: "NoordChem", type: "gepland", man: 2, mensen: ["jsm", "sbo"], namen: ["J. Smid", "S. Bosma"] },
  "CW12-2026-08-05": { titel: "Putten leegzuigen", klant: "Eemsport", type: "gepland", man: 2, mensen: ["mdb", "kve"], namen: ["M. de Boer", "K. Venema"] },
  "SU05-2026-08-06": { titel: "Gevelreiniging", klant: "Delta Coatings", type: "gepland", man: 2, mensen: ["jsm", "sbo"], namen: ["J. Smid", "S. Bosma"] },
  "VW31-2026-08-04": { titel: "Stop R-301", klant: "NoordChem", type: "stop", man: 4, mensen: ["mdb", "kve", "twi", "hde"], namen: ["M. de Boer", "K. Venema", "T. Wieringa", "H. Dekker"] },
  "VW31-2026-08-05": { titel: "Stop R-301", klant: "NoordChem", type: "stop", man: 4, mensen: ["twi", "sbo", "hde", "kve"], namen: ["T. Wieringa", "S. Bosma", "H. Dekker", "K. Venema"] },
  "VW31-2026-08-06": { titel: "Stop R-301", klant: "NoordChem", type: "stop", man: 4, mensen: ["mdb", "kve", "pal", "hde"], namen: ["M. de Boer", "K. Venema", "P. Alberts", "H. Dekker"] },
  "VW31-2026-08-07": { titel: "Stop R-301", klant: "NoordChem", type: "stop", man: 4, mensen: ["mdb", "kve", "pal", "hde"], namen: ["M. de Boer", "K. Venema", "P. Alberts", "H. Dekker"] },
};

const START_AANVRAGEN = [
  {
    nr: "SPOED-2026-0147", type: "spoed", klant: "NoordChem B.V.", asset: "L-118", status: "nieuw",
    titel: "Leiding verstopt — productie staat stil", binnen: "vandaag 09:12",
    werk: "Combi zuigen + spuiten", product: "Koelwaterslib", asn: "ASN 0712-NL-26 ✓",
    crew: [{ rol: "Machinist", vast: true }, { rol: "Spuiter / slangman", vast: true }, { rol: "Noodstopman", vast: false }],
    middelen: ["Combiwagen + slangenset", "Walkietalkies", "4-gasmeter LEL/O2/H2S/CO"],
    uren: 4, manuren: 12, blokkades: [], aandacht: ["H2S mogelijk bij stilstand slib — gasmeting meegenomen"],
    contact: "R. Kuipers (wachtchef)", tel: "06 87 65 43 21", besloten: false, atex: false, paspoort: true,
    locatie: "Noordterrein — Poort 3",
  },
  {
    nr: "AV-2026-0334", type: "gepland", klant: "Delta Coatings", asset: "MENG-04", status: "nieuw",
    titel: "Reiniging mengvat na productiewissel", binnen: "vandaag 08:05",
    werk: "Hogedruk spuitwerk", product: "Zwavelhoudende slurry", asn: "Analyse loopt tot 5 aug",
    crew: [{ rol: "Machinist", vast: true }, { rol: "Spuiter / slangman", vast: true }, { rol: "Mangatwacht", vast: false }],
    middelen: ["Vacuümwagen", "Spuitlans 250 bar", "Brancard, driepoot, harnas"],
    uren: 8, manuren: 24,
    blokkades: ["Afvalstroomnummer nog niet geregeld — analyse loopt tot 5 aug", "Vrijgavemeting niet belegd"],
    aandacht: ["Nieuwe klant: fabriekspaspoort nog niet compleet (40%)"],
    contact: "R. de Wit", tel: "06 31 22 44 10", besloten: true, atex: true, paspoort: true,
    locatie: "Delta Coatings — Hal A",
  },
  {
    nr: "AV-2026-0336", type: "gepland", klant: "Eemsport Chemicals", asset: "RIO-N", status: "nieuw",
    titel: "Rioolputten 3 t/m 7 reinigen", binnen: "gisteren 15:40",
    werk: "Riool- en putreiniging", product: "Slib uit rioolputten", asn: "Niet geregeld",
    crew: [{ rol: "Machinist", vast: true }, { rol: "Spuiter / slangman", vast: true }],
    middelen: ["Combiwagen + slangenset", "Rioolcamera"],
    uren: 8, manuren: 16,
    blokkades: ["Afvalstroomnummer slib nog niet geregeld"],
    aandacht: ["ISPS-havenpas 48 uur vooraf aanvragen", "Reddingsvest binnen 2 m van de kade"],
    contact: "P. Hendriks", tel: "06 41 22 87 90", besloten: false, atex: false, paspoort: true,
    locatie: "Eemshaven — Poort Kade Oost",
  },
  {
    nr: "AV-2026-0338", type: "gepland", klant: "Zoutkust Minerals B.V.", asset: "FLT-11", status: "nieuw",
    titel: "Filterslangen doekenfilter droger wisselen", binnen: "gisteren 10:02",
    werk: "Filtertechniek", product: "Zoutstof / filterkoek", asn: "ASN 0920-NL-26 ✓",
    crew: [{ rol: "Monteur filtertechniek", vast: true }, { rol: "Monteur", vast: true }, { rol: "Hulpmonteur", vast: false }],
    middelen: ["Bus met gereedschap", "Hoogwerker", "Big bags"],
    uren: 9, manuren: 27, blokkades: [], aandacht: ["Droogtoren alleen bij stilstand betreden"],
    contact: "L. Smit", tel: "06 70 80 90 11", besloten: false, atex: false, paspoort: true,
    locatie: "Droogtoren — Poort Oost",
  },
];

// ---- Opdrachtlaag: een stop duurt weken, een werkbon duurt een dag ----
// Elke werkbon hangt onder een opdracht. Eendaags werk = opdracht met één bon.
// Bij meerdaags werk tekent de klant een weekstaat in plaats van elke bon apart.

const START_OPDRACHTEN = [
  {
    nr: "OP-2026-0088", aanvraagNr: null, klant: "NoordChem B.V.", asset: "R-301", type: "stop",
    titel: "Stopwerk reactor — reiniging voor inspectie",
    van: "2026-08-04", tot: "2026-08-07",
    begrootManuren: 128, begrootBedrag: 16500,
    contact: "J. Veldkamp", tel: "06 12 34 56 78",
    meerwerk: [], weekstaten: [],
  },
  {
    nr: "OP-2026-0091", aanvraagNr: null, klant: "NoordChem B.V.", asset: "TK-101", type: "gepland",
    titel: "Vacuümreiniging tankbodem",
    van: "2026-08-03", tot: "2026-08-03",
    begrootManuren: 32, begrootBedrag: 4200,
    contact: "J. Veldkamp", tel: "06 12 34 56 78",
    meerwerk: [], weekstaten: [],
  },
  {
    nr: "OP-2026-0085", aanvraagNr: null, klant: "NoordChem B.V.", asset: "WB-12", type: "gepland",
    titel: "Hogedruk spuitwerk platenpakket",
    van: "2026-07-18", tot: "2026-07-18",
    begrootManuren: 6, begrootBedrag: 1350,
    contact: "J. Veldkamp", tel: "06 12 34 56 78",
    meerwerk: [], weekstaten: [],
  },
  {
    nr: "OP-2026-0079", aanvraagNr: null, klant: "NoordChem B.V.", asset: "L-118", type: "spoed",
    titel: "Spoedontstopping leiding",
    van: "2026-07-23", tot: "2026-07-23",
    begrootManuren: 12, begrootBedrag: 1600,
    contact: "R. Kuipers", tel: "06 87 65 43 21",
    meerwerk: [{ id: "MW-01", omschrijving: "Extra zuigwerk meetaansluiting, buiten oorspronkelijke opdracht", manuren: 1.5, bedrag: 320, akkoord: true, akkoordDoor: "R. Kuipers" }],
    weekstaten: [],
  },
];

/* ---- rekenhelpers ---- */

function bonnenVan(bonnen, opdrachtNr) {
  return bonnen.filter((b) => b.opdrachtNr === opdrachtNr);
}

function opdrachtManuren(bonnen, opdrachtNr) {
  return bonnenVan(bonnen, opdrachtNr).reduce((s, b) => s + urenUit(b.seconden) * (b.man || 1), 0);
}

function opdrachtBedrag(bonnen, o) {
  const bon = bonnenVan(bonnen, o.nr).reduce((s, b) => s + bonBedrag(b), 0);
  const mw = (o.meerwerk || []).filter((m) => m.akkoord).reduce((s, m) => s + m.bedrag, 0);
  return bon + mw;
}

function opdrachtStatus(bonnen, o) {
  const eigen = bonnenVan(bonnen, o.nr);
  if (eigen.length === 0) return "gepland";
  if (eigen.every((b) => b.status === "gefactureerd")) return "gefactureerd";
  if (eigen.every((b) => ["getekend", "gefactureerd"].includes(b.status))) return "getekend";
  if (eigen.some((b) => ["uitvoering", "afgerond", "getekend"].includes(b.status))) return "lopend";
  return "gepland";
}

function isMeerdaags(o) { return o.van !== o.tot; }

// Werkdagen binnen een periode: dagen met capaciteit groter dan nul.
function werkdagenIn(van, tot) {
  return reeks(van, tot).filter((d) => manCapaciteit(d) > 0);
}

// Bonnen van één opdracht binnen één kalenderweek.
function bonnenInWeek(bonnen, opdrachtNr, weekStart) {
  const eind = plusDagen(weekStart, 6);
  return bonnenVan(bonnen, opdrachtNr).filter((b) => b.datum >= weekStart && b.datum <= eind);
}

function weekstaatVan(o, weekStart) {
  return (o.weekstaten || []).find((w) => w.weekStart === weekStart) || null;
}

const STOP_BONNEN = ["2026-08-04", "2026-08-05", "2026-08-06", "2026-08-07"].map((d, i) => {
  const ploegen = [
    ["M. de Boer — machinist", "K. Venema — spuiter", "T. Wieringa — mangatwacht", "H. Dekker — noodstopman"],
    ["T. Wieringa — mangatwacht", "S. Bosma — spuiter", "H. Dekker — machinist", "K. Venema — noodstopman"],
    ["M. de Boer — machinist", "K. Venema — spuiter", "P. Alberts — noodstopman", "H. Dekker — mangatwacht"],
    ["M. de Boer — machinist", "K. Venema — spuiter", "P. Alberts — noodstopman", "H. Dekker — mangatwacht"],
  ];
  const gedaan = i < 2;   // dinsdag en woensdag zijn uitgevoerd, wachten op weekstaat
  return {
    nr: `WB-2026-09${20 + i}`, opdrachtNr: "OP-2026-0088", aanvraagNr: null,
    asset: "R-301", klant: "NoordChem B.V.", status: gedaan ? "afgerond" : "gepland",
    titel: "Stopwerk reactor — reiniging voor inspectie", locatie: "Hal 3 — Poort 3, Utilities",
    product: "Proceswater / spoelwater", asn: "ASN 0341-NL-26",
    datum: d, dag: labelKort(d), wagen: "Vacuümwagen 31",
    crew: ploegen[i], middelen: ["Vacuümwagen 31", "ATEX-uitvoering materieel + aarding", "4-gasmeter", "Brancard, driepoot, harnas"],
    besloten: true, atex: true, zichtlijnNee: true,
    goedkeurder: "J. Veldkamp", goedkeurderTel: "06 12 34 56 78",
    seconden: gedaan ? [30600, 28800][i] : 0,
    fotosVoor: gedaan ? 2 : 0, fotosNa: gedaan ? 2 : 0,
    materialen: gedaan ? { "Absorptiekorrels": 2 } : {},
    notitie: i === 1 ? "Aanslag op de wand zwaarder dan verwacht; extra spuittijd nodig." : "",
    getekendOp: null, wagenuren: gedaan ? urenUit([30600, 28800][i]) : 0, man: 4,
  };
});

const START_BONNEN = [
  {
    nr: "WB-2026-0912", opdrachtNr: "OP-2026-0091", aanvraagNr: null, asset: "TK-101", klant: "NoordChem B.V.", status: "gepland",
    titel: "Vacuümreiniging tankbodem", locatie: "Tankput Noord — Poort 3, Utilities",
    product: "Natronloog 50% (NaOH)", asn: "ASN 0854-NL-26", datum: "2026-08-03", dag: "ma 3 aug", wagen: "Vacuümwagen 28",
    crew: ["M. de Boer — machinist", "K. Venema — slangman", "T. Wieringa — mangatwacht", "S. Bosma — noodstopman"],
    middelen: ["Vacuümwagen 28 + slangenset 60 m", "Walkietalkies", "4-gasmeter LEL/O2/H2S/CO", "O2-meters op de man", "Brancard, driepoot met lier, harnas", "Gelaatsscherm + zuurpak"],
    besloten: true, atex: false, zichtlijnNee: true, goedkeurder: "J. Veldkamp", goedkeurderTel: "06 12 34 56 78",
    seconden: 0, fotosVoor: 0, fotosNa: 0, materialen: {}, notitie: "", getekendOp: null, wagenuren: 0, man: 4,
  },
  {
    nr: "WB-2026-0898", opdrachtNr: "OP-2026-0085", aanvraagNr: null, asset: "WB-12", klant: "NoordChem B.V.", status: "getekend",
    titel: "Hogedruk spuitwerk platenpakket", locatie: "Hal 2", product: "Proceswater / spoelwater",
    asn: "ASN 0341-NL-26", datum: "2026-07-18", dag: "18 jul", wagen: "Spuitunit 5", crew: ["J. Smid — machinist"],
    middelen: ["Spuitunit 5"], besloten: false, atex: false, zichtlijnNee: false,
    goedkeurder: "J. Veldkamp", goedkeurderTel: "06 12 34 56 78",
    seconden: 21600, fotosVoor: 2, fotosNa: 2, materialen: { "Reinigingsmiddel": 12 }, notitie: "",
    getekendOp: "18 jul 15:10", getekendDoor: "J. Veldkamp", wagenuren: 6, man: 1, handtekening: nepHandtekening(2),
  },
  {
    nr: "SPOED-2026-0143", opdrachtNr: "OP-2026-0079", aanvraagNr: null, asset: "L-118", klant: "NoordChem B.V.", status: "gefactureerd",
    titel: "Spoedontstopping leiding", locatie: "Noordterrein", product: "Koelwaterslib",
    asn: "ASN 0712-NL-26", datum: "2026-07-23", dag: "23 jul", wagen: "Combiwagen 12", crew: ["Spoedploeg — 3 man"],
    middelen: ["Combiwagen 12"], besloten: false, atex: false, zichtlijnNee: false,
    goedkeurder: "R. Kuipers", goedkeurderTel: "06 87 65 43 21",
    seconden: 12600, fotosVoor: 2, fotosNa: 1, materialen: {}, notitie: "Respons 47 minuten.",
    getekendOp: "23 jul 11:20", getekendDoor: "R. Kuipers", wagenuren: 3.5, man: 3, toeslag: "Spoedtoeslag buiten werktijd", handtekening: nepHandtekening(5),
  },
].concat(STOP_BONNEN);

const MATERIAAL_OPTIES = [
  { naam: "Slang 20 m extra", prijs: 45 },
  { naam: "Absorptiekorrels", prijs: 18 },
  { naam: "Afdekzeil", prijs: 22 },
  { naam: "Reinigingsmiddel", prijs: 4.5 },
  { naam: "Koppelingset", prijs: 35 },
];

// Plausibele krabbel voor bonnen die in de demo al getekend zijn.
// Coördinaten in canvasruimte 640x220, gelijk aan het tekenvlak.
function nepHandtekening(zaad = 1) {
  const punten = [];
  let s = zaad * 9301;
  const rnd = () => ((s = (s * 9301 + 49297) % 233280) / 233280);
  const lijn = [];
  for (let i = 0; i <= 60; i++) {
    const t = i / 60;
    lijn.push({
      x: 40 + t * 300,
      y: 130 - Math.sin(t * 7 + zaad) * 38 - t * 20 + (rnd() - 0.5) * 8,
    });
  }
  punten.push(lijn);
  const streep = [];
  for (let i = 0; i <= 12; i++) streep.push({ x: 60 + i * 22, y: 152 + Math.sin(i / 2) * 4 });
  punten.push(streep);
  return punten;
}

const LMRA_BASIS = [
  { id: "vergunning", vraag: "Werkvergunning aanwezig en geldig?", blok: true },
  { id: "pbm", vraag: "PBM's compleet volgens werkplan?", blok: true },
  { id: "omgeving", vraag: "Omgeving vrij en afzetting geplaatst?", blok: false },
  { id: "slang", vraag: "Slangen en koppelingen gecontroleerd?", blok: true },
];
const LMRA_BESLOTEN = [
  { id: "vrijgave", vraag: "Vrijgavemeting door klant akkoord?", blok: true },
  { id: "mangat", vraag: "Mangatwacht op positie?", blok: true },
  { id: "gasmeter", vraag: "4-gasmeter gekalibreerd, meting akkoord?", blok: true },
  { id: "redding", vraag: "Driepoot en harnas opgesteld?", blok: true },
];
const LMRA_ZICHT = [{ id: "noodstop", vraag: "Noodstopman op positie, communicatie getest?", blok: true }];

const TARIEF = 78, WAGENTARIEF = 145;

/* ================= HELPERS ================= */
function tijdFormat(s) {
  const u = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), sec = s % 60;
  return `${String(u).padStart(2, "0")}:${String(m).padStart(2, "0")}:${String(sec).padStart(2, "0")}`;
}
function urenUit(sec) { return Math.round((sec / 3600) * 10) / 10; }

function bonBedrag(b) {
  const uren = urenUit(b.seconden) || 0;
  const mat = Object.entries(b.materialen || {}).reduce((s, [naam, aantal]) => {
    const m = MATERIAAL_OPTIES.find((x) => x.naam === naam);
    return s + (m ? m.prijs * aantal : 0);
  }, 0);
  const basis = uren * (b.man || 1) * TARIEF + (b.wagenuren || uren) * WAGENTARIEF + mat;
  return Math.round(b.toeslag ? basis * 1.35 : basis);
}

function berekenWerkplan(f) {
  const prod = productenVoor(f).find((p) => p.naam === f.product);
  const werk = WERKSOORTEN.find((w) => w.id === f.werksoort);

  const isReiniging = !werk || werk.soort === "reiniging";
  const crew = isReiniging ? [
    { rol: "Machinist", reden: "Machinebediening — te bevestigen met werkplan", vast: true },
    { rol: "Spuiter / slangman", reden: "Uitvoering — te bevestigen met werkplan", vast: true },
  ] : [
    { rol: "Machinist", reden: "Voorlopige inzet; discipline en competenties bevestigen", vast: false },
    { rol: "Spuiter / slangman", reden: "Voorlopige inzet; discipline en competenties bevestigen", vast: false },
  ];
  if (f.zichtlijn === "nee") crew.push({ rol: "Noodstopman", reden: "Geen directe zichtlijn — beoordeel communicatie en veilige stop", vast: false });
  if (f.besloten === "ja") crew.push({ rol: "Mangatwacht", reden: "Besloten ruimte — benodigde bewaking formeel vaststellen", vast: false });

  const middelen = [{ naam: werk?.materieel || "Materieel in werkopname bepalen", reden: werk ? werk.naam : "Basisinzet" }];
  if (f.afstand && Number(f.afstand) > 40) middelen.push({ naam: "Extra slanglengte (>40 m)", reden: `Wagen op ${f.afstand} m afstand` });
  if (f.zichtlijn === "nee" || f.walkie) middelen.push({ naam: "Walkietalkies (set)", reden: f.zichtlijn === "nee" ? "Geen zichtlijn — communicatie verplicht" : "Op verzoek" });
  if (f.gasmeter === "ja") middelen.push({ naam: "4-gasmeter (LEL/O2/H2S/CO)", reden: "Meegenomen door Industrie Service" });
  if (f.o2man === "ja") middelen.push({ naam: "O2-meters op de man", reden: "Persoonlijke bewaking besloten ruimte" });
  if (f.besloten === "ja") middelen.push({ naam: "Brancard, driepoot met lier, harnas", reden: "Redding uit besloten ruimte" });
  if (f.atex === "ja") middelen.push({ naam: "ATEX-uitvoering materieel + aarding", reden: "Werk in explosiegevaarlijke zone" });
  if (prod?.agressief) middelen.push({ naam: "Gelaatsscherm + zuurpak", reden: `Bijtend product: ${prod.naam}` });

  const blokkades = [], aandacht = [];
  if (werk && werk.soort === "specialistisch") aandacht.push({ titel: "Specialistische discipline: inzetplan beoordelen", tekst: "Benodigde vakbekwaamheden, vergunningen, keuringen en materieel moeten per opdrachtgever en werkomgeving door werkvoorbereiding worden vastgesteld; geen automatische veiligheidsvrijgave." });
  if (f.atex === "ja" && f.aarding === "nee")
    blokkades.push({ titel: "ATEX-zone zonder aardingspunt", tekst: "In een ATEX-zone kan niet gewerkt worden zonder aardingspunt. Regel dit vóór aanvang." });
  if (f.besloten === "ja" && f.vrijgave === "nee")
    blokkades.push({ titel: "Vrijgavemeting niet belegd", tekst: "U kent de gevaren van uw plant en product — zonder vrijgave betreden onze mensen de ruimte niet." });
  if (f.lossenExtern === "ja" && f.asnGeregeld === "nee")
    blokkades.push({ titel: "Afvalstroomnummer nog niet geregeld", tekst: "Analyses duren dagen tot weken. Zolang de wagen vol staat kunnen wij hem niet elders inzetten en lopen de uren door." });
  if (prod && prod.asnStatus === "geen" && !f.msdsUpload && f.product)
    blokkades.push({ titel: "MSDS ontbreekt", tekst: "Zonder veiligheidsinformatieblad kunnen wij risico's en PBM's niet vaststellen." });

  if (f.besloten === "ja" && f.reddingsteam === "nee")
    aandacht.push({ titel: "Geen reddingsteam op locatie", tekst: "Wij nemen reddingsmiddelen mee, maar een reddingsteam van de fabriek blijft aanbevolen." });
  if (f.gevaren.includes("H2S") && f.gasmeter !== "ja")
    aandacht.push({ titel: "H2S gemeld, geen gasmeting aangevraagd", tekst: "Bij H2S-risico adviseren wij standaard een 4-gasmeter." });
  if (f.gevaren.includes("O2-tekort") && f.o2man !== "ja")
    aandacht.push({ titel: "O2-tekort gemeld, geen persoonlijke meting", tekst: "Bij zuurstoftekort adviseren wij O2-meters op de man." });
  if (f.fotos === 0)
    aandacht.push({ titel: "Geen foto's van de situatie", tekst: "Foto's voorkomen verrassingen op locatie en versnellen de planning." });
  if (prod?.asnStatus === "loopt")
    aandacht.push({ titel: `Analyse loopt voor ${prod.naam}`, tekst: "Controleer de actuele analysetermijn en het afvalstroomnummer voordat afvoer wordt gepland." });

  const basisUren = werk ? werk.uren : 8;
  const uren = f.besloten === "ja" ? Math.round(basisUren * 1.3) : basisUren;
  const manuren = uren * crew.length;
  const prijsLaag = Math.round((manuren * TARIEF + uren * WAGENTARIEF) * 0.9 / 10) * 10;
  const prijsHoog = Math.round((manuren * TARIEF + uren * WAGENTARIEF) * 1.15 / 10) * 10;

  return { crew, middelen, blokkades, aandacht, uren, manuren, prijsLaag, prijsHoog, prod, werk };
}

/* ================= MINI-PDF — echte PDF-bytes, geen externe bibliotheek =================
   Genereert een geldig PDF 1.4-bestand: objecten, xref-tabel, trailer.
   Tekst in WinAnsi (Helvetica/Courier), dus Nederlandse leestekens werken.
   ====================================================================================== */

const PDF_W = 595.28, PDF_H = 841.89, PDF_M = 48;

function pdfVeilig(s) {
  return String(s ?? "")
    .replace(/\\/g, "\\\\")
    .replace(/\(/g, "\\(")
    .replace(/\)/g, "\\)")
    .replace(/€/g, "\x80")
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/[\u2013\u2014]/g, "-")
    .replace(/\u2192/g, "->")
    .replace(/[\u2713\u2714]/g, "v")
    .replace(/\u2191/g, "^")
    .replace(/[^\x00-\xFF]/g, "?");
}

function hexNaarRg(hex) {
  const h = hex.replace("#", "");
  const r = parseInt(h.slice(0, 2), 16) / 255;
  const g = parseInt(h.slice(2, 4), 16) / 255;
  const b = parseInt(h.slice(4, 6), 16) / 255;
  return `${r.toFixed(3)} ${g.toFixed(3)} ${b.toFixed(3)}`;
}

// Benadering van tekenbreedte; ruim genoeg voor rechts uitlijnen.
function pdfBreedte(t, size, vet, mono) {
  const s = String(t ?? "");
  if (mono) return s.length * size * 0.6;
  let w = 0;
  for (const ch of s) {
    if ("iljI.,:;'|!".includes(ch)) w += 0.28;
    else if ("ftr()[]- ".includes(ch)) w += 0.34;
    else if ("mwMW".includes(ch)) w += 0.85;
    else if (ch >= "A" && ch <= "Z") w += 0.68;
    else w += 0.53;
  }
  return w * size * (vet ? 1.05 : 1);
}

function pdfBouwer() {
  const paginas = [];
  const beelden = [];
  let ops = [];
  let y = PDF_M;
  let voetFn = null, vervolgFn = null;

  const api = {
    get y() { return y; },
    set y(v) { y = v; },

    zetVoettekst(fn) { voetFn = fn; },
    zetVervolgkop(fn) { vervolgFn = fn; },

    nieuwePagina() {
      if (ops.length) {
        if (voetFn) voetFn(api);
        paginas.push(ops.join("\n"));
      }
      ops = [];
      y = PDF_M;
      if (vervolgFn) vervolgFn(api);
    },

    ruimte(nodig) {
      if (y + nodig > PDF_H - PDF_M - 40) api.nieuwePagina();
    },

    vlak(x, yTop, w, h, kleur) {
      ops.push(`${hexNaarRg(kleur)} rg ${x.toFixed(2)} ${(PDF_H - yTop - h).toFixed(2)} ${w.toFixed(2)} ${h.toFixed(2)} re f`);
    },

    lijn(x1, yTop, x2, yTop2, kleur = "#DDE1E4", dikte = 0.8) {
      ops.push(`${dikte} w ${hexNaarRg(kleur)} RG ${x1.toFixed(2)} ${(PDF_H - yTop).toFixed(2)} m ${x2.toFixed(2)} ${(PDF_H - yTop2).toFixed(2)} l S`);
    },

    // uitlijn: 'links' | 'rechts'
    tekst(t, x, yTop, o = {}) {
      const size = o.size || 9.5;
      const font = o.mono ? "F3" : o.vet ? "F2" : "F1";
      const kleur = o.kleur || "#1B2129";
      const str = pdfVeilig(t);
      let px = x;
      if (o.uitlijn === "rechts") px = x - pdfBreedte(String(t ?? ""), size, o.vet, o.mono);
      ops.push(`BT /${font} ${size} Tf ${hexNaarRg(kleur)} rg ${px.toFixed(2)} ${(PDF_H - yTop).toFixed(2)} Td (${str}) Tj ET`);
    },

    // Tekst met automatische regelafbreking; geeft de nieuwe y terug.
    alinea(t, x, yTop, maxB, o = {}) {
      const size = o.size || 9.5;
      const woorden = String(t ?? "").split(/\s+/);
      let regel = "", cy = yTop;
      const schrijf = (r) => { api.tekst(r, x, cy, o); cy += size * 1.45; };
      woorden.forEach((w) => {
        const test = regel ? regel + " " + w : w;
        if (pdfBreedte(test, size, o.vet, o.mono) > maxB && regel) { schrijf(regel); regel = w; }
        else regel = test;
      });
      if (regel) schrijf(regel);
      return cy;
    },

    // Vectorhandtekening uit canvaspunten; schaalt op de werkelijke omvang
    handtekening(strokes, x, yTop, maxB, maxH) {
      if (!strokes || !strokes.length) return;
      let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
      strokes.forEach((l) => (l || []).forEach((p) => {
        if (p.x < minX) minX = p.x; if (p.x > maxX) maxX = p.x;
        if (p.y < minY) minY = p.y; if (p.y > maxY) maxY = p.y;
      }));
      const bw = Math.max(1, maxX - minX), bh = Math.max(1, maxY - minY);
      const schaal = Math.min(maxB / bw, maxH / bh, 0.9);
      const offX = x + (maxB - bw * schaal) / 2;
      const offY = yTop + (maxH - bh * schaal) / 2;
      const cmd = [`1.3 w ${hexNaarRg("#1B2129")} RG 1 J 1 j`];
      strokes.forEach((lijn) => {
        if (!lijn || lijn.length < 2) return;
        lijn.forEach((p, i) => {
          const px = offX + (p.x - minX) * schaal;
          const py = PDF_H - (offY + (p.y - minY) * schaal);
          cmd.push(`${px.toFixed(2)} ${py.toFixed(2)} ${i === 0 ? "m" : "l"}`);
        });
        cmd.push("S");
      });
      ops.push(cmd.join(" "));
    },

    // JPEG-foto (binaire string, baseline) op positie; img = { bin, w, h }
    afbeelding(img, x, yTop, w, h) {
      beelden.push(img);
      ops.push(`q ${w.toFixed(2)} 0 0 ${h.toFixed(2)} ${x.toFixed(2)} ${(PDF_H - yTop - h).toFixed(2)} cm /Im${beelden.length} Do Q`);
    },

    klaar() {
      if (ops.length) {
        if (voetFn) voetFn(api);
        paginas.push(ops.join("\n"));
      }
      return pdfSamenstellen(paginas, beelden);
    },
  };
  return api;
}

function pdfSamenstellen(paginas, beelden = []) {
  const n = paginas.length || 1;
  const paginaStart = 3;
  const inhoudStart = paginaStart + n;
  const fontStart = inhoudStart + n;

  const objecten = [];
  objecten[1] = "<< /Type /Catalog /Pages 2 0 R >>";
  objecten[2] = `<< /Type /Pages /Count ${n} /Kids [${Array.from({ length: n }, (_, i) => `${paginaStart + i} 0 R`).join(" ")}] >>`;

  for (let i = 0; i < n; i++) {
    objecten[paginaStart + i] =
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${PDF_W} ${PDF_H}] ` +
      `/Resources << /Font << /F1 ${fontStart} 0 R /F2 ${fontStart + 1} 0 R /F3 ${fontStart + 2} 0 R >>` +
      (beelden.length ? ` /XObject << ${beelden.map((_, j) => `/Im${j + 1} ${fontStart + 3 + j} 0 R`).join(" ")} >>` : "") + ` >> ` +
      `/Contents ${inhoudStart + i} 0 R >>`;
    const stroom = paginas[i] || "";
    objecten[inhoudStart + i] = `<< /Length ${stroom.length} >>\nstream\n${stroom}\nendstream`;
  }
  objecten[fontStart] = "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>";
  objecten[fontStart + 1] = "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>";
  objecten[fontStart + 2] = "<< /Type /Font /Subtype /Type1 /BaseFont /Courier /Encoding /WinAnsiEncoding >>";
  beelden.forEach((b, j) => {
    objecten[fontStart + 3 + j] = `<< /Type /XObject /Subtype /Image /Width ${b.w} /Height ${b.h} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${b.bin.length} >>\nstream\n${b.bin}\nendstream`;
  });

  let pdf = "%PDF-1.4\n";
  const offsets = [];
  for (let i = 1; i < objecten.length; i++) {
    offsets[i] = pdf.length;
    pdf += `${i} 0 obj\n${objecten[i]}\nendobj\n`;
  }
  const xrefPos = pdf.length;
  const totaal = objecten.length;
  pdf += `xref\n0 ${totaal}\n0000000000 65535 f \n`;
  for (let i = 1; i < totaal; i++) {
    pdf += `${String(offsets[i]).padStart(10, "0")} 00000 n \n`;
  }
  pdf += `trailer\n<< /Size ${totaal} /Root 1 0 R >>\nstartxref\n${xrefPos}\n%%EOF`;

  const bytes = new Uint8Array(pdf.length);
  for (let i = 0; i < pdf.length; i++) bytes[i] = pdf.charCodeAt(i) & 0xff;
  return bytes;
}

function pdfDownload(bytes, naam) {
  try {
    const blob = new Blob([bytes], { type: "application/pdf" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = naam;
    a.rel = "noopener";
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 8000);
  } catch (e) {
    console.error("PDF-download mislukt", e);
  }
}

/* ---------- Gedeelde bouwstenen voor beide documenten ---------- */

function nlGetal(n, dec = 2) {
  return Number(n || 0).toLocaleString("nl-NL", { minimumFractionDigits: dec, maximumFractionDigits: dec });
}
function eur(n, dec = 2) {
  return nlGetal(n, dec);   // valuta staat in de kolomkop; het euroteken ontbreekt in de basis-PDF-fonts
}

function pdfBriefhoofd(d, soort, nummer) {
  d.vlak(0, 0, PDF_W, 74, "#171D24");
  d.tekst("INDUSTRIE", PDF_M, 34, { size: 17, vet: true, kleur: "#FFFFFF" });
  d.tekst("SERVICE", PDF_M + pdfBreedte("INDUSTRIE", 17, true), 34, { size: 17, vet: true, kleur: "#FF6A1A" });
  d.tekst("Oosterhorn 30A, 9936 HD Farmsum  ·  0596 634 951  ·  info@industrie-service.nl", PDF_M, 52, { size: 7.5, kleur: "#9AA3AD" });
  d.tekst(soort.toUpperCase(), PDF_W - PDF_M, 30, { size: 11, vet: true, kleur: "#FFFFFF", uitlijn: "rechts" });
  d.tekst(nummer, PDF_W - PDF_M, 46, { size: 10, mono: true, kleur: "#FF6A1A", uitlijn: "rechts" });
  d.y = 100;
}

function pdfVervolgkop(d, soort, nummer) {
  d.vlak(0, 0, PDF_W, 30, "#171D24");
  d.tekst("INDUSTRIE SERVICE", PDF_M, 20, { size: 9, vet: true, kleur: "#FFFFFF" });
  d.tekst(`${soort} ${nummer} — vervolg`, PDF_W - PDF_M, 20, { size: 8, kleur: "#9AA3AD", uitlijn: "rechts" });
  d.y = 56;
}

function pdfKop(d, t, nodig = 46) {
  d.ruimte(nodig);
  d.tekst(t.toUpperCase(), PDF_M, d.y, { size: 8, vet: true, kleur: "#6B7480" });
  d.lijn(PDF_M, d.y + 5, PDF_W - PDF_M, d.y + 5, "#DDE1E4");
  d.y += 18;
}

function pdfRij(d, label, waarde, o = {}) {
  d.ruimte(16);
  d.tekst(label, PDF_M, d.y, { size: 9, kleur: "#6B7480" });
  d.tekst(waarde, PDF_M + 170, d.y, { size: 9, vet: o.vet, kleur: o.kleur || "#1B2129", mono: o.mono });
  d.y += 15;
}

function pdfVoettekst(d, tekst) {
  d.lijn(PDF_M, PDF_H - 62, PDF_W - PDF_M, PDF_H - 62, "#DDE1E4");
  d.tekst(tekst, PDF_M, PDF_H - 48, { size: 7.5, kleur: "#6B7480" });
  d.tekst("Industrie Service BV · KvK 00000000 · BTW NL000000000B01 · IBAN NL00 BANK 0000 0000 00", PDF_M, PDF_H - 38, { size: 7, kleur: "#9AA3AD" });
}

/* ---------- Document 1: opleverrapport bij de werkbon ---------- */

// Laadt de echte werkbonfoto's als bijgesneden JPEG voor in het opleverrapport.
async function laadPdfFoto(url, w = 480, h = 250) {
  const blob = await (await fetch(url)).blob();
  const bm = await createImageBitmap(blob);
  const c = document.createElement("canvas");
  c.width = w; c.height = h;
  const schaal = Math.max(w / bm.width, h / bm.height);
  const sw = w / schaal, sh = h / schaal;
  c.getContext("2d").drawImage(bm, (bm.width - sw) / 2, (bm.height - sh) / 2, sw, sh, 0, 0, w, h);
  const jpg = await new Promise((ok) => c.toBlob(ok, "image/jpeg", 0.8));
  const bytes = new Uint8Array(await jpg.arrayBuffer());
  let bin = "";
  for (let i = 0; i < bytes.length; i += 8192) bin += String.fromCharCode(...bytes.subarray(i, i + 8192));
  return { bin, w, h };
}

async function downloadOpleverrapport(bon) {
  const fotos = {};
  const voor = bon.fotoVoorUrls || [], na = bon.fotoNaUrls || [];
  const nV = bon.fotosVoor || 0;
  const totaal = Math.min(4, nV + (bon.fotosNa || 0));
  await Promise.all(Array.from({ length: totaal }, async (_, i) => {
    const url = i < nV ? voor[i] : na[i - nV];
    if (url) { try { fotos[i] = await laadPdfFoto(url); } catch { /* foto niet beschikbaar: vlak tonen */ } }
  }));
  pdfDownload(maakOpleverrapport(bon, fotos), `Opleverrapport-${bon.nr}.pdf`);
}

function maakOpleverrapport(bon, fotos = {}) {
  const d = pdfBouwer();
  d.zetVoettekst(() => pdfVoettekst(d, `Opleverrapport ${bon.nr} · ${bon.asset} · demo-document met fictieve gegevens`));
  d.zetVervolgkop(() => pdfVervolgkop(d, "Opleverrapport", bon.nr));
  pdfBriefhoofd(d, "Opleverrapport", bon.nr);

  d.tekst(bon.titel, PDF_M, d.y, { size: 14, vet: true });
  d.y += 20;
  d.tekst(`${bon.klant} · ${bon.locatie}`, PDF_M, d.y, { size: 9, kleur: "#6B7480" });
  d.y += 26;

  pdfKop(d, "Opdracht");
  pdfRij(d, "Installatie", `${bon.asset} — ${bon.titel}`, { vet: true });
  pdfRij(d, "Uitvoeringsdatum", bon.dag);
  pdfRij(d, "Product", bon.product);
  pdfRij(d, "Afvalstroomnummer", bon.asn, { mono: true, kleur: "#166B3D" });
  pdfRij(d, "Materieel", bon.wagen);
  d.y += 8;

  pdfKop(d, `Bemensing (${bon.crew.length} man)`, 40 + bon.crew.length * 14);
  bon.crew.forEach((c) => {
    d.ruimte(14);
    d.vlak(PDF_M, d.y - 6, 3, 8, "#FF6A1A");
    d.tekst(c, PDF_M + 10, d.y, { size: 9 });
    d.y += 14;
  });
  d.y += 8;

  pdfKop(d, "Veiligheid en LMRA", 80);
  const punten = [
    ["Werkvergunning aanwezig en geldig", true],
    ["PBM's compleet volgens werkplan", true],
    ["Omgeving vrij en afzetting geplaatst", true],
    ["Slangen en koppelingen gecontroleerd", true],
  ];
  if (bon.besloten) punten.push(["Vrijgavemeting door klant akkoord", true], ["Mangatwacht op positie", true], ["4-gasmeter gekalibreerd, meting akkoord", true], ["Driepoot en harnas opgesteld", true]);
  if (bon.zichtlijnOntbreekt || bon.zichtlijnNee) punten.push(["Noodstopman op positie, communicatie getest", true]);
  punten.forEach(([t, ok]) => {
    d.ruimte(14);
    d.vlak(PDF_M, d.y - 7, 9, 9, ok ? "#1F9D55" : "#D93025");
    d.tekst(ok ? "v" : "x", PDF_M + 2.4, d.y - 0.5, { size: 7.5, vet: true, kleur: "#FFFFFF" });
    d.tekst(t, PDF_M + 16, d.y, { size: 9 });
    d.y += 14;
  });
  d.y += 8;

  pdfKop(d, "Uitvoering");
  const uren = urenUit(bon.seconden);
  pdfRij(d, "Gewerkte tijd", `${tijdFormat(bon.seconden)}  (${nlGetal(uren, 1)} uur)`, { mono: true, vet: true });
  pdfRij(d, "Manuren", nlGetal(uren * (bon.man || bon.crew.length), 1), { mono: true });
  pdfRij(d, "QR-bevestiging installatie", "Ter plaatse gescand");

  const mat = Object.entries(bon.materialen || {}).filter(([, v]) => v > 0);
  if (mat.length) {
    d.y += 8;
    pdfKop(d, "Verbruikt materiaal");
    mat.forEach(([naam, aantal]) => {
      d.ruimte(14);
      d.tekst(naam, PDF_M, d.y, { size: 9 });
      d.tekst(String(aantal), PDF_W - PDF_M, d.y, { size: 9, mono: true, uitlijn: "rechts" });
      d.y += 14;
    });
  }

  if (bon.notitie) {
    d.y += 10;
    pdfKop(d, "Opmerkingen van de ploeg");
    d.ruimte(40);
    d.y = d.alinea(bon.notitie, PDF_M, d.y, PDF_W - 2 * PDF_M, { size: 9 });
  }

  d.y += 12;
  pdfKop(d, "Fotoregistratie", 130);
  const totaalF = Math.min(4, (bon.fotosVoor || 0) + (bon.fotosNa || 0));
  const bw = (PDF_W - 2 * PDF_M - 3 * 8) / 4;
  for (let i = 0; i < totaalF; i++) {
    const isVoor = i < (bon.fotosVoor || 0);
    const x = PDF_M + i * (bw + 8);
    if (fotos[i]) d.afbeelding(fotos[i], x, d.y, bw, 62);
    else d.vlak(x, d.y, bw, 62, isVoor ? "#6B4E2E" : "#3B6E8F");
    d.vlak(x, d.y + 48, bw, 14, "#171D24");
    d.tekst(isVoor ? `Voor ${i + 1}` : `Na ${i - (bon.fotosVoor || 0) + 1}`, x + 5, d.y + 58, { size: 7.5, vet: true, kleur: "#FFFFFF" });
  }
  d.y += 74;
  d.tekst("Foto's zijn op locatie vastgelegd in de werkbon-app en horen onlosmakelijk bij dit rapport.", PDF_M, d.y, { size: 7.5, kleur: "#6B7480" });
  d.y += 22;

  pdfKop(d, "Oplevering en akkoord", 165);
  const boxY = d.y;
  d.lijn(PDF_M, boxY, PDF_W - PDF_M, boxY, "#DDE1E4");
  d.tekst("Namens de klant", PDF_M, boxY + 16, { size: 8, kleur: "#6B7480" });
  d.tekst(bon.getekendDoor || bon.goedkeurder || "—", PDF_M, boxY + 30, { size: 10, vet: true });
  d.tekst(`Getekend: ${bon.getekendOp || "—"}`, PDF_M, boxY + 44, { size: 8, kleur: "#6B7480" });
  d.handtekening(bon.handtekening, PDF_M, boxY + 52, 205, 56);
  d.lijn(PDF_M, boxY + 112, PDF_M + 210, boxY + 112, "#6B7480", 0.6);

  d.tekst("Namens Industrie Service BV", PDF_W / 2 + 20, boxY + 16, { size: 8, kleur: "#6B7480" });
  d.tekst((bon.crew[0] || "Uitvoerend machinist").split("—")[0].trim(), PDF_W / 2 + 20, boxY + 30, { size: 10, vet: true });
  d.tekst("Digitaal vastgelegd in de werkbon-app", PDF_W / 2 + 20, boxY + 44, { size: 8, kleur: "#6B7480" });
  d.lijn(PDF_W / 2 + 20, boxY + 112, PDF_W - PDF_M, boxY + 112, "#6B7480", 0.6);

  return d.klaar();
}

/* ---------- Document 2: factuur ---------- */

function maakFactuur(bon) {
  const d = pdfBouwer();
  const factuurNr = "F-2026-" + bon.nr.slice(-4);
  d.zetVoettekst(() => pdfVoettekst(d, `Factuur ${factuurNr} · werkbon ${bon.nr} · demo-document met fictieve gegevens`));
  d.zetVervolgkop(() => pdfVervolgkop(d, "Factuur", factuurNr));
  pdfBriefhoofd(d, "Factuur", factuurNr);

  d.tekst("Factuuradres", PDF_M, d.y, { size: 8, kleur: "#6B7480" });
  d.tekst(bon.klant, PDF_M, d.y + 16, { size: 11, vet: true });
  d.tekst("t.a.v. Crediteurenadministratie", PDF_M, d.y + 30, { size: 9, kleur: "#6B7480" });
  d.tekst(bon.locatie || "—", PDF_M, d.y + 43, { size: 9, kleur: "#6B7480" });

  const rx = PDF_W - PDF_M;
  d.tekst("Factuurdatum", rx - 155, d.y, { size: 8, kleur: "#6B7480" });
  d.tekst(new Date().toLocaleDateString("nl-NL"), rx, d.y, { size: 9, mono: true, uitlijn: "rechts" });
  d.tekst("Vervaldatum", rx - 155, d.y + 14, { size: 8, kleur: "#6B7480" });
  d.tekst(new Date(Date.now() + 30 * 864e5).toLocaleDateString("nl-NL"), rx, d.y + 14, { size: 9, mono: true, uitlijn: "rechts" });
  d.tekst("Werkbon", rx - 155, d.y + 28, { size: 8, kleur: "#6B7480" });
  d.tekst(bon.nr, rx, d.y + 28, { size: 9, mono: true, uitlijn: "rechts" });
  d.tekst("Installatie", rx - 155, d.y + 42, { size: 8, kleur: "#6B7480" });
  d.tekst(bon.asset, rx, d.y + 42, { size: 9, mono: true, uitlijn: "rechts" });
  d.y += 76;

  d.tekst(bon.titel, PDF_M, d.y, { size: 11, vet: true });
  d.y += 24;

  // Tabelkop
  d.vlak(PDF_M, d.y - 10, PDF_W - 2 * PDF_M, 20, "#F2F3F1");
  d.tekst("Omschrijving", PDF_M + 8, d.y + 4, { size: 8, vet: true, kleur: "#6B7480" });
  d.tekst("Aantal", PDF_M + 300, d.y + 4, { size: 8, vet: true, kleur: "#6B7480" });
  d.tekst("Tarief (EUR)", PDF_M + 368, d.y + 4, { size: 8, vet: true, kleur: "#6B7480" });
  d.tekst("Bedrag (EUR)", PDF_W - PDF_M - 8, d.y + 4, { size: 8, vet: true, kleur: "#6B7480", uitlijn: "rechts" });
  d.y += 24;

  const uren = urenUit(bon.seconden);
  const man = bon.man || bon.crew.length;
  const regels = [
    [`Manuren ${bon.titel.toLowerCase()}`, `${nlGetal(uren * man, 1)} uur`, eur(TARIEF), uren * man * TARIEF],
    ["Inzet materieel " + (bon.wagen || ""), `${nlGetal(bon.wagenuren || uren, 1)} uur`, eur(WAGENTARIEF), (bon.wagenuren || uren) * WAGENTARIEF],
  ];
  Object.entries(bon.materialen || {}).filter(([, v]) => v > 0).forEach(([naam, aantal]) => {
    const m = MATERIAAL_OPTIES.find((x) => x.naam === naam);
    if (m) regels.push([naam, String(aantal), eur(m.prijs), m.prijs * aantal]);
  });

  let subtotaal = 0;
  regels.forEach(([oms, aantal, tarief, bedrag]) => {
    subtotaal += bedrag;
    d.ruimte(20);
    d.tekst(oms, PDF_M + 8, d.y, { size: 9 });
    d.tekst(aantal, PDF_M + 300, d.y, { size: 9, mono: true });
    d.tekst(tarief, PDF_M + 375, d.y, { size: 9, mono: true });
    d.tekst(eur(bedrag), PDF_W - PDF_M - 8, d.y, { size: 9, mono: true, uitlijn: "rechts" });
    d.y += 17;
    d.lijn(PDF_M, d.y - 6, PDF_W - PDF_M, d.y - 6, "#EEF0F2", 0.5);
  });

  if (bon.toeslag) {
    const t = subtotaal * 0.35;
    subtotaal += t;
    d.tekst(bon.toeslag, PDF_M + 8, d.y, { size: 9, kleur: "#E05200" });
    d.tekst("35%", PDF_M + 300, d.y, { size: 9, mono: true, kleur: "#E05200" });
    d.tekst(eur(t), PDF_W - PDF_M - 8, d.y, { size: 9, mono: true, kleur: "#E05200", uitlijn: "rechts" });
    d.y += 17;
    d.lijn(PDF_M, d.y - 6, PDF_W - PDF_M, d.y - 6, "#EEF0F2", 0.5);
  }

  d.y += 12;
  const btw = subtotaal * 0.21;
  const totaal = subtotaal + btw;
  const tx = PDF_W - PDF_M - 8;
  d.tekst("Subtotaal", tx - 110, d.y, { size: 9, kleur: "#6B7480" });
  d.tekst(eur(subtotaal), tx, d.y, { size: 9, mono: true, uitlijn: "rechts" });
  d.y += 16;
  d.tekst("BTW 21%", tx - 110, d.y, { size: 9, kleur: "#6B7480" });
  d.tekst(eur(btw), tx, d.y, { size: 9, mono: true, uitlijn: "rechts" });
  d.y += 10;
  d.vlak(PDF_W - PDF_M - 230, d.y, 230, 26, "#171D24");
  d.tekst("Totaal te voldoen (EUR)", PDF_W - PDF_M - 220, d.y + 17, { size: 9, vet: true, kleur: "#FFFFFF" });
  d.tekst(eur(totaal), tx, d.y + 17, { size: 11, vet: true, mono: true, kleur: "#FFFFFF", uitlijn: "rechts" });
  d.y += 46;

  pdfKop(d, "Onderbouwing");
  const onderbouwing = `Deze factuur volgt rechtstreeks uit werkbon ${bon.nr}, digitaal opgeleverd en ondertekend door ${bon.getekendDoor || bon.goedkeurder || "de opdrachtgever"} op ${bon.getekendOp || "de uitvoeringsdatum"}. Het bijbehorende opleverrapport met LMRA, fotoregistratie (${(bon.fotosVoor || 0) + (bon.fotosNa || 0)} opnamen) en handtekening is beschikbaar in het klantportaal. Uren en materiaal zijn ter plaatse geregistreerd; er is niets overgetypt.`;
  d.y = d.alinea(onderbouwing, PDF_M, d.y, PDF_W - 2 * PDF_M, { size: 9, kleur: "#3D4650" });
  d.y += 14;
  d.tekst("Alle bedragen in euro, inclusief btw waar aangegeven. Betaling binnen 30 dagen onder vermelding van het factuurnummer.", PDF_M, d.y, { size: 8.5, kleur: "#6B7480" });

  return d.klaar();
}

/* ---------- Document 3: weekstaat bij een meerdaagse opdracht ---------- */

function maakWeekstaat(o, bonnen, weekStart, ws) {
  const d = pdfBouwer();
  const nr = `WS-${o.nr.slice(-4)}-wk${weeknummer(weekStart)}`;
  d.zetVoettekst(() => pdfVoettekst(d, `Weekstaat ${nr} · opdracht ${o.nr} · demo-document met fictieve gegevens`));
  d.zetVervolgkop(() => pdfVervolgkop(d, "Weekstaat", nr));
  pdfBriefhoofd(d, "Weekstaat", nr);

  d.tekst(o.titel, PDF_M, d.y, { size: 14, vet: true });
  d.y += 20;
  d.tekst(`${o.klant} · installatie ${o.asset}`, PDF_M, d.y, { size: 9, kleur: "#6B7480" });
  d.y += 26;

  pdfKop(d, "Periode");
  pdfRij(d, "Week", `${weeknummer(weekStart)}   (${labelDatum(weekStart)} t/m ${labelDatum(plusDagen(weekStart, 4))})`, { vet: true });
  pdfRij(d, "Opdracht", `${o.nr} · ${labelDatum(o.van)} t/m ${labelDatum(o.tot)}`);
  pdfRij(d, "Contactpersoon", `${o.contact} · ${o.tel}`);
  d.y += 10;

  pdfKop(d, "Gewerkte dagen", 60 + bonnen.length * 18);
  d.vlak(PDF_M, d.y - 10, PDF_W - 2 * PDF_M, 20, "#F2F3F1");
  d.tekst("Dag", PDF_M + 8, d.y + 4, { size: 8, vet: true, kleur: "#6B7480" });
  d.tekst("Werkbon", PDF_M + 110, d.y + 4, { size: 8, vet: true, kleur: "#6B7480" });
  d.tekst("Man", PDF_M + 215, d.y + 4, { size: 8, vet: true, kleur: "#6B7480" });
  d.tekst("Uren", PDF_M + 265, d.y + 4, { size: 8, vet: true, kleur: "#6B7480" });
  d.tekst("Manuren", PDF_M + 325, d.y + 4, { size: 8, vet: true, kleur: "#6B7480" });
  d.tekst("Materiaal", PDF_W - PDF_M - 8, d.y + 4, { size: 8, vet: true, kleur: "#6B7480", uitlijn: "rechts" });
  d.y += 24;

  let totMu = 0, totU = 0;
  bonnen.forEach((b) => {
    const u = urenUit(b.seconden);
    const mu = u * (b.man || 1);
    totU += u; totMu += mu;
    const mat = Object.entries(b.materialen || {}).filter(([, v]) => v > 0).map(([k, v]) => `${k} ${v}`).join(", ") || "—";
    d.ruimte(20);
    d.tekst(b.dag, PDF_M + 8, d.y, { size: 9 });
    d.tekst(b.nr, PDF_M + 110, d.y, { size: 8, mono: true, kleur: "#6B7480" });
    d.tekst(String(b.man || 1), PDF_M + 215, d.y, { size: 9, mono: true });
    d.tekst(nlGetal(u, 1), PDF_M + 265, d.y, { size: 9, mono: true });
    d.tekst(nlGetal(mu, 1), PDF_M + 325, d.y, { size: 9, mono: true, vet: true });
    d.tekst(mat.length > 26 ? mat.slice(0, 26) + "…" : mat, PDF_W - PDF_M - 8, d.y, { size: 8, kleur: "#6B7480", uitlijn: "rechts" });
    d.y += 17;
    d.lijn(PDF_M, d.y - 6, PDF_W - PDF_M, d.y - 6, "#EEF0F2", 0.5);
  });

  d.y += 6;
  d.vlak(PDF_M, d.y - 10, PDF_W - 2 * PDF_M, 22, "#171D24");
  d.tekst(`Totaal week ${weeknummer(weekStart)}`, PDF_M + 8, d.y + 5, { size: 9, vet: true, kleur: "#FFFFFF" });
  d.tekst(`${nlGetal(totU, 1)} uur`, PDF_M + 265, d.y + 5, { size: 9, mono: true, kleur: "#FFFFFF" });
  d.tekst(`${nlGetal(totMu, 1)} manuren`, PDF_M + 325, d.y + 5, { size: 9, vet: true, mono: true, kleur: "#FFFFFF" });
  d.y += 30;

  const notities = bonnen.filter((b) => b.notitie);
  if (notities.length) {
    pdfKop(d, "Opmerkingen van de ploeg");
    notities.forEach((b) => {
      d.ruimte(30);
      d.tekst(b.dag, PDF_M, d.y, { size: 8, vet: true, kleur: "#6B7480" });
      d.y += 12;
      d.y = d.alinea(b.notitie, PDF_M, d.y, PDF_W - 2 * PDF_M, { size: 9 });
      d.y += 6;
    });
  }

  const mw = (o.meerwerk || []).filter((m) => m.akkoord);
  if (mw.length) {
    d.y += 6;
    pdfKop(d, "Meerwerk met akkoord");
    mw.forEach((m) => {
      d.ruimte(16);
      d.tekst(m.omschrijving, PDF_M, d.y, { size: 9 });
      d.tekst(`${nlGetal(m.manuren, 1)} mu`, PDF_W - PDF_M - 8, d.y, { size: 9, mono: true, uitlijn: "rechts" });
      d.y += 15;
    });
  }

  d.y += 12;
  pdfKop(d, "Akkoord opdrachtgever", 150);
  const boxY = d.y;
  d.tekst("Namens de klant", PDF_M, boxY + 14, { size: 8, kleur: "#6B7480" });
  d.tekst(ws ? ws.getekendDoor : "____________________", PDF_M, boxY + 28, { size: 10, vet: true });
  d.tekst(ws ? `Getekend: ${ws.getekendOp}` : "Datum: ______________", PDF_M, boxY + 42, { size: 8, kleur: "#6B7480" });
  if (ws) d.handtekening(ws.handtekening, PDF_M, boxY + 52, 200, 50);
  d.lijn(PDF_M, boxY + 110, PDF_M + 210, boxY + 110, "#6B7480", 0.6);

  d.tekst("Namens Industrie Service BV", PDF_W / 2 + 20, boxY + 14, { size: 8, kleur: "#6B7480" });
  d.tekst((bonnen[0]?.crew?.[0] || "Uitvoerend machinist").split("—")[0].trim(), PDF_W / 2 + 20, boxY + 28, { size: 10, vet: true });
  d.tekst("Digitaal vastgelegd in de werkbon-app", PDF_W / 2 + 20, boxY + 42, { size: 8, kleur: "#6B7480" });
  d.lijn(PDF_W / 2 + 20, boxY + 110, PDF_W - PDF_M, boxY + 110, "#6B7480", 0.6);
  d.y = boxY + 126;

  d.tekst("Met ondertekening bevestigt de opdrachtgever de hierboven verantwoorde uren en materialen.", PDF_M, d.y, { size: 8, kleur: "#6B7480" });

  return d.klaar();
}

/* ---------- Document 4: verzamelfactuur over een hele opdracht ---------- */

function maakVerzamelfactuur(o, bonnen) {
  const d = pdfBouwer();
  const nr = "F-2026-" + o.nr.slice(-4);
  d.zetVoettekst(() => pdfVoettekst(d, `Factuur ${nr} · opdracht ${o.nr} · demo-document met fictieve gegevens`));
  d.zetVervolgkop(() => pdfVervolgkop(d, "Factuur", nr));
  pdfBriefhoofd(d, "Verzamelfactuur", nr);

  d.tekst("Factuuradres", PDF_M, d.y, { size: 8, kleur: "#6B7480" });
  d.tekst(o.klant, PDF_M, d.y + 16, { size: 11, vet: true });
  d.tekst("t.a.v. Crediteurenadministratie", PDF_M, d.y + 30, { size: 9, kleur: "#6B7480" });

  const rx = PDF_W - PDF_M;
  d.tekst("Factuurdatum", rx - 155, d.y, { size: 8, kleur: "#6B7480" });
  d.tekst(new Date().toLocaleDateString("nl-NL"), rx, d.y, { size: 9, mono: true, uitlijn: "rechts" });
  d.tekst("Opdracht", rx - 155, d.y + 14, { size: 8, kleur: "#6B7480" });
  d.tekst(o.nr, rx, d.y + 14, { size: 9, mono: true, uitlijn: "rechts" });
  d.tekst("Periode", rx - 155, d.y + 28, { size: 8, kleur: "#6B7480" });
  d.tekst(`${labelDatum(o.van)} — ${labelDatum(o.tot)}`, rx, d.y + 28, { size: 9, mono: true, uitlijn: "rechts" });
  d.tekst("Installatie", rx - 155, d.y + 42, { size: 8, kleur: "#6B7480" });
  d.tekst(o.asset, rx, d.y + 42, { size: 9, mono: true, uitlijn: "rechts" });
  d.y += 74;

  d.tekst(o.titel, PDF_M, d.y, { size: 11, vet: true });
  d.y += 24;

  d.vlak(PDF_M, d.y - 10, PDF_W - 2 * PDF_M, 20, "#F2F3F1");
  d.tekst("Omschrijving", PDF_M + 8, d.y + 4, { size: 8, vet: true, kleur: "#6B7480" });
  d.tekst("Aantal", PDF_M + 300, d.y + 4, { size: 8, vet: true, kleur: "#6B7480" });
  d.tekst("Tarief (EUR)", PDF_M + 368, d.y + 4, { size: 8, vet: true, kleur: "#6B7480" });
  d.tekst("Bedrag (EUR)", PDF_W - PDF_M - 8, d.y + 4, { size: 8, vet: true, kleur: "#6B7480", uitlijn: "rechts" });
  d.y += 24;

  let subtotaal = 0;
  const regel = (oms, aantal, tarief, bedrag, kleur) => {
    subtotaal += bedrag;
    d.ruimte(20);
    d.tekst(oms, PDF_M + 8, d.y, { size: 9, kleur });
    d.tekst(aantal, PDF_M + 300, d.y, { size: 9, mono: true, kleur });
    d.tekst(tarief, PDF_M + 368, d.y, { size: 9, mono: true, kleur });
    d.tekst(eur(bedrag), PDF_W - PDF_M - 8, d.y, { size: 9, mono: true, uitlijn: "rechts", kleur });
    d.y += 17;
    d.lijn(PDF_M, d.y - 6, PDF_W - PDF_M, d.y - 6, "#EEF0F2", 0.5);
  };

  // Eén regel per werkdag, zodat de klant het naast zijn weekstaat kan leggen
  bonnen.forEach((b) => {
    const u = urenUit(b.seconden);
    const mu = u * (b.man || 1);
    if (mu > 0) regel(`Manuren ${b.dag}`, `${nlGetal(mu, 1)} uur`, eur(TARIEF), mu * TARIEF);
  });

  const wagenuren = bonnen.reduce((s, b) => s + (b.wagenuren || urenUit(b.seconden)), 0);
  if (wagenuren > 0) regel(`Inzet materieel (${bonnen.length} dagen)`, `${nlGetal(wagenuren, 1)} uur`, eur(WAGENTARIEF), wagenuren * WAGENTARIEF);

  const matTotaal = {};
  bonnen.forEach((b) => Object.entries(b.materialen || {}).forEach(([k, v]) => { matTotaal[k] = (matTotaal[k] || 0) + v; }));
  Object.entries(matTotaal).filter(([, v]) => v > 0).forEach(([naam, aantal]) => {
    const m = MATERIAAL_OPTIES.find((x) => x.naam === naam);
    if (m) regel(naam, String(aantal), eur(m.prijs), m.prijs * aantal);
  });

  (o.meerwerk || []).filter((m) => m.akkoord).forEach((m) => {
    regel(`Meerwerk: ${m.omschrijving}`, `${nlGetal(m.manuren, 1)} uur`, "—", m.bedrag, "#E05200");
  });

  d.y += 12;
  const btw = subtotaal * 0.21;
  const totaal = subtotaal + btw;
  const tx = PDF_W - PDF_M - 8;
  d.tekst("Subtotaal", tx - 110, d.y, { size: 9, kleur: "#6B7480" });
  d.tekst(eur(subtotaal), tx, d.y, { size: 9, mono: true, uitlijn: "rechts" });
  d.y += 16;
  d.tekst("BTW 21%", tx - 110, d.y, { size: 9, kleur: "#6B7480" });
  d.tekst(eur(btw), tx, d.y, { size: 9, mono: true, uitlijn: "rechts" });
  d.y += 10;
  d.vlak(PDF_W - PDF_M - 240, d.y, 240, 26, "#171D24");
  d.tekst("Totaal te voldoen (EUR)", PDF_W - PDF_M - 230, d.y + 17, { size: 9, vet: true, kleur: "#FFFFFF" });
  d.tekst(eur(totaal), tx, d.y + 17, { size: 11, vet: true, mono: true, kleur: "#FFFFFF", uitlijn: "rechts" });
  d.y += 46;

  pdfKop(d, "Onderbouwing");
  const wsLijst = (o.weekstaten || []).map((w) => `week ${weeknummer(w.weekStart)} (${w.getekendDoor}, ${w.getekendOp})`).join(", ");
  const tekst = `Deze factuur bundelt ${bonnen.length} werkbon${bonnen.length > 1 ? "nen" : ""} van opdracht ${o.nr}, uitgevoerd tussen ${labelDatum(o.van)} en ${labelDatum(o.tot)}.` +
    (wsLijst ? ` De uren zijn per week verantwoord en ondertekend: ${wsLijst}.` : "") +
    ` Alle opleverrapporten met LMRA, fotoregistratie en handtekening zijn beschikbaar in het klantportaal. Uren en materiaal zijn ter plaatse geregistreerd; er is niets overgetypt.`;
  d.y = d.alinea(tekst, PDF_M, d.y, PDF_W - 2 * PDF_M, { size: 9, kleur: "#3D4650" });
  d.y += 14;
  d.tekst("Alle bedragen in euro. Betaling binnen 30 dagen onder vermelding van het factuurnummer.", PDF_M, d.y, { size: 8.5, kleur: "#6B7480" });

  return d.klaar();
}

/* ================= GEDEELDE UI ================= */

function TagPlaat({ code, size = "md", dark }) {
  const pad = size === "lg" ? "px-4 py-2 text-xl" : size === "sm" ? "px-2 py-0.5 text-xs" : "px-3 py-1 text-sm";
  return (
    <span className={"relative inline-flex items-center justify-center font-bold tracking-widest rounded-sm border-2 " + pad}
      style={{
        fontFamily: MONO, color: dark ? "#E8EAED" : C.staalDonker,
        borderColor: dark ? "#5A6572" : "#9AA3AD",
        background: dark ? "linear-gradient(180deg,#2C343E 0%,#232B35 100%)" : "linear-gradient(180deg,#FDFDFC 0%,#E9EBEA 100%)",
        boxShadow: "inset 0 1px 0 rgba(255,255,255,0.35)",
      }}>
      <span className="absolute left-1 top-1 w-1 h-1 rounded-full" style={{ background: dark ? "#5A6572" : "#9AA3AD" }} />
      <span className="absolute right-1 top-1 w-1 h-1 rounded-full" style={{ background: dark ? "#5A6572" : "#9AA3AD" }} />
      <span className="absolute left-1 bottom-1 w-1 h-1 rounded-full" style={{ background: dark ? "#5A6572" : "#9AA3AD" }} />
      <span className="absolute right-1 bottom-1 w-1 h-1 rounded-full" style={{ background: dark ? "#5A6572" : "#9AA3AD" }} />
      {code}
    </span>
  );
}

function Chip({ status }) {
  const map = {
    gepland: { bg: "#EAF1F6", fg: C.blauw, l: "Gepland" },
    uitvoering: { bg: "#FFF0E6", fg: C.oranjeDiep, l: "In uitvoering" },
    afgerond: { bg: "#FBF7EA", fg: "#6E5309", l: "Wacht op weekstaat" },
    getekend: { bg: "#E8F5EE", fg: C.groenDiep, l: "Getekend" },
    gefactureerd: { bg: "#EEF0F2", fg: C.grijs, l: "Gefactureerd" },
    nieuw: { bg: "#FBF7EA", fg: "#6E5309", l: "Nieuw" },
    ingepland: { bg: "#EAF1F6", fg: C.blauw, l: "Ingepland" },
  };
  const s = map[status] || map.gepland;
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap" style={{ background: s.bg, color: s.fg }}>
      <span className="w-1.5 h-1.5 rounded-full" style={{ background: s.fg }} /> {s.l}
    </span>
  );
}

function TypeChip({ type }) {
  const m = { spoed: { bg: "#FBEAE8", fg: C.rood, l: "SPOED" }, gepland: { bg: "#EAF1F6", fg: C.blauw, l: "Gepland" }, stop: { bg: "#FFF0E6", fg: C.oranjeDiep, l: "Stop" } }[type] || { bg: "#EEF0F2", fg: C.grijs, l: type };
  return <span className="text-xs font-bold rounded-full px-2.5 py-0.5" style={{ background: m.bg, color: m.fg }}>{m.l}</span>;
}

function Kpi({ icoon: I, label, waarde, sub, accent }) {
  return (
    <div className="bg-white rounded-lg border border-zinc-200 p-3.5">
      <div className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide mb-1" style={{ color: C.grijs }}>
        <I size={13} style={{ color: accent || C.oranje }} /> {label}
      </div>
      <div className="text-xl font-bold" style={{ color: C.inkt, fontFamily: DISPLAY }}>{waarde}</div>
      {sub && <div className="text-xs mt-0.5" style={{ color: C.grijs }}>{sub}</div>}
    </div>
  );
}

function SectieTitel({ children, extra }) {
  return (
    <div className="flex items-end justify-between mb-3 mt-7 first:mt-0">
      <h2 className="text-base font-bold uppercase tracking-wide" style={{ color: C.inkt, fontFamily: DISPLAY }}>{children}</h2>
      {extra}
    </div>
  );
}

function Hint({ kleur = "amber", children }) {
  const s = kleur === "rood" ? { bg: "#FBEAE8", br: "#F0C4BF", fg: "#8C1D16" }
    : kleur === "groen" ? { bg: "#E8F5EE", br: "#BFE2CE", fg: "#14603A" }
      : kleur === "blauw" ? { bg: "#EAF1F6", br: "#C9DAE6", fg: "#2C536E" }
        : { bg: "#FBF7EA", br: "#EAD9A6", fg: "#6E5309" };
  return <div className="rounded-lg border px-3.5 py-3 text-sm mb-4" style={{ background: s.bg, borderColor: s.br, color: s.fg }}>{children}</div>;
}

function FotoKnop({ onFoto }) {
  const invoer = useRef(null);
  const [bezig, setBezig] = useState(false);
  return (
    <>
      <input ref={invoer} type="file" accept="image/*" capture="environment" multiple className="hidden"
        onChange={async (e) => {
          const lijst = [...(e.target.files || [])];
          e.target.value = "";
          if (!lijst.length) return;
          setBezig(true);
          try { for (const b of lijst) await onFoto(b); } finally { setBezig(false); }
        }} />
      <button onClick={() => invoer.current?.click()} disabled={bezig} className="w-full flex items-center justify-center gap-2 rounded-lg border-2 border-dashed text-sm font-bold"
        style={{ minHeight: "48px", borderColor: "#CDD3D9", color: C.staal, opacity: bezig ? 0.6 : 1 }}>
        <Camera size={17} /> {bezig ? "Foto verwerken…" : "Foto maken"}
      </button>
    </>
  );
}

function FotoTegel({ label, na, hoog = "88px", src }) {
  if (src) {
    return (
      <a href={src} target="_blank" rel="noreferrer" className="relative block rounded-lg overflow-hidden border border-zinc-300" style={{ height: hoog, background: "#1C2229" }}>
        <img src={src} alt={label} className="w-full h-full object-cover" loading="lazy" />
        <span className="absolute bottom-1.5 left-1.5 text-xs font-bold px-1.5 py-0.5 rounded" style={{ background: "rgba(23,29,36,0.85)", color: "#fff" }}>{label}</span>
      </a>
    );
  }
  return (
    <div className="relative rounded-lg overflow-hidden border border-zinc-300" style={{
      height: hoog,
      background: na ? "linear-gradient(135deg,#2C4A5E 0%,#3B6E8F 55%,#7FA8C4 100%)" : "linear-gradient(135deg,#3A2E22 0%,#6B4E2E 55%,#8A6A45 100%)",
    }}>
      <div className="absolute inset-0 opacity-20" style={{ background: "repeating-linear-gradient(45deg, transparent 0 10px, rgba(255,255,255,0.25) 10px 11px)" }} />
      <span className="absolute bottom-1.5 left-1.5 text-xs font-bold px-1.5 py-0.5 rounded" style={{ background: "rgba(23,29,36,0.85)", color: "#fff" }}>{label}</span>
    </div>
  );
}

function GroteKnop({ kleur = "donker", icoon: I, children, onClick, uit }) {
  const bg = uit ? "#B4BAC1" : kleur === "oranje" ? C.oranjeDiep : kleur === "groen" ? C.groenDiep : kleur === "rood" ? C.rood : C.staalDonker;
  return (
    <button onClick={uit ? undefined : onClick} className="w-full flex items-center justify-center gap-2.5 rounded-xl px-4 text-base font-bold text-white"
      style={{ background: bg, minHeight: "56px", cursor: uit ? "not-allowed" : "pointer" }}>
      {I && <I size={20} />} {children}
    </button>
  );
}

function Label({ children, verplicht }) {
  return <label className="block text-xs font-semibold uppercase tracking-wide mb-1.5" style={{ color: C.grijs }}>{children} {verplicht && <span style={{ color: C.oranje }}>*</span>}</label>;
}
function Tekstveld({ waarde, zet, plaats, type = "text" }) {
  return <input type={type} value={waarde} onChange={(e) => zet(e.target.value)} placeholder={plaats}
    className="w-full rounded-md border px-3 py-2 text-sm mb-4 bg-white" style={{ borderColor: "#CDD3D9", color: C.inkt }} />;
}
function JaNee({ waarde, zet, jaLabel = "Ja", neeLabel = "Nee" }) {
  return (
    <div className="flex gap-2 mb-4">
      {[["ja", jaLabel], ["nee", neeLabel]].map(([v, l]) => {
        const aan = waarde === v;
        return <button key={v} onClick={() => zet(v)} className="flex-1 rounded-md border-2 px-3 py-2 text-sm font-semibold"
          style={{ borderColor: aan ? C.staalDonker : "#CDD3D9", background: aan ? C.staalDonker : "#fff", color: aan ? "#fff" : C.grijs }}>{l}</button>;
      })}
    </div>
  );
}
function Vinkjes({ opties, waarden, zet }) {
  return (
    <div className="flex flex-wrap gap-2 mb-4">
      {opties.map((o) => {
        const aan = waarden.includes(o);
        return <button key={o} onClick={() => zet(aan ? waarden.filter((x) => x !== o) : [...waarden, o])}
          className="rounded-full border px-3 py-1.5 text-xs font-semibold"
          style={{ borderColor: aan ? C.staalDonker : "#CDD3D9", background: aan ? C.staalDonker : "#fff", color: aan ? "#fff" : C.grijs }}>
          {aan && "✓ "}{o}</button>;
      })}
    </div>
  );
}

/* ================= 1. PUBLIEKE WEBSITE ================= */

function Website({ naarWizard, naarPortaal, dienVerhuur, startPagina = "home" }) {
  const [pagina, setPagina] = useState(startPagina);
  const [menuOpen, setMenuOpen] = useState(false);
  const nav = [["home", "Home"], ["stops", "Stops & turnarounds"], ["diensten", "Diensten"], ["verhuur", "Verhuur"], ["veiligheid", "Veiligheid"], ["werken", "Werken bij"]];

  return (
    <div style={{ background: "#fff" }}>
      <div className="text-white text-xs" style={{ background: C.staalDonker }}>
        <div className="max-w-5xl mx-auto px-4 py-2 flex items-center gap-4">
          <span className="flex items-center gap-1.5"><MapPin size={12} /> Oosterhorn 30A, Farmsum</span>
          <a href="tel:0596634951" className="ml-auto flex items-center gap-1.5 font-bold"><Phone size={12} /> 0596 634 951</a>
        </div>
      </div>

      <header className="border-b bg-white" style={{ borderColor: "#E6E9EB" }}>
        <div className="max-w-5xl mx-auto px-4 py-3 flex items-center gap-3">
          <button onClick={() => setPagina("home")} className="cw-brand-site" title="Industrie Service — home">
            <img src="/industrie-service-logo.png" alt="Industrie Service B.V." />
          </button>
          <nav className="hidden lg:flex gap-1 ml-4">
            {nav.slice(1).map(([id, l]) => (
              <button key={id} onClick={() => setPagina(id)} className="px-2.5 py-1.5 text-sm font-semibold rounded"
                style={{ color: pagina === id ? C.inkt : C.grijs, background: pagina === id ? C.beton : "transparent" }}>{l}</button>
            ))}
          </nav>
          <button onClick={naarPortaal} className="ml-auto hidden sm:flex items-center gap-1.5 text-xs font-semibold rounded-md px-3 py-2 border" style={{ color: C.staal, borderColor: "#CDD3D9" }}>
            <ShieldCheck size={14} /> Klantportaal
          </button>
          <button onClick={() => setMenuOpen(!menuOpen)} className="lg:hidden p-2"><Menu size={18} style={{ color: C.staal }} /></button>
        </div>
        {menuOpen && (
          <div className="lg:hidden border-t px-4 py-2" style={{ borderColor: "#E6E9EB" }}>
            {nav.map(([id, l]) => (
              <button key={id} onClick={() => { setPagina(id); setMenuOpen(false); }} className="block w-full text-left py-2 text-sm font-semibold" style={{ color: C.inkt }}>{l}</button>
            ))}
            <button onClick={naarPortaal} className="block w-full text-left py-2 text-sm font-semibold" style={{ color: C.oranjeDiep }}>Klantportaal</button>
          </div>
        )}
      </header>

      {pagina === "home" && <WebHome naarWizard={naarWizard} naarPagina={setPagina} />}
      {pagina === "stops" && <WebStops naarWizard={naarWizard} />}
      {pagina === "diensten" && <WebDiensten naarWizard={naarWizard} />}
      {pagina === "verhuur" && <WebVerhuur dienVerhuur={dienVerhuur} />}
      {pagina === "veiligheid" && <WebVeiligheid />}
      {pagina === "werken" && <WebWerken />}

      <footer className="text-white mt-10" style={{ background: C.staalDonker }}>
        <div className="max-w-5xl mx-auto px-4 py-8 grid sm:grid-cols-3 gap-6 text-sm">
          <div>
            <img src="/industrie-service-logo.png" alt="Industrie Service B.V." style={{width:185,height:63,objectFit:"contain",background:"#fdfdfd",borderRadius:5,padding:"0 8px"}} />
            <p className="opacity-60">Probleemoplossers voor de industrie in Groningen, Delfzijl en de Eemshaven.</p>
          </div>
          <div className="opacity-70">
            <div className="font-semibold mb-1.5 opacity-100">Contact</div>
            <div>Oosterhorn 30A, 9936 HD Farmsum</div>
            <div>0596 634 951</div>
            <div>info@industrie-service.nl</div>
          </div>
          <div className="opacity-70">
            <div className="font-semibold mb-1.5 opacity-100">Uw probleem is onze uitdaging</div>
            <div>Bij een urgente situatie: bel altijd rechtstreeks. Een digitale demo-aanvraag verzendt geen e-mail of SMS.</div>
          </div>
        </div>
      </footer>
    </div>
  );
}

function WebHome({ naarWizard, naarPagina }) {
  return <div style={{background:"#F8FAF9"}}>
    <section className="cw-web-hero"><div className="cw-web-hero-photo"/>
      <div className="cw-web-hero-body"><div>INDUSTRIËLE REINIGING · TECHNIEK · MATERIEEL</div>
        <h1>Uw probleem is<br/><span>onze uitdaging.</span></h1>
        <p>Industrie Service B.V. ondersteunt fabrieken en bedrijfsterreinen met industriële reiniging, filtertechniek, specialistische werkzaamheden en machineverhuur. Vanuit Farmsum, met eigen materieel en korte lijnen.</p>
        <div className="cw-web-hero-actions"><button className="cw-btn cw-btn-yellow" onClick={()=>naarWizard("gepland")}><ClipboardCheck size={17}/> Dienst aanvragen <ArrowLeft size={17} style={{transform:'rotate(180deg)'}}/></button><button className="cw-btn cw-btn-glass" onClick={()=>naarPagina('diensten')}>Bekijk alle diensten <ChevronRight size={17}/></button><a className="cw-btn cw-btn-glass" href="tel:+31596634951"><Phone size={17}/> 0596 634 951</a></div>
      </div>
    </section>
    <section className="cw-web-services"><div className="cw-web-sectionlabel">WAAR WIJ GOED IN ZIJN</div><h2 className="cw-web-heading">Alle disciplines. Eén aanspreekpunt.</h2>
      <p className="cw-web-intro">Van tank- en putreiniging tot filterwissels, sloopwerk en terreinbeheer. Kies de activiteit en leg de werkvoorbereiding digitaal vast. Veiligheidseisen en inzet worden altijd door een vakbekwame werkvoorbereider bevestigd.</p>
      <div className="cw-service-grid">{DIENSTEN.slice(0,8).map(d=>{const I=DIENST_ICOON[d.icoon]||Wrench;return <button key={d.id} className="cw-service" onClick={()=>naarWizard('gepland',d.id)}><div className="cw-service-top"><div className="cw-icon cw-icon--mint"><I size={19}/></div><ChevronRight size={17}/></div><h3>{d.naam}</h3><p>{d.omschrijving}</p><div className="cw-service-bottom"><span>{d.groep}</span><span>Werk aanvragen <ChevronRight size={14}/></span></div></button>})}</div>
      <div className="mt-8 flex gap-3 flex-wrap"><button className="cw-btn cw-btn-dark" onClick={()=>naarPagina('diensten')}>Bekijk de volledige dienstverlening <ChevronRight size={17}/></button><button className="cw-btn" style={{background:'#e7f4eb',color:'#196b43'}} onClick={()=>naarPagina('verhuur')}>Machineverhuur <Truck size={16}/></button></div>
    </section>
    <section className="cw-web-services" style={{paddingTop:0}}><div className="cw-web-sectionlabel">DIGITALE WERKVOORBEREIDING</div><h2 className="cw-web-heading">Clearwork verbindt kantoor en werkvloer.</h2><p className="cw-web-intro">Digitale intake, inzetplanning, registratie van bevoegdheden en keuringen, LMRA, foto's en ondertekende werkbonnen op één plek. De app is in deze uitvoering een demonstratie van een geïntegreerd proces.</p>
      <div className="grid sm:grid-cols-3 gap-3">{[[ShieldCheck,'Veilig voorbereid','Controle van certificaten, materieelkeuringen en vrijgavepunten op uitvoeringsdatum.'],[CalendarDays,'Inzicht in capaciteit','Plan werkzaamheden, onderhoudsstops en personeel vooruit.'],[FileText,'Aantoonbaar opgeleverd','Werkbonnen, uren, fotoregistratie en rapporten zonder dubbel invoerwerk.']].map(([I,t,d])=><div key={t} className="p-5 rounded-xl border bg-white" style={{borderColor:'#dfeae3'}}><I size={24} style={{color:'#238253'}}/><h3 className="font-extrabold text-base mt-3" style={{color:'#1a4435'}}>{t}</h3><p className="text-sm mt-2" style={{color:'#708a7e'}}>{d}</p></div>)}</div>
    </section>
  </div>;
}
function WebStops({ naarWizard }) {
  return (
    <div className="max-w-5xl mx-auto px-4 py-10">
      <div className="text-xs font-bold uppercase tracking-widest mb-2" style={{ color: C.oranje }}>Landingspagina · SEO</div>
      <h1 className="text-3xl font-bold mb-3" style={{ color: C.inkt, fontFamily: DISPLAY }}>Reiniging tijdens uw onderhoudsstop</h1>
      <p className="text-base mb-6" style={{ color: C.grijs, maxWidth: "42rem" }}>
        Een turnaround kent geen speling. Wij reserveren capaciteit ruim vooraf, leveren de bemensing inclusief mangatwacht en noodstopman, en zorgen dat afvalstroomnummers geregeld zijn vóór de eerste wagen het terrein op rijdt.
      </p>
      <div className="grid sm:grid-cols-3 gap-3 mb-6">
        {[
          { t: "1. Vooraanmelding", d: "Meld uw stopvenster aan, ook als de scope nog niet vaststaat. Wij blokkeren capaciteit." },
          { t: "2. Werkvoorbereiding", d: "Per installatie leggen we producten, gevaren, PBM's en afvalstromen vast in het fabriekspaspoort." },
          { t: "3. Uitvoering en oplevering", d: "Dagelijkse voortgang in uw portaal, elke bon getekend opgeleverd met foto's." },
        ].map((s) => (
          <div key={s.t} className="rounded-lg border bg-white p-4" style={{ borderColor: "#DDE1E4" }}>
            <div className="text-sm font-bold mb-1" style={{ color: C.inkt, fontFamily: DISPLAY }}>{s.t}</div>
            <p className="text-sm" style={{ color: C.grijs }}>{s.d}</p>
          </div>
        ))}
      </div>
      <Hint kleur="blauw">
        Voor onderhoudsstops is vroegtijdige werkvoorbereiding essentieel. Beschikbaarheid en capaciteit worden pas na beoordeling door planning bevestigd.
      </Hint>
      <button onClick={() => naarWizard("gepland")} className="flex items-center gap-2 text-sm font-bold rounded-md px-5 py-3 text-white" style={{ background: C.oranjeDiep }}>
        <CalendarDays size={16} /> Stop aanmelden
      </button>
    </div>
  );
}

function WebDiensten({ naarWizard }) {
  return (
    <div className="max-w-5xl mx-auto px-4 py-10">
      <div className="cw-web-sectionlabel">ALLE INDUSTRIËLE DIENSTEN</div>
      <h1 className="cw-web-heading">Voor elke uitdaging een aanpak op maat.</h1>
      <p className="cw-web-intro">Het aanbod is afgestemd op de dienstencategorieën van industrie-service.nl. Doorlooptijden zijn uitsluitend indicatief en worden pas na opname en risicobeoordeling bevestigd.</p>
      <div className="grid sm:grid-cols-2 gap-3">
        {WERKSOORTEN.map((w) => (
          <div key={w.id} className="rounded-lg border bg-white p-4 flex items-start gap-3" style={{ borderColor: "#DDE1E4" }}>
            <w.icoon size={22} style={{ color: C.oranje }} className="mt-0.5 shrink-0" />
            <div className="flex-1">
              <div className="text-base font-bold" style={{ color: C.inkt, fontFamily: DISPLAY }}>{w.naam}</div>
              <p className="text-sm" style={{ color: C.grijs }}>{DIENSTEN.find(x=>x.id===w.id)?.omschrijving}</p>
            </div>
            <button onClick={() => naarWizard("gepland",w.id)} className="text-xs font-bold rounded-md px-3 py-2 border whitespace-nowrap" style={{ color: C.staal, borderColor: "#CDD3D9" }}>Aanvragen</button>
          </div>
        ))}
      </div>
    </div>
  );
}

function WebVerhuur({ dienVerhuur }) {
  const [gekozen, setGekozen] = useState("minikraan");
  const [form,setForm] = useState({klant:"",contact:"",email:"",tel:"",van:"",tot:"",opmerking:"",bediening:"Met machinist",transport:"Afleveren op locatie"});
  const [resultaat,setResultaat] = useState(null);
  const zet=(k,v)=>setForm(x=>({...x,[k]:v}));
  const verstuur=(e)=>{e.preventDefault();if(!gekozen||!form.klant.trim()||!form.contact.trim()||!form.email.includes('@')||!form.van||!form.tot||form.tot<form.van)return;
    const nr=dienVerhuur({...form, categorie:VERHUUR_CATEGORIEEN.find(x=>x.id===gekozen)?.naam});setResultaat(nr);};
  return <div className="cw-rental"><div className="cw-web-sectionlabel">MACHINEVERHUUR</div><h1 className="cw-web-heading">Materieel huren. Snel geregeld.</h1><p className="cw-web-intro">Vraag beschikbaarheid aan voor minikranen, grondverzet- en terreinmachines. Industrie Service verhuurt met of zonder machinist. Ophalen of laten afleveren is mogelijk. Beschikbaarheid, condities en tarieven worden pas na beoordeling bevestigd.</p>
    <div className="cw-rental-grid">{VERHUUR_CATEGORIEEN.map(v=><button type="button" onClick={()=>{setGekozen(v.id);setResultaat(null)}} className={'cw-rental-card '+(gekozen===v.id?'active':'')} key={v.id}><Truck size={22} style={{color:'#257747'}}/><strong>{v.naam}</strong><p>{v.omschrijving}</p><span className="cw-status cw-status--green">Beschikbaarheid op aanvraag</span></button>)}</div>
    {resultaat?<div className="cw-rental-success"><CheckCircle2 size={26}/><h3 className="font-extrabold text-lg mt-3">Aanvraag {resultaat} geregistreerd</h3><p className="mt-2">Je aanvraag is opgeslagen in Clearwork en zichtbaar in Planning. Dit is een demonstratie: er wordt nog geen automatische bevestigingsmail verstuurd.</p><button className="cw-btn cw-btn-dark" onClick={()=>{setResultaat(null);setForm({klant:'',contact:'',email:'',tel:'',van:'',tot:'',opmerking:'',bediening:'Met machinist',transport:'Afleveren op locatie'})}}>Nieuwe verhuuraanvraag</button></div>:
    <form className="cw-rental-form" onSubmit={verstuur}><h2 className="font-bold text-lg mb-4" style={{color:'#1e4635'}}>Beschikbaarheid aanvragen — {VERHUUR_CATEGORIEEN.find(x=>x.id===gekozen)?.naam}</h2><div className="cw-rental-form-grid">
      <label>Bedrijf / opdrachtgever *<input required value={form.klant} onChange={e=>zet('klant',e.target.value)} placeholder="Bedrijfsnaam"/></label>
      <label>Contactpersoon *<input required value={form.contact} onChange={e=>zet('contact',e.target.value)} placeholder="Naam contactpersoon"/></label>
      <label>E-mailadres *<input type="email" required value={form.email} onChange={e=>zet('email',e.target.value)} placeholder="naam@bedrijf.nl"/></label>
      <label>Telefoonnummer<input type="tel" value={form.tel} onChange={e=>zet('tel',e.target.value)} placeholder="Bij voorkeur mobiel"/></label>
      <label>Gewenste startdatum *<input type="date" required value={form.van} onChange={e=>zet('van',e.target.value)} min={VANDAAG_ISO}/></label>
      <label>Gewenste einddatum *<input type="date" required value={form.tot} onChange={e=>zet('tot',e.target.value)} min={form.van||VANDAAG_ISO}/></label>
      <label>Bediening<select value={form.bediening} onChange={e=>zet('bediening',e.target.value)}><option>Met machinist</option><option>Zonder machinist</option><option>Graag advies</option></select></label>
      <label>Transport<select value={form.transport} onChange={e=>zet('transport',e.target.value)}><option>Afleveren op locatie</option><option>Zelf ophalen</option><option>Nog te bespreken</option></select></label>
    </div><label className="mt-3">Opmerkingen / toepassing<input value={form.opmerking} onChange={e=>zet('opmerking',e.target.value)} placeholder="Locatie, toepassing, gewenste capaciteit"/></label><button className="cw-btn cw-btn-dark" type="submit"><Send size={16}/> Verhuuraanvraag opslaan</button></form>}
    </div>;
}
function WebVeiligheid() {
  return (
    <div className="max-w-5xl mx-auto px-4 py-10">
      <h1 className="text-2xl font-bold mb-2" style={{ color: C.inkt, fontFamily: DISPLAY }}>Veiligheid is geen bijzaak</h1>
      <p className="text-sm mb-5" style={{ color: C.grijs, maxWidth: "40rem" }}>
        Clearwork ondersteunt LMRA, keuringen en registraties voor werkzaamheden in industriële omgevingen. De actuele wet- en regelgeving, opdrachtgevervoorschriften en vrijgaveprocedure blijven leidend. De onderstaande controles zijn een voorbeeld van de werkwijze, geen bewijs van bedrijfsaccreditatie.
      </p>
      <div className="grid sm:grid-cols-2 gap-2 mb-6">
        {CERTIFICATEN.map((c) => (
          <div key={c.naam} className="bg-white border rounded-lg px-4 py-3 flex items-center gap-3" style={{ borderColor: "#DDE1E4" }}>
            <BadgeCheck size={18} style={{ color: C.groen }} />
            <div className="flex-1">
              <div className="text-sm font-medium" style={{ color: C.inkt }}>{c.naam}</div>
              <div className="text-xs" style={{ color: C.grijs }}>{c.geldig}</div>
            </div>
          </div>
        ))}
      </div>
      <Hint kleur="groen">Bij besloten ruimten worden passende werkvergunningen, gasmetingen, reddingsorganisatie, toezicht en middelen per situatie vastgesteld. De opdrachtgever en uitvoerende organisatie bevestigen de vereisten vóór aanvang.</Hint>
    </div>
  );
}

function WebWerken() {
  return (
    <div className="max-w-5xl mx-auto px-4 py-12">
      <div className="cw-web-sectionlabel">WERKEN BIJ</div>
      <h1 className="cw-web-heading">Samen de industrie in beweging houden.</h1>
      <p className="cw-web-intro">Interesse in industriële reiniging, techniek of machinebediening? Bekijk de actuele vacatures en mogelijkheden rechtstreeks bij Industrie Service. Deze demo toont bewust geen onbevestigde vacatures.</p>
      <div className="cw-compliance-hero" style={{maxWidth:680,marginTop:24}}><HardHat size={28}/><div><strong>Werk in een praktische, industriële omgeving</strong><p>Neem voor functies, vereiste certificaten en arbeidsvoorwaarden contact op met het bedrijf.</p></div></div>
      <div className="flex flex-wrap gap-3 mt-6"><a href="https://www.industrie-service.nl/werken-bij/" className="cw-btn cw-btn-yellow" target="_blank" rel="noopener noreferrer"><Briefcase size={16}/> Bekijk actuele vacatures <ChevronRight size={16}/></a><a href="mailto:info@industrie-service.nl?subject=Interesse%20in%20werken%20bij%20Industrie%20Service" className="cw-btn cw-btn-dark"><Send size={16}/> Contact opnemen</a></div>
    </div>
  );
}

/* ================= 2. INTAKE-WIZARD ================= */

const LEEG_FORM = {
  mode: null, bekendeKlant: null, fabriek: "", contact: "", afdeling: "", werktijden: "", po: "", datum: "",
  werksoort: "", product: "", msdsUpload: false, msdsBestand: null, fotos: 0, fotosBijlagen: [], omschrijving: "", afstand: "", aarding: "", walkie: false,
  zichtlijn: "", besloten: "", gevaren: [], vrijgave: "", reddingsteam: "", gasmeter: "", o2man: "",
  atex: "", pbm: [], veiligheidsfilm: "", bedrijfswater: "", lossenIntern: "", lossenExtern: "", asnGeregeld: "",
  goedkeurder: "", goedkeurderTel: "", asset: "",
};


const WIZ_STAPPEN = ["Situatie", "Werk & product", "Veiligheid", "Lossen & afvoer"];

const VOORBEELD_MAILS = [
  { l: "Spoed: lekkende tank", t: `Goedemorgen,

Bij ons op Chemie Park Delfzijl (NoordChem B.V.) is vannacht de niveaumeting van opslagtank TK-101 uitgevallen. Er zit flink sediment van natronloog op de bodem en de productie van lijn 2 staat stil. Kunnen jullie vandaag nog komen zuigen? Waarschijnlijk moet er ook iemand via het mangat naar binnen.

Melden bij poort 3, wachtgebouw. Werktijden 07:00-16:00, maar voor spoed zijn we 24/7 bereikbaar. Opstelplaats ligt ca. 25 meter van de tank. Inkoopnummer PO-88213.

Met vriendelijke groet,
Jan Veldkamp
Utilities NoordChem
06 12 34 56 78` },
  { l: "Geplande stop reactor", t: `Hallo,

Voor de geplande stop in week 36 willen we reactor R-301 in hal 3 laten reinigen. Er zit aankoeking op de wanden; dus spuiten én zuigen. Product: zwavelhoudende slurry, analyse loopt nog. Er is een ATEX-zone rond de reactor. Wij meten zelf vrij en hebben een reddingsteam stand-by.

Graag een voorstel met bezetting.

Groet,
Petra de Wit
Maintenance planner NoordChem B.V.
0596 123 456` },
  { l: "Telefoonnotitie riool", t: `Telefoon 9:40 — Hendriks van Eemsport Chemicals belde: rioolstelsel noordterrein loopt traag, putten 3 t/m 7 vol slib. Graag deze of volgende week reinigen. Lossen intern niet mogelijk, moet extern worden afgevoerd. Terugbellen op 06-41 22 87 90.` },
];

function AiIntakePaneel({ onVul }) {
  const [open, setOpen] = useState(false);
  const [tekst, setTekst] = useState("");
  const [bezig, setBezig] = useState(false);
  const [res, setRes] = useState(null);
  const [fout, setFout] = useState(null);
  const leesUit = async () => {
    setBezig(true); setFout(null);
    try {
      const r = await aiIntake(tekst);
      setRes(r);
      onVul(r.velden);
    } catch (e) { setFout("Uitlezen niet gelukt — vul het formulier handmatig in. (" + e.message + ")"); } finally { setBezig(false); }
  };
  if (!open) {
    return (
      <button onClick={() => setOpen(true)} className="w-full rounded-lg border-2 border-dashed p-4 mb-5 text-left flex items-center gap-3"
        style={{ borderColor: C.oranje, background: "#FFF4EC" }}>
        <Zap size={20} style={{ color: C.oranjeDiep }} />
        <div className="flex-1">
          <div className="text-sm font-bold" style={{ color: C.inkt }}>Heeft u al een mail of specificatie? Plak hem hier.</div>
          <div className="text-xs mt-0.5" style={{ color: C.grijs }}>AI leest uw bericht uit en vult het formulier voor u in. U controleert alleen.</div>
        </div>
        <ChevronRight size={18} style={{ color: C.oranjeDiep }} />
      </button>
    );
  }
  return (
    <div className="rounded-lg border p-4 mb-5" style={{ borderColor: "#F3C6A8", background: "#FFF9F4" }}>
      <div className="flex items-center gap-2 mb-2">
        <Zap size={16} style={{ color: C.oranjeDiep }} />
        <div className="text-sm font-bold" style={{ color: C.inkt }}>Aanvraag uitlezen met AI</div>
        <button onClick={() => setOpen(false)} className="ml-auto" aria-label="Sluiten"><X size={16} style={{ color: C.grijs }} /></button>
      </div>
      <div className="flex flex-wrap gap-1.5 mb-2">
        {VOORBEELD_MAILS.map((v) => (
          <button key={v.l} onClick={() => { setTekst(v.t); setRes(null); }} className="text-xs font-semibold rounded-full px-2.5 py-1 border" style={{ borderColor: "#E6D3C4", color: C.staal, background: "#fff" }}>{v.l}</button>
        ))}
      </div>
      <textarea value={tekst} onChange={(e) => setTekst(e.target.value)} rows={7} placeholder="Plak hier de mail, telefoonnotitie of specificatie…"
        className="w-full rounded-md border px-3 py-2 text-sm bg-white" style={{ borderColor: "#CDD3D9", color: C.inkt }} />
      <div className="flex items-center gap-3 mt-2">
        <button onClick={leesUit} disabled={bezig || !tekst.trim()} className="flex items-center gap-1.5 text-sm font-bold rounded-md px-4 py-2.5 text-white"
          style={{ background: bezig || !tekst.trim() ? "#B4BAC1" : C.oranjeDiep }}>
          <Zap size={15} /> {bezig ? "Bezig met uitlezen…" : "Uitlezen en invullen"}
        </button>
        {res && <span className="text-xs" style={{ color: C.groenDiep }}>✓ Ingevuld via {res.bron === "claude" ? "Claude AI" : "regelherkenning"}{res.velden.zekerheid ? ` · zekerheid ${res.velden.zekerheid}` : ""}</span>}
      </div>
      {fout && <div className="text-xs mt-2" style={{ color: C.rood }}>{fout}</div>}
      {res?.waarschuwing && <div className="text-xs mt-2" style={{ color: C.amber }}>{res.waarschuwing}</div>}
      {res?.velden?.samenvatting && <div className="text-sm mt-3" style={{ color: C.staal }}><b>Samenvatting:</b> {res.velden.samenvatting}</div>}
      {res?.velden?.ontbreekt?.length > 0 && (
        <div className="mt-2 text-sm" style={{ color: "#6E5309" }}>
          <b>Nog aanvullen:</b>
          <ul className="list-disc ml-5 mt-1">{res.velden.ontbreekt.map((o) => <li key={o}>{o}</li>)}</ul>
        </div>
      )}
    </div>
  );
}

// Zet AI-velden om naar het intakeformulier: alleen niet-lege waarden overnemen.
function formUitAi(f, v) {
  const uit = { ...f };
  const tekstVelden = ["fabriek", "contact", "afdeling", "werktijden", "po", "datum", "werksoort", "asset", "product", "omschrijving",
    "zichtlijn", "besloten", "atex", "aarding", "afstand", "bedrijfswater", "lossenExtern", "goedkeurder", "goedkeurderTel"];
  for (const k of tekstVelden) if (v[k]) uit[k] = String(v[k]);
  for (const k of ["gevaren", "pbm"]) if (v[k]?.length) uit[k] = v[k];
  if (v.mode) uit.mode = v.mode;
  const herkend = uit.klantId ? KLANTEN_ACTUEEL.find((k) => k.id === uit.klantId) : zoekKlant(v.fabriek || "", KLANTEN_ACTUEEL);
  if (!uit.bekendeKlant) uit.bekendeKlant = herkend ? "ja" : "nee";
  if (uit.bekendeKlant === "ja" && herkend) for (const [k, w] of Object.entries(paspoortVoorvul(herkend))) if (!uit[k] || (Array.isArray(uit[k]) && !uit[k].length)) uit[k] = w;
  return uit;
}

function Wizard({ startMode, startWerk, terug, dienIn, klanten = [], eigenKlant = null, startKlant = null }) {
  const vast = eigenKlant || startKlant;
  const [f, setF] = useState({ ...LEEG_FORM, ...(vast ? paspoortVoorvul(vast) : {}), mode: startMode || null, werksoort: startWerk || "" });
  const [stap, setStap] = useState(0);
  const [klaar, setKlaar] = useState(false);
  const [nieuwNr, setNieuwNr] = useState(null);
  const [paneelOpen, setPaneelOpen] = useState(false);

  const zet = (k, v) => setF((o) => ({ ...o, [k]: v }));
  const wp = berekenWerkplan(f);

  const kanVerder = stap === 0 ? f.mode && f.bekendeKlant && f.fabriek && f.contact
    : stap === 1 ? f.werksoort && f.product && f.asset
      : stap === 2 ? f.zichtlijn && f.besloten && f.atex && f.aarding
        : f.bedrijfswater && f.lossenExtern && f.goedkeurder;

  const versturen = () => {
    const nr = dienIn(f, wp);
    setNieuwNr(nr);
    setKlaar(true);
  };

  return (
    <div style={{ background: C.beton, minHeight: "100vh" }}>
      <header className="border-b bg-white" style={{ borderColor: "#DDE1E4" }}>
        <div className="max-w-6xl mx-auto px-4 py-3 flex items-center gap-3">
          <button onClick={terug} className="flex items-center gap-1.5 text-sm font-semibold" style={{ color: C.grijs }}>
            <ChevronLeft size={16} /> Terug
          </button>
          <span className="text-sm font-bold" style={{ fontFamily: DISPLAY, color: C.inkt }}>Opdracht aanmelden{(eigenKlant || startKlant) ? ` · ${(eigenKlant || startKlant).naam}` : ""}</span>
          <a href="tel:0596634951" className="ml-auto flex items-center gap-1.5 text-xs font-bold rounded-md px-3 py-2 text-white" style={{ background: C.rood }}>
            <Phone size={14} /> 24/7
          </a>
        </div>
      </header>

      {!klaar && (
        <div className="border-b bg-white" style={{ borderColor: "#DDE1E4" }}>
          <div className="max-w-6xl mx-auto px-4 py-2.5 flex gap-1 overflow-x-auto">
            {WIZ_STAPPEN.map((s, i) => (
              <div key={s} className="flex items-center gap-2 shrink-0">
                <div className="flex items-center gap-1.5 px-2 py-1 rounded-md" style={{ background: i === stap ? C.staalDonker : "transparent" }}>
                  <span className="w-5 h-5 rounded-full flex items-center justify-center text-xs font-bold"
                    style={{ background: i < stap ? C.groen : i === stap ? C.oranje : "#DDE1E4", color: i <= stap ? "#fff" : C.grijs }}>
                    {i < stap ? "✓" : i + 1}
                  </span>
                  <span className="text-xs font-semibold whitespace-nowrap" style={{ color: i === stap ? "#fff" : C.grijs }}>{s}</span>
                </div>
                {i < WIZ_STAPPEN.length - 1 && <ChevronRight size={14} style={{ color: "#C4CACF" }} />}
              </div>
            ))}
          </div>
        </div>
      )}

      <main className="max-w-6xl mx-auto px-4 py-6 grid lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2">
          <div className="bg-white rounded-lg border p-5" style={{ borderColor: "#DDE1E4" }}>
            {klaar ? (
              <WizKlaar f={f} wp={wp} nr={nieuwNr} terug={terug} />
            ) : (
              <>
                {stap === 0 && <AiIntakePaneel onVul={(v) => setF((o) => formUitAi(o, v))} />}
                {stap === 0 && <WizStart f={f} zet={zet} klanten={klanten} eigenKlant={eigenKlant} vul={(k) => setF((o) => ({ ...o, ...paspoortVoorvul(k) }))} />}
                {stap === 1 && <WizWerk f={f} zet={zet} />}
                {stap === 2 && <WizVeiligheid f={f} zet={zet} />}
                {stap === 3 && <WizLossen f={f} zet={zet} />}

                <div className="flex items-center gap-3 mt-6 pt-5 border-t" style={{ borderColor: "#E6E9EB" }}>
                  {stap > 0 && (
                    <button onClick={() => setStap(stap - 1)} className="flex items-center gap-1.5 text-sm font-semibold rounded-md px-4 py-2.5 border" style={{ color: C.staal, borderColor: "#CDD3D9" }}>
                      <ChevronLeft size={16} /> Terug
                    </button>
                  )}
                  {stap < 3 ? (
                    <button disabled={!kanVerder} onClick={() => setStap(stap + 1)} className="ml-auto flex items-center gap-1.5 text-sm font-bold rounded-md px-5 py-2.5 text-white"
                      style={{ background: kanVerder ? C.staalDonker : "#B4BAC1", cursor: kanVerder ? "pointer" : "not-allowed" }}>
                      Volgende <ChevronRight size={16} />
                    </button>
                  ) : (
                    <button disabled={!kanVerder} onClick={versturen} className="ml-auto flex items-center gap-1.5 text-sm font-bold rounded-md px-5 py-2.5 text-white"
                      style={{ background: kanVerder ? C.oranjeDiep : "#B4BAC1", cursor: kanVerder ? "pointer" : "not-allowed" }}>
                      <Send size={15} /> Aanvraag versturen
                    </button>
                  )}
                </div>
                {!kanVerder && <div className="text-xs mt-2 text-right" style={{ color: C.grijs }}>Vul de velden met * in om verder te gaan.</div>}
              </>
            )}
          </div>
        </div>

        <aside className="hidden lg:block">
          <div className="sticky top-4"><WerkplanPaneel wp={wp} /></div>
        </aside>
      </main>

      {!klaar && (
        <div className="lg:hidden sticky bottom-0 border-t bg-white" style={{ borderColor: "#DDE1E4" }}>
          {paneelOpen && <div className="px-4 py-4 border-b overflow-y-auto" style={{ borderColor: "#E6E9EB", maxHeight: "20rem" }}><WerkplanPaneel wp={wp} compact /></div>}
          <button onClick={() => setPaneelOpen(!paneelOpen)} className="w-full flex items-center gap-3 px-4 py-3">
            <Users size={16} style={{ color: C.staal }} />
            <span className="text-sm font-bold" style={{ color: C.inkt }}>{wp.crew.length} man</span>
            {wp.blokkades.length > 0 && <span className="text-xs font-bold rounded-full px-2 py-0.5" style={{ background: "#FBEAE8", color: C.rood }}>{wp.blokkades.length} eerst regelen</span>}
            <span className="ml-auto text-sm font-bold" style={{ color: C.inkt, fontFamily: DISPLAY }}>€ {wp.prijsLaag.toLocaleString("nl-NL")}+</span>
          </button>
        </div>
      )}
    </div>
  );
}

function WerkplanPaneel({ wp, compact }) {
  return (
    <div className={compact ? "" : "rounded-lg overflow-hidden border"} style={compact ? {} : { borderColor: C.staalLijn }}>
      {!compact && (
        <div className="px-4 py-3 text-white" style={{ background: C.staalDonker }}>
          <div className="text-xs uppercase tracking-widest opacity-60">Live werkplan</div>
          <div className="text-base font-bold" style={{ fontFamily: DISPLAY }}>Wat wij inzetten</div>
        </div>
      )}
      <div className={compact ? "" : "bg-white p-4"}>
        <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide mb-2" style={{ color: C.grijs }}>
          <Users size={13} /> Bemensing · {wp.crew.length} man
        </div>
        <div className="flex flex-col gap-1.5 mb-4">
          {wp.crew.map((c) => (
            <div key={c.rol} className="flex items-start gap-2">
              <HardHat size={14} className="mt-0.5 shrink-0" style={{ color: c.vast ? C.grijs : C.oranje }} />
              <div>
                <div className="text-sm font-semibold" style={{ color: C.inkt }}>{c.rol}</div>
                <div className="text-xs" style={{ color: c.vast ? C.grijs : C.oranjeDiep }}>{c.reden}</div>
              </div>
            </div>
          ))}
        </div>
        <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide mb-2" style={{ color: C.grijs }}>
          <Truck size={13} /> Materieel & middelen
        </div>
        <div className="flex flex-col gap-1.5 mb-4">
          {wp.middelen.map((m) => (
            <div key={m.naam} className="flex items-start gap-2">
              <CheckCircle2 size={14} className="mt-0.5 shrink-0" style={{ color: C.groen }} />
              <div>
                <div className="text-sm" style={{ color: C.inkt }}>{m.naam}</div>
                <div className="text-xs" style={{ color: C.grijs }}>{m.reden}</div>
              </div>
            </div>
          ))}
        </div>
        {wp.blokkades.length > 0 && (
          <div className="mb-4">
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide mb-2" style={{ color: C.rood }}>
              <XCircle size={13} /> Eerst regelen · {wp.blokkades.length}
            </div>
            {wp.blokkades.map((b) => (
              <div key={b.titel} className="rounded-md px-3 py-2 mb-2 border-l-4" style={{ background: "#FBEAE8", borderLeftColor: C.rood }}>
                <div className="text-sm font-bold" style={{ color: "#8C1D16" }}>{b.titel}</div>
                <div className="text-xs mt-0.5" style={{ color: "#8C1D16" }}>{b.tekst}</div>
              </div>
            ))}
          </div>
        )}
        {wp.aandacht.length > 0 && (
          <div className="mb-4">
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide mb-2" style={{ color: C.amber }}>
              <AlertTriangle size={13} /> Aandachtspunten · {wp.aandacht.length}
            </div>
            {wp.aandacht.map((a) => (
              <div key={a.titel} className="rounded-md px-3 py-2 mb-2 border-l-4" style={{ background: "#FBF7EA", borderLeftColor: C.amber }}>
                <div className="text-sm font-bold" style={{ color: "#6E5309" }}>{a.titel}</div>
                <div className="text-xs mt-0.5" style={{ color: "#6E5309" }}>{a.tekst}</div>
              </div>
            ))}
          </div>
        )}
        <div className="rounded-lg p-3" style={{ background: C.beton }}>
          <div className="text-xs font-semibold uppercase tracking-wide mb-1" style={{ color: C.grijs }}>Indicatie</div>
          <div className="text-xl font-bold" style={{ color: C.inkt, fontFamily: DISPLAY }}>
            € {wp.prijsLaag.toLocaleString("nl-NL")} – {wp.prijsHoog.toLocaleString("nl-NL")}
          </div>
          <div className="text-xs mt-1" style={{ color: C.grijs }}>± {wp.uren} uur · {wp.manuren} manuren · excl. btw. Richtbedrag, geen offerte.</div>
        </div>
      </div>
    </div>
  );
}

function WizStart({ f, zet, vul, klanten = [], eigenKlant = null }) {
  const gekozen = f.klantId ? klanten.find((k) => k.id === f.klantId) || eigenKlant : null;
  const [kiezen, setKiezen] = useState(false);
  const jaKlik = () => { if (eigenKlant) vul(eigenKlant); else { zet("bekendeKlant", "ja"); setKiezen(true); } };
  return (
    <div>
      <h2 className="text-xl font-bold mb-1" style={{ color: C.inkt, fontFamily: DISPLAY }}>Waar gaat het om?</h2>
      <p className="text-sm mb-5" style={{ color: C.grijs }}>Twee minuten invullen. U ziet direct wat wij inzetten en wat vooraf geregeld moet zijn.</p>
      <div className="grid sm:grid-cols-2 gap-3 mb-6">
        <button onClick={() => zet("mode", "spoed")} className="rounded-lg border-2 p-4 text-left"
          style={{ borderColor: f.mode === "spoed" ? C.rood : "#CDD3D9", background: f.mode === "spoed" ? "#FBEAE8" : "#fff" }}>
          <AlertTriangle size={20} style={{ color: C.rood }} />
          <div className="text-base font-bold mt-2" style={{ color: C.inkt, fontFamily: DISPLAY }}>Spoed — productie staat stil</div>
          <div className="text-xs mt-1" style={{ color: C.grijs }}>Bij spoed ook rechtstreeks telefonisch contact opnemen.</div>
        </button>
        <button onClick={() => zet("mode", "gepland")} className="rounded-lg border-2 p-4 text-left"
          style={{ borderColor: f.mode === "gepland" ? C.blauw : "#CDD3D9", background: f.mode === "gepland" ? "#EAF1F6" : "#fff" }}>
          <CalendarDays size={20} style={{ color: C.blauw }} />
          <div className="text-base font-bold mt-2" style={{ color: C.inkt, fontFamily: DISPLAY }}>Geplande opdracht of stop</div>
          <div className="text-xs mt-1" style={{ color: C.grijs }}>Reactietermijn na afstemming met planning.</div>
        </button>
      </div>

      {f.mode === "spoed" && (
        <Hint kleur="rood">
          <div className="flex items-start gap-2"><Phone size={16} className="mt-0.5 shrink-0" />
            <div>Bij acute situaties altijd éérst bellen: <b>0596 634 951</b>. Vul dit formulier daarna in — dan rijdt de wagen met complete papieren.</div>
          </div>
        </Hint>
      )}

      {f.mode && (
        <>
          <Label verplicht>Bent u bekend bij ons?</Label>
          <div className="grid sm:grid-cols-2 gap-2 mb-4">
            <button onClick={jaKlik} className="rounded-lg border-2 p-3 text-left"
              style={{ borderColor: f.bekendeKlant === "ja" ? C.groen : "#CDD3D9", background: f.bekendeKlant === "ja" ? "#E8F5EE" : "#fff" }}>
              <div className="flex items-center gap-2 text-sm font-bold" style={{ color: C.inkt }}><ShieldCheck size={16} style={{ color: C.groen }} /> Ja, wij hebben een fabriekspaspoort</div>
              <div className="text-xs mt-1" style={{ color: C.grijs }}>Aanmeldprocedure, PBM's, aarding en loslocaties worden voorgevuld.</div>
            </button>
            <button onClick={() => { zet("bekendeKlant", "nee"); zet("klantId", ""); setKiezen(false); }} className="rounded-lg border-2 p-3 text-left"
              style={{ borderColor: f.bekendeKlant === "nee" ? C.staalDonker : "#CDD3D9", background: "#fff" }}>
              <div className="flex items-center gap-2 text-sm font-bold" style={{ color: C.inkt }}><Building2 size={16} style={{ color: C.grijs }} /> Nee, nieuwe locatie</div>
              <div className="text-xs mt-1" style={{ color: C.grijs }}>Wij leggen uw gegevens vast als paspoort voor de volgende keer.</div>
            </button>
          </div>
          {f.bekendeKlant === "ja" && !eigenKlant && (kiezen || !gekozen) && (
            <div className="mb-4">
              <Label verplicht>Kies het bedrijf uit het klantenbestand</Label>
              <select value={f.klantId || ""} onChange={(e) => { const k = klanten.find((x) => x.id === e.target.value); if (k) { vul(k); setKiezen(false); } }}
                className="w-full rounded-md border px-3 py-2.5 text-sm bg-white" style={{ borderColor: "#CDD3D9", color: C.inkt }}>
                <option value="">— Selecteer bedrijf —</option>
                {klanten.map((k) => <option key={k.id} value={k.id}>{k.naam}{k.plaats ? ` · ${k.plaats}` : ""} ({paspoortScore(k).pct}% paspoort)</option>)}
              </select>
            </div>
          )}
          {f.bekendeKlant === "ja" && gekozen && (
            <Hint kleur="groen">Fabriekspaspoort van <b>{gekozen.naam}</b> geladen — {Object.keys(paspoortVoorvul(gekozen)).length - 2} velden ingevuld ({paspoortScore(gekozen).pct}% compleet). Controleer alleen wat afwijkt.
              {!eigenKlant && <button onClick={() => setKiezen(true)} className="ml-2 underline font-semibold">Ander bedrijf</button>}</Hint>
          )}

          {f.bekendeKlant && (
            <>
              <Label verplicht>Fabriek / locatie</Label>
              <Tekstveld waarde={f.fabriek} zet={(v) => zet("fabriek", v)} plaats="Bedrijfsnaam en terrein" />
              <div className="grid sm:grid-cols-2 gap-x-4">
                <div><Label verplicht>Contactpersoon</Label><Tekstveld waarde={f.contact} zet={(v) => zet("contact", v)} plaats="Naam" /></div>
                <div><Label>P.O.-nummer</Label><Tekstveld waarde={f.po} zet={(v) => zet("po", v)} plaats="Indien bekend" /></div>
              </div>
              <Label>Waar moeten onze mensen zich melden?</Label>
              <Tekstveld waarde={f.afdeling} zet={(v) => zet("afdeling", v)} plaats="Poort, gebouw, afdeling" />
              <div className="grid sm:grid-cols-2 gap-x-4">
                <div><Label>Werktijden</Label><Tekstveld waarde={f.werktijden} zet={(v) => zet("werktijden", v)} plaats="07:00–16:00" /></div>
                <div><Label>{f.mode === "spoed" ? "Gewenst ter plaatse" : "Gewenste datum"}</Label><Tekstveld waarde={f.datum} zet={(v) => zet("datum", v)} plaats={f.mode === "spoed" ? "Z.s.m." : "Datum of week"} /></div>
              </div>
            </>
          )}
        </>
      )}
    </div>
  );
}

function WizWerk({ f, zet }) {
  const prod = productenVoor(f).find((p) => p.naam === f.product);
  const [uploadBezig,setUploadBezig] = useState(false);
  const [uploadFout,setUploadFout] = useState('');
  const bijlageToevoegen = async (bestand, soort) => {
    if (!bestand) return;
    setUploadFout('');setUploadBezig(true);
    try {
      const resultaat = await uploadBijlage(bestand);
      if (soort === 'msds') { zet('msdsBestand', resultaat);zet('msdsUpload', true); }
      else { zet('fotosBijlagen',[...(f.fotosBijlagen||[]),resultaat]);zet('fotos', (f.fotosBijlagen||[]).length + 1); }
    } catch(e) {setUploadFout(e.message||'Upload mislukt');}
    finally {setUploadBezig(false);}
  };
  return (
    <div>
      <h2 className="text-xl font-bold mb-1" style={{ color: C.inkt, fontFamily: DISPLAY }}>Wat moeten wij doen?</h2>
      <p className="text-sm mb-5" style={{ color: C.grijs }}>De dienst bepaalt een eerste voorstel; veiligheid, capaciteit en bevoegdheden zijn altijd door planning te bevestigen.</p>

      <Label verplicht>Werkzaamheden</Label>
      <div className="grid grid-cols-2 gap-2 mb-4">
        {WERKSOORTEN.map((o) => {
          const aan = f.werksoort === o.id;
          return (
            <button key={o.id} onClick={() => zet("werksoort", o.id)} className="rounded-lg border-2 px-3 py-3 text-left"
              style={{ borderColor: aan ? C.oranje : "#CDD3D9", background: aan ? "#FFF4EC" : "#fff" }}>
              <o.icoon size={18} style={{ color: aan ? C.oranjeDiep : C.grijs }} />
              <div className="text-sm font-semibold mt-1.5" style={{ color: C.inkt }}>{o.naam}</div>
              <div className="text-xs" style={{ color: C.grijs }}>± {o.uren} uur</div>
            </button>
          );
        })}
      </div>

      <Label verplicht>Om welke installatie gaat het?</Label>
      <select value={f.asset} onChange={(e) => zet("asset", e.target.value)} className="w-full rounded-md border px-3 py-2 text-sm mb-4 bg-white" style={{ borderColor: "#CDD3D9", color: C.inkt }}>
        <option value="">— Kies een installatie —</option>
        {assetsVoor(f).map((a) => <option key={a.id} value={a.id}>{a.id} — {a.naam}</option>)}
        <option value="OVERIG">Anders / terrein</option>
      </select>

      <Label verplicht>Welk product?</Label>
      <select value={f.product} onChange={(e) => zet("product", e.target.value)} className="w-full rounded-md border px-3 py-2 text-sm mb-3 bg-white" style={{ borderColor: "#CDD3D9", color: C.inkt }}>
        <option value="">— Kies een product —</option>
        {productenVoor(f).map((p) => <option key={p.naam} value={p.naam}>{p.naam}</option>)}
      </select>

      {prod?.asnStatus === "geregeld" && <Hint kleur="groen"><b>{prod.asn}</b> staat in uw paspoort — afvalstroomnummer vooraf geregeld, MSDS aanwezig.</Hint>}
      {prod?.asnStatus === "loopt" && <Hint>Analyse loopt, afvalstroomnummer verwacht 5 augustus. Zolang een volle wagen moet wachten kunnen wij hem niet elders inzetten.</Hint>}
      {prod?.asnStatus === "geen" && <Hint kleur="rood">Onbekend product: upload het veiligheidsinformatieblad. Zonder analyse duurt een afvalstroomnummer dagen tot weken.</Hint>}

      <Label>Veiligheidsinformatieblad (MSDS)</Label>
      <label className="w-full flex items-center justify-center gap-2 rounded-md border-2 border-dashed px-3 py-3 text-sm font-semibold mb-2 cursor-pointer"
        style={{ borderColor:f.msdsBestand?C.groen:'#CDD3D9',color:f.msdsBestand?C.groen:C.grijs,background:f.msdsBestand?'#e8f5ee':'#fff' }}>
        <FileText size={16}/> {uploadBezig?'Bestand uploaden…':f.msdsBestand?`Geüpload: ${f.msdsBestand.naam}`:'Kies PDF, JPEG of PNG (max. 10 MB)'}
        <input type="file" accept=".pdf,.jpg,.jpeg,.png,.webp" disabled={uploadBezig} className="sr-only" onChange={e=>{bijlageToevoegen(e.target.files?.[0],'msds');e.target.value='';}}/>
      </label>
      <Label>Foto's van de situatie</Label>
      <label className="w-full flex items-center justify-center gap-2 rounded-md border-2 border-dashed px-3 py-3 text-sm font-semibold mb-2 cursor-pointer"
        style={{ borderColor:f.fotos?C.groen:'#CDD3D9',color:f.fotos?C.groen:C.grijs,background:f.fotos?'#e8f5ee':'#fff' }}>
        <Camera size={16}/> {uploadBezig?'Foto uploaden…':f.fotos>0?`${f.fotos} foto(s) opgeslagen — voeg toe`:'Foto maken of uploaden (max. 10 MB)'}
        <input type="file" accept="image/jpeg,image/png,image/webp" capture="environment" disabled={uploadBezig} className="sr-only" onChange={e=>{bijlageToevoegen(e.target.files?.[0],'foto');e.target.value='';}}/>
      </label>
      {uploadFout&&<div role="alert" className="text-xs mb-3" style={{color:C.rood}}>{uploadFout}</div>}
      {f.fotosBijlagen?.length>0&&<div className="flex flex-wrap gap-1.5 mb-3">{f.fotosBijlagen.map(b=><span key={b.id} className="text-xs rounded px-2 py-1 bg-emerald-50" style={{color:C.groen}}>{b.naam}</span>)}</div>}
      <p className="text-xs mb-4" style={{ color: C.grijs }}>Bijlagen worden bij de aanvraag bewaard en zijn zichtbaar voor planning. Geen simulatieknoppen.</p>

      <Label>Gevaren van uw product en installatie</Label>
      <textarea value={f.omschrijving} onChange={(e) => zet("omschrijving", e.target.value)} rows={3}
        placeholder="Restdruk, temperatuur, resten product, bijzonderheden…"
        className="w-full rounded-md border px-3 py-2 text-sm mb-4 bg-white" style={{ borderColor: "#CDD3D9", color: C.inkt }} />
    </div>
  );
}

function WizVeiligheid({ f, zet }) {
  return (
    <div>
      <h2 className="text-xl font-bold mb-1" style={{ color: C.inkt, fontFamily: DISPLAY }}>Veiligheid op locatie</h2>
      <p className="text-sm mb-5" style={{ color: C.grijs }}>Deze antwoorden bepalen rechtstreeks hoeveel man wij meesturen.</p>

      <Label verplicht>Kunnen de machinist en de spuiter/slangman elkaar zien?</Label>
      <JaNee waarde={f.zichtlijn} zet={(v) => zet("zichtlijn", v)} jaLabel="Ja, zichtlijn" neeLabel="Nee, geen zicht" />
      {f.zichtlijn === "nee" && <Hint>Zonder zichtlijn is een extra <b>noodstopman</b> verplicht. Wij nemen ook walkietalkies mee.</Hint>}

      <Label verplicht>Moet er een besloten ruimte betreden worden?</Label>
      <JaNee waarde={f.besloten} zet={(v) => zet("besloten", v)} />

      {f.besloten === "ja" && (
        <div className="rounded-lg border-l-4 pl-4 py-1 mb-4" style={{ borderLeftColor: C.oranje }}>
          <Hint>Bij betreden gaat standaard een <b>mangatwacht</b> mee, plus brancard, driepoot met lier en harnas.</Hint>
          <Label>Welke extra gevaren zijn aanwezig?</Label>
          <Vinkjes opties={["O2-tekort", "H2S", "CO", "Explosiegevaar (LEL)", "Restproduct", "Hitte"]} waarden={f.gevaren} zet={(v) => zet("gevaren", v)} />
          <Label verplicht>Doet u zelf de vrijgavemeting?</Label>
          <JaNee waarde={f.vrijgave} zet={(v) => zet("vrijgave", v)} jaLabel="Ja, wij meten vrij" neeLabel="Nee / onbekend" />
          <p className="text-xs mb-4" style={{ color: C.grijs, marginTop: "-0.5rem" }}>U kent de gevaren van uw plant en product — de vrijgave ligt bij u.</p>
          <Label>Is er een reddingsteam aanwezig?</Label>
          <JaNee waarde={f.reddingsteam} zet={(v) => zet("reddingsteam", v)} />
          <Label>Moeten wij een 4-gasmeter meenemen? (LEL / O2 / H2S / CO)</Label>
          <JaNee waarde={f.gasmeter} zet={(v) => zet("gasmeter", v)} />
          <Label>Moeten wij O2-meters op de man meenemen?</Label>
          <JaNee waarde={f.o2man} zet={(v) => zet("o2man", v)} />
        </div>
      )}

      <Label verplicht>Is het een ATEX-zone?</Label>
      <JaNee waarde={f.atex} zet={(v) => zet("atex", v)} />
      <Label verplicht>Is er een aardingspunt aanwezig?</Label>
      <JaNee waarde={f.aarding} zet={(v) => zet("aarding", v)} />
      {f.atex === "ja" && f.aarding === "nee" && <Hint kleur="rood">In een ATEX-zone kunnen wij niet werken zonder aardingspunt.</Hint>}

      <Label verplicht>Op welke afstand kunnen de auto's staan? (meter)</Label>
      <Tekstveld waarde={f.afstand} zet={(v) => zet("afstand", v)} plaats="Bijv. 25" type="number" />

      <Label>Welke PBM's zijn bij u verplicht?</Label>
      <Vinkjes opties={PBM_OPTIES} waarden={f.pbm} zet={(v) => zet("pbm", v)} />

      <Label>Walkietalkies nodig?</Label>
      <div className="mb-4">
        <button onClick={() => zet("walkie", !f.walkie)} className="flex items-center gap-2 rounded-md border px-3 py-2 text-sm font-semibold"
          style={{ borderColor: f.walkie ? C.staalDonker : "#CDD3D9", background: f.walkie ? C.staalDonker : "#fff", color: f.walkie ? "#fff" : C.grijs }}>
          <Radio size={15} /> {f.walkie ? "Ja, meenemen" : "Niet nodig"}
        </button>
      </div>

      <Label>Kunnen wij vooraf uw veiligheidsfilm zien?</Label>
      <JaNee waarde={f.veiligheidsfilm} zet={(v) => zet("veiligheidsfilm", v)} jaLabel="Ja, link volgt" neeLabel="Niet aanwezig" />
    </div>
  );
}

function WizLossen({ f, zet }) {
  return (
    <div>
      <h2 className="text-xl font-bold mb-1" style={{ color: C.inkt, fontFamily: DISPLAY }}>Lossen, water en afvoer</h2>
      <p className="text-sm mb-5" style={{ color: C.grijs }}>Hier zit de meeste vertraging in de praktijk.</p>

      <Label verplicht>Waar kunnen wij het bedrijfswater laten lopen?</Label>
      <Tekstveld waarde={f.bedrijfswater} zet={(v) => zet("bedrijfswater", v)} plaats="Put, riool of opvang — liefst met foto" />
      <Hint>In het spoelwater zit vrijwel altijd een lichte vorm van gezogen product. Geef aan of dat hier acceptabel is.</Hint>

      <Label verplicht>Mag het product intern gelost worden?</Label>
      <JaNee waarde={f.lossenIntern} zet={(v) => zet("lossenIntern", v)} jaLabel="Ja, op terrein" neeLabel="Nee" />

      <Label verplicht>Moet het product extern afgevoerd worden?</Label>
      <JaNee waarde={f.lossenExtern} zet={(v) => zet("lossenExtern", v)} />

      {f.lossenExtern === "ja" && (
        <>
          <Label verplicht>Is het afvalstroomnummer al geregeld?</Label>
          <JaNee waarde={f.asnGeregeld} zet={(v) => zet("asnGeregeld", v)} jaLabel="Ja, nummer aanwezig" neeLabel="Nee, nog niet" />
          {f.asnGeregeld === "nee" && (
            <Hint kleur="rood">Afvalstroomnummers vragen een analyse en dat duurt dagen tot weken. Zolang de wagen vol staat lopen de uren door. Wij plannen pas in als dit rond is.</Hint>
          )}
          {f.asnGeregeld === "ja" && <Hint kleur="groen">Prima — dan kan de wagen direct na het werk lossen en weer inzetbaar zijn.</Hint>}
        </>
      )}

      <Label verplicht>Wie mag het werk goedkeuren?</Label>
      <div className="grid sm:grid-cols-2 gap-x-4">
        <Tekstveld waarde={f.goedkeurder} zet={(v) => zet("goedkeurder", v)} plaats="Naam" />
        <Tekstveld waarde={f.goedkeurderTel} zet={(v) => zet("goedkeurderTel", v)} plaats="Telefoonnummer" />
      </div>
    </div>
  );
}

function WizKlaar({ f, wp, nr, terug }) {
  return (
    <div className="text-center py-6">
      <div className="w-16 h-16 rounded-full mx-auto flex items-center justify-center mb-4" style={{ background: "#E8F5EE" }}>
        <CheckCircle2 size={32} style={{ color: C.groen }} />
      </div>
      <h2 className="text-xl font-bold mb-1" style={{ color: C.inkt, fontFamily: DISPLAY }}>Aanvraag ontvangen</h2>
      <div className="text-sm font-bold tracking-widest mb-4" style={{ fontFamily: MONO, color: C.staal }}>{nr}</div>

      <div className="rounded-lg border p-4 text-left mx-auto mb-4" style={{ borderColor: "#CDD3D9", background: "#fff", maxWidth: "28rem" }}>
        <div className="text-xs font-semibold uppercase tracking-wide mb-2" style={{ color: C.grijs }}>Wat er nu gebeurt</div>
        <ol className="flex flex-col gap-2.5">
          {[
            f.mode === "spoed" ? "Bel bij spoed rechtstreeks: 0596 634 951." : "Planning beoordeelt uw aanvraag en neemt contact op voor bevestiging.",
            `Wij zetten ${wp.crew.length} man en het genoemde materieel klaar.`,
            wp.blokkades.length > 0 ? `${wp.blokkades.length} punt(en) moeten eerst geregeld zijn.` : "Alle randvoorwaarden zijn rond — planning kan direct inplannen.",
            "Na inplannen verschijnt de opdracht in uw klantportaal.",
          ].map((t, i) => (
            <li key={i} className="flex gap-2.5 items-start text-sm" style={{ color: C.inkt }}>
              <span className="w-5 h-5 rounded-full shrink-0 flex items-center justify-center text-xs font-bold text-white" style={{ background: C.staalDonker }}>{i + 1}</span>{t}
            </li>
          ))}
        </ol>
      </div>

      <Hint kleur="groen">Schakel in de zwarte demobalk bovenaan naar <b>Planning</b> om te zien hoe deze aanvraag binnenkomt en ingepland wordt.</Hint>
      <button onClick={terug} className="text-sm font-semibold rounded-md px-4 py-2 border" style={{ color: C.staal, borderColor: "#CDD3D9" }}>Terug naar website</button>
    </div>
  );
}

/* ================= 3. PLANBORD ================= */

function bezetPerDag(bezetting, dag) {
  return Object.entries(bezetting).filter(([k]) => k.endsWith(`-${dag}`)).reduce((s, [, v]) => s + v.man, 0);
}

function ingezetOpDag(bezetting, dag) {
  const ids = new Set();
  Object.entries(bezetting).forEach(([k, v]) => {
    if (k.endsWith(`-${dag}`)) (v.mensen || []).forEach((m) => ids.add(m));
  });
  return ids;
}

// Werkelijk vrije manbezetting: capaciteit minus ingeplande bonnen minus vaste reserveringen.
function vrijOpDag(bezetting, reserveringen, iso) {
  return manCapaciteit(iso) - bezetPerDag(bezetting, iso) - gereserveerdOpDag(reserveringen, iso, true);
}

function beoordeelInzet(p, rolCode, dag, bezetting, extraEis) {
  if (!p.actief) return { kan: false, reden: "Uit dienst" };
  const weg = afwezigOp(p, dag);
  if (weg) return { kan: false, reden: weg };
  if (ingezetOpDag(bezetting, dag).has(p.id)) return { kan: false, reden: "Al ingepland deze dag" };
  if (!p.bevoegd.includes(rolCode)) return { kan: false, reden: `Niet bevoegd als ${ROLNAAM[rolCode] || rolCode}` };
  const { verlopen, bijna } = certOp(p, dag);
  if (verlopen.length) return { kan: false, reden: `${verlopen[0].naam} verlopen op deze datum` };
  if (extraEis && !p.bevoegd.includes(extraEis)) return { kan: true, waarschuwing: `Geen ${ROLNAAM[extraEis] || extraEis}` };
  if (bijna.length) return { kan: true, waarschuwing: `${bijna[0].naam} verloopt over ${dagenTot(dag, bijna[0].verlooptOp)} dagen` };
  return { kan: true };
}

function PlanChip({ kleur, children }) {
  const m = {
    groen: ["#E8F5EE", C.groenDiep], amber: ["#FBF7EA", "#6E5309"],
    rood: ["#FBEAE8", C.rood], blauw: ["#EAF1F6", C.blauw], grijs: ["#EEF0F2", C.grijs],
  }[kleur] || ["#EEF0F2", C.grijs];
  return <span className="text-xs font-bold rounded-full px-2.5 py-0.5 whitespace-nowrap" style={{ background: m[0], color: m[1] }}>{children}</span>;
}

// Weeknavigatie: vooruit en achteruit door de kalender, zonder grens.
function WeekBalk({ weekStart, zet, extra }) {
  const eind = plusDagen(weekStart, 4);
  const isDezeWeek = weekStart === maandagVan(VANDAAG_ISO);
  return (
    <div className="flex flex-wrap items-center gap-2 mb-4">
      <button onClick={() => zet(plusDagen(weekStart, -7))} className="flex items-center gap-1 text-sm font-semibold rounded-md px-3 py-2 border bg-white" style={{ color: C.staal, borderColor: "#CDD3D9" }}>
        <ChevronLeft size={15} /> Vorige
      </button>
      <button onClick={() => zet(plusDagen(weekStart, 7))} className="flex items-center gap-1 text-sm font-semibold rounded-md px-3 py-2 border bg-white" style={{ color: C.staal, borderColor: "#CDD3D9" }}>
        Volgende <ChevronRight size={15} />
      </button>
      <div className="px-1">
        <div className="text-sm font-bold" style={{ color: C.inkt, fontFamily: DISPLAY }}>Week {weeknummer(weekStart)}</div>
        <div className="text-xs" style={{ color: C.grijs }}>{labelDatum(weekStart)} — {labelDatum(eind)}</div>
      </div>
      {!isDezeWeek && (
        <button onClick={() => zet(maandagVan(VANDAAG_ISO))} className="text-xs font-semibold rounded-md px-2.5 py-1.5 border bg-white" style={{ color: C.oranjeDiep, borderColor: "#FFD9BD" }}>
          Naar deze week
        </button>
      )}
      {[4, 8, 12].map((n) => (
        <button key={n} onClick={() => zet(plusDagen(maandagVan(VANDAAG_ISO), n * 7))} className="text-xs font-semibold rounded-md px-2.5 py-1.5 border bg-white" style={{ color: C.grijs, borderColor: "#DDE1E4" }}>
          +{n} wk
        </button>
      ))}
      {extra}
    </div>
  );
}

function Planbord({ dienIn, aanvragen, bonnen, opdrachten, bezetting, reserveringen, medewerkers, materieel, planIn, factureer, factureerOpdracht, behandelAanvraag, geefVrij, zetReservering, verwijderReservering, zetMedewerker, zetMaterieel, zetOpdracht }) {
  const [tab, setTab] = useState("dagstart");
  const [weekStart, setWeekStart] = useState(maandagVan(VANDAAG_ISO));
  const nieuw = aanvragen.filter((a) => a.status === "nieuw").length;
  const tabs = [
    ["dagstart", "Dagstart", Activity],
    ["aanvragen", "Aanvragen", Inbox],
    ["opdrachten", "Opdrachten", Briefcase],
    ["weekbord", "Weekbord", CalendarDays],
    ["vooruitblik", "Vooruitblik", TrendingUp],
    ["mensen", "Mensen", Users],
    ["materieel", "Materieel", Truck],
    ["facturatie", "Facturatie", Receipt],
  ];
  return (
    <div style={{ background: C.beton, minHeight: "100vh" }}>
      <header className="cw-module-kop">
        <div className="cw-module-kop-inner">
          <div className="cw-kicker">Planbord · intern</div>
          <h1>Capaciteit & planning</h1>
          <p>Vandaag {labelDatum(VANDAAG_ISO)} · week {weeknummer(VANDAAG_ISO)}</p>
          <nav className="cw-module-tabs" aria-label="Planbord">
            {tabs.map(([id, label, I]) => (
              <button key={id} onClick={() => setTab(id)} className={tab === id ? "on" : ""} aria-current={tab === id ? "page" : undefined}>
                <I size={15} /> {label}
                {id === "aanvragen" && nieuw > 0 && <b>{nieuw}</b>}
              </button>
            ))}
          </nav>
        </div>
      </header>
      <main className="max-w-6xl mx-auto px-4 py-5">
        {tab === "dagstart" && <PlanDagstart bonnen={bonnen} bezetting={bezetting} aanvragen={aanvragen} reserveringen={reserveringen} medewerkers={medewerkers} />}
        {tab === "aanvragen" && <PlanAanvragen dienIn={dienIn} aanvragen={aanvragen} bezetting={bezetting} reserveringen={reserveringen} medewerkers={medewerkers} materieel={materieel} planIn={planIn} behandelAanvraag={behandelAanvraag} weekStart={weekStart} zetWeek={setWeekStart} />}
        {tab === "opdrachten" && <PlanOpdrachten opdrachten={opdrachten} bonnen={bonnen} zetOpdracht={zetOpdracht} factureerOpdracht={factureerOpdracht} />}
        {tab === "weekbord" && <PlanWeekbord bezetting={bezetting} reserveringen={reserveringen} materieel={materieel} geefVrij={geefVrij} weekStart={weekStart} zetWeek={setWeekStart} />}
        {tab === "vooruitblik" && <PlanVooruitblik bezetting={bezetting} reserveringen={reserveringen} materieel={materieel} zetReservering={zetReservering} verwijderReservering={verwijderReservering} gaNaarWeek={(w) => { setWeekStart(w); setTab("weekbord"); }} />}
        {tab === "mensen" && <PlanMensen medewerkers={medewerkers} bezetting={bezetting} weekStart={weekStart} zetWeek={setWeekStart} zetMedewerker={zetMedewerker} />}
        {tab === "materieel" && <PlanMaterieel materieel={materieel} bezetting={bezetting} weekStart={weekStart} zetWeek={setWeekStart} zetMaterieel={zetMaterieel} />}
        {tab === "facturatie" && <PlanFacturatie bonnen={bonnen} factureer={factureer} />}
      </main>
    </div>
  );
}

/* ---------- Dagstart ---------- */

function PlanDagstart({ bonnen, bezetting, aanvragen, reserveringen, medewerkers }) {
  const vandaag = VANDAAG_ISO;
  const vandaagBonnen = bonnen.filter((b) => b.dag === labelKort(vandaag) || b.status === "uitvoering");
  const bezetVandaag = bezetPerDag(bezetting, vandaag);
  const manTotaal = manCapaciteit(vandaag);
  const komend = reserveringen
    .filter((r) => r.van >= vandaag)
    .sort((a, b) => a.van.localeCompare(b.van))
    .slice(0, 3);

  const signalen = [];
  medewerkers.filter((p) => p.actief).forEach((p) => {
    const { verlopen, bijna } = certOp(p, vandaag);
    verlopen.forEach((c) => signalen.push({ k: "rood", t: `${p.naam}: ${c.naam} is verlopen`, s: `Vervaldatum ${labelDatum(c.verlooptOp)} — niet inzetbaar tot verlenging rond is` }));
    bijna.forEach((c) => signalen.push({ k: "amber", t: `${p.naam}: ${c.naam} verloopt over ${dagenTot(vandaag, c.verlooptOp)} dagen`, s: `Verlengen vóór ${labelDatum(c.verlooptOp)}` }));
  });
  medewerkers.filter((p) => p.actief && afwezigOp(p, vandaag)).forEach((p) =>
    signalen.push({ k: "blauw", t: `${p.naam} is vandaag afwezig`, s: afwezigOp(p, vandaag) }));
  aanvragen.filter((a) => a.status === "nieuw" && a.blokkades.length > 0).forEach((a) =>
    signalen.push({ k: "rood", t: `${a.nr} kan niet ingepland worden`, s: a.blokkades[0] }));
  bonnen.filter((b) => b.status === "getekend").forEach((b) =>
    signalen.push({ k: "groen", t: `${b.nr} is getekend`, s: "Klaar om te factureren" }));
  reserveringen.filter((r) => r.status === "optie" && dagenTussen(vandaag, r.van) <= 60).forEach((r) =>
    signalen.push({ k: "amber", t: `${r.titel} staat nog als optie`, s: `${labelDatum(r.van)} — bevestiging opvragen bij ${r.klant}` }));

  return (
    <div>
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-5">
        <Kpi icoon={CalendarDays} label="Vandaag" waarde={labelKort(vandaag)} sub={`week ${weeknummer(vandaag)} · ${vandaagBonnen.length} opdrachten`} />
        <Kpi icoon={Users} label="Bezetting vandaag" waarde={`${bezetVandaag}/${manTotaal}`} sub={`${manTotaal - bezetVandaag} man vrij`} accent={bezetVandaag >= manTotaal ? C.rood : C.groen} />
        <Kpi icoon={Activity} label="Nu in uitvoering" waarde={bonnen.filter((b) => b.status === "uitvoering").length} sub="Ploeg is bezig" accent={C.oranje} />
        <Kpi icoon={AlertTriangle} label="Aandachtspunten" waarde={signalen.filter((s) => s.k === "rood").length} sub="Vragen om actie" accent={C.rood} />
      </div>

      <SectieTitel>Opdrachten vandaag</SectieTitel>
      {vandaagBonnen.length === 0 && (
        <div className="rounded-lg border-2 border-dashed p-6 text-center text-sm" style={{ borderColor: "#DDE1E4", color: C.grijs }}>
          Nog niets ingepland voor vandaag.
        </div>
      )}
      <div className="flex flex-col gap-2">
        {vandaagBonnen.map((b) => (
          <div key={b.nr} className="bg-white rounded-lg border p-4" style={{ borderColor: b.status === "uitvoering" ? C.oranje : "#DDE1E4" }}>
            <div className="flex flex-wrap items-center gap-2 mb-2">
              {b.status === "uitvoering" && (
                <span className="relative flex h-2.5 w-2.5">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full opacity-60" style={{ background: C.oranje }} />
                  <span className="relative inline-flex rounded-full h-2.5 w-2.5" style={{ background: C.oranje }} />
                </span>
              )}
              <TagPlaat code={b.asset} size="sm" />
              <span className="text-xs font-bold tracking-wider" style={{ fontFamily: MONO, color: C.grijs }}>{b.nr}</span>
              <span className="text-sm font-semibold flex-1" style={{ color: C.inkt, minWidth: "11rem" }}>{b.titel}</span>
              <Chip status={b.status} />
            </div>
            <div className="flex flex-wrap gap-x-5 gap-y-1 text-xs" style={{ color: C.grijs }}>
              <span className="flex items-center gap-1"><Building2 size={12} /> {b.klant}</span>
              <span className="flex items-center gap-1"><Truck size={12} /> {b.wagen}</span>
              <span className="flex items-center gap-1"><Users size={12} /> {b.crew.join(" · ")}</span>
            </div>
            {b.status === "gepland" && <div className="mt-2 text-xs font-semibold" style={{ color: C.blauw }}>Wacht op QR-scan door de ploeg — nog niet gestart.</div>}
          </div>
        ))}
      </div>

      <SectieTitel>Komende stops</SectieTitel>
      <div className="grid sm:grid-cols-3 gap-3">
        {komend.map((r) => (
          <div key={r.id} className="bg-white rounded-lg border p-4" style={{ borderColor: "#DDE1E4" }}>
            <div className="flex items-center gap-2 mb-1">
              <PlanChip kleur={r.status === "vast" ? "groen" : "amber"}>{r.status === "vast" ? "Vastgelegd" : "Optie"}</PlanChip>
              <span className="text-xs font-bold" style={{ color: C.grijs, fontFamily: MONO }}>{dagenTussen(VANDAAG_ISO, r.van)} dgn</span>
            </div>
            <div className="text-sm font-bold" style={{ color: C.inkt }}>{r.titel}</div>
            <div className="text-xs" style={{ color: C.grijs }}>{r.klant}</div>
            <div className="text-xs mt-1" style={{ color: C.grijs }}>{labelDatum(r.van)} — {labelDatum(r.tot)} · {r.man} man</div>
          </div>
        ))}
      </div>

      <SectieTitel>Signalen</SectieTitel>
      <div className="flex flex-col gap-2">
        {signalen.length === 0 && <div className="text-sm" style={{ color: C.grijs }}>Geen bijzonderheden.</div>}
        {signalen.map((s, i) => (
          <div key={i} className="bg-white rounded-lg border px-4 py-3 flex items-start gap-2.5 border-l-4"
            style={{ borderColor: "#DDE1E4", borderLeftColor: s.k === "rood" ? C.rood : s.k === "amber" ? C.amber : s.k === "groen" ? C.groen : C.blauw }}>
            {s.k === "groen" ? <CheckCircle2 size={15} className="mt-0.5 shrink-0" style={{ color: C.groen }} />
              : s.k === "blauw" ? <Users size={15} className="mt-0.5 shrink-0" style={{ color: C.blauw }} />
                : <AlertTriangle size={15} className="mt-0.5 shrink-0" style={{ color: s.k === "rood" ? C.rood : C.amber }} />}
            <div>
              <div className="text-sm font-semibold" style={{ color: C.inkt }}>{s.t}</div>
              <div className="text-xs" style={{ color: C.grijs }}>{s.s}</div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

/* ---------- Aanvragen ---------- */

function MailNaarAanvraag({ dienIn, klaar }) {
  const [open, setOpen] = useState(false);
  const [tekst, setTekst] = useState("");
  const [bezig, setBezig] = useState(false);
  const [fout, setFout] = useState(null);
  const maak = async () => {
    setBezig(true); setFout(null);
    try {
      const r = await aiIntake(tekst);
      const f = formUitAi({ ...LEEG_FORM }, r.velden);
      if (!f.mode) f.mode = "gepland";
      if (!f.fabriek) f.fabriek = "Onbekende klant";
      if (!f.contact) f.contact = f.goedkeurder || "Onbekend";
      const nr = dienIn(f, berekenWerkplan(f), { bron: r.bron, ontbreekt: r.velden.ontbreekt, origineel: tekst.slice(0, 4000) });
      setTekst(""); setOpen(false); klaar(nr);
    } catch (e) { setFout("Niet gelukt: " + e.message); } finally { setBezig(false); }
  };
  if (!open) {
    return (
      <button onClick={() => setOpen(true)} className="w-full flex items-center gap-2 rounded-md border-2 border-dashed px-3 py-2.5 mb-3 text-sm font-semibold"
        style={{ borderColor: C.oranje, color: C.oranjeDiep, background: "#FFF9F4" }}>
        <Zap size={15} /> Mail of telefoonnotitie → aanvraag (AI)
      </button>
    );
  }
  return (
    <div className="rounded-md border p-3 mb-3 bg-white" style={{ borderColor: "#F3C6A8" }}>
      <div className="flex items-center gap-2 mb-2"><Zap size={14} style={{ color: C.oranjeDiep }} /><span className="text-sm font-bold" style={{ color: C.inkt }}>Nieuwe aanvraag uit tekst</span>
        <button onClick={() => setOpen(false)} className="ml-auto" aria-label="Sluiten"><X size={15} style={{ color: C.grijs }} /></button></div>
      <div className="flex flex-wrap gap-1.5 mb-2">
        {VOORBEELD_MAILS.map((v) => <button key={v.l} onClick={() => setTekst(v.t)} className="text-xs rounded-full px-2 py-0.5 border" style={{ borderColor: "#DDE1E4", color: C.grijs }}>{v.l}</button>)}
      </div>
      <textarea value={tekst} onChange={(e) => setTekst(e.target.value)} rows={6} placeholder="Plak de mail of typ de telefoonnotitie…"
        className="w-full rounded-md border px-2.5 py-2 text-sm" style={{ borderColor: "#CDD3D9", color: C.inkt }} />
      <button onClick={maak} disabled={bezig || !tekst.trim()} className="mt-2 w-full text-sm font-bold rounded-md px-3 py-2 text-white" style={{ background: bezig || !tekst.trim() ? "#B4BAC1" : C.oranjeDiep }}>
        {bezig ? "Uitlezen…" : "Uitlezen en als aanvraag klaarzetten"}
      </button>
      {fout && <div className="text-xs mt-2" style={{ color: C.rood }}>{fout}</div>}
    </div>
  );
}

function PlanAanvragen({ dienIn, aanvragen, bezetting, reserveringen, medewerkers, materieel, planIn, behandelAanvraag, weekStart, zetWeek }) {
  const [filter, setFilter] = useState("nieuw");
  const [sel, setSel] = useState(null);
  const [stap, setStap] = useState(null);
  const [keuze, setKeuze] = useState(null);
  const [toewijzing, setToewijzing] = useState({});
  const [aantalDagen, setAantalDagen] = useState(1);

  const lijst = aanvragen.filter((a) => (filter === "alle" ? true : a.status === filter));
  const a = lijst.find((x) => x.nr === sel) || lijst[0];
  const dagen = weekDagen(weekStart);

  const reset = () => { setStap(null); setKeuze(null); setToewijzing({}); setAantalDagen(1); };

  // Reeks werkdagen vanaf een startdag; slaat weekenden en gesloten dagen over.
  const dagenVanaf = (start, n) => {
    const uit = [];
    let d = start;
    let veiligheid = 0;
    while (uit.length < n && veiligheid < 40) {
      if (manCapaciteit(d) > 0) uit.push(d);
      d = plusDagen(d, 1);
      veiligheid += 1;
    }
    return uit;
  };

  // Kan deze wagen n aaneengesloten werkdagen vanaf deze dag? Geeft de reden terug.
  const blokKan = (w, startIso, n) => {
    const reeksDagen = dagenVanaf(startIso, n);
    for (const d of reeksDagen) {
      if (bezetting[`${w.id}-${d}`]) return { kan: false, reden: "bezet" };
      const mat = materieelInzetbaar(w, d);
      if (!mat.kan) return { kan: false, reden: mat.reden };
      if (vrijOpDag(bezetting, reserveringen, d) < manNodig) return { kan: false, reden: "te weinig man" };
    }
    return { kan: true, dagen: reeksDagen };
  };
  const manNodig = a ? a.crew.length : 0;
  const geblokkeerd = a ? a.blokkades.length > 0 : false;

  const extraEis = a && (a.besloten || (a.middelen || []).some((m) => m.includes("gasmeter"))) ? "gasmeten" : null;
  const gasmeetDekking = Object.values(toewijzing).some((p) => p && p.bevoegd.includes("gasmeten"));
  const alleRollenGevuld = a ? a.crew.every((_, i) => toewijzing[i]) : false;

  const filters = [["nieuw", "Nieuw"], ["info_gevraagd", "Info gevraagd"], ["ingepland", "Ingepland"], ["afgewezen", "Afgewezen"], ["alle", "Alle"]];

  return (
    <div className="grid lg:grid-cols-5 gap-4">
      <div className="lg:col-span-2">
        <MailNaarAanvraag dienIn={dienIn} klaar={(nr) => { setFilter("nieuw"); setSel(nr); reset(); }} />
        <div className="flex gap-1 mb-3 overflow-x-auto">
          {filters.map(([id, l]) => (
            <button key={id} onClick={() => { setFilter(id); setSel(null); reset(); }}
              className="text-xs font-semibold rounded-full px-3 py-1.5 whitespace-nowrap"
              style={{ background: filter === id ? C.staalDonker : "#fff", color: filter === id ? "#fff" : C.grijs, border: "1px solid #DDE1E4" }}>
              {l} {id !== "alle" && `(${aanvragen.filter((x) => x.status === id).length})`}
            </button>
          ))}
        </div>
        <div className="flex flex-col gap-2">
          {lijst.map((x) => (
            <button key={x.nr} onClick={() => { setSel(x.nr); reset(); }} className="text-left rounded-lg border-2 bg-white p-3"
              style={{ borderColor: a?.nr === x.nr ? C.staalDonker : x.type === "spoed" ? "#F0C4BF" : "#DDE1E4" }}>
              <div className="flex items-center gap-2 mb-1">
                <TypeChip type={x.type} />
                <span className="text-xs font-bold tracking-wider" style={{ fontFamily: MONO, color: C.grijs }}>{x.nr}</span>
                <span className="ml-auto text-xs" style={{ color: C.grijs }}>{x.binnen}</span>
              </div>
              <div className="text-sm font-semibold" style={{ color: C.inkt }}>{x.titel}</div>
              <div className="text-xs" style={{ color: C.grijs }}>{x.klant} · {x.asset}</div>
              <div className="flex flex-wrap items-center gap-1.5 mt-2">
                <PlanChip kleur="grijs">{x.crew.length} man</PlanChip>
                <PlanChip kleur="grijs">{x.uren} uur</PlanChip>
                {x.status === "ingepland" ? <PlanChip kleur="blauw">Ingepland</PlanChip>
                  : x.status === "afgewezen" ? <PlanChip kleur="rood">Afgewezen</PlanChip>
                    : x.status === "info_gevraagd" ? <PlanChip kleur="amber">Info gevraagd</PlanChip>
                      : x.blokkades.length > 0 ? <PlanChip kleur="rood">{x.blokkades.length} blokkade</PlanChip>
                        : x.dienst === "verhuur" ? <PlanChip kleur="amber">Offerte / beschikbaarheid beoordelen</PlanChip>
                        : <PlanChip kleur="groen">Kan ingepland</PlanChip>}
              </div>
            </button>
          ))}
          {lijst.length === 0 && <div className="rounded-lg border-2 border-dashed p-6 text-center text-sm" style={{ borderColor: "#DDE1E4", color: C.grijs }}>Geen aanvragen in deze categorie.</div>}
        </div>
      </div>

      <div className="lg:col-span-3">
        {a && (
          <div className="bg-white rounded-lg border" style={{ borderColor: "#DDE1E4" }}>
            <div className="px-4 py-3.5 border-b" style={{ borderColor: "#E6E9EB" }}>
              <div className="flex flex-wrap items-center gap-2 mb-1">
                <TypeChip type={a.type} /><TagPlaat code={a.asset} size="sm" />
                <span className="text-xs font-bold tracking-wider" style={{ fontFamily: MONO, color: C.grijs }}>{a.nr}</span>
              </div>
              <div className="text-base font-bold" style={{ color: C.inkt, fontFamily: DISPLAY }}>{a.titel}</div>
              <div className="text-sm" style={{ color: C.grijs }}>{a.klant} · {a.contact} · {a.tel}</div>
            </div>

            <div className="p-4">
              {a.notitiePlanning && <Hint kleur="blauw"><b>Notitie planning:</b> {a.notitiePlanning}</Hint>}
              {a.viaAi && (
                <div className="rounded-md border px-3 py-2.5 mb-3" style={{ borderColor: "#F3C6A8", background: "#FFF9F4" }}>
                  <div className="flex items-center gap-1.5 text-xs font-bold" style={{ color: C.oranjeDiep }}><Zap size={13} /> Uitgelezen uit mail via {a.viaAi === "claude" ? "Claude AI" : "regelherkenning"}{a.po ? ` · PO ${a.po}` : ""}{a.datumWens ? ` · wens: ${a.datumWens}` : ""}</div>
                  {a.nogNavragen?.length > 0 && <ul className="list-disc ml-5 mt-1.5 text-sm" style={{ color: "#6E5309" }}>{a.nogNavragen.map((x) => <li key={x}>{x}</li>)}</ul>}
                  {a.origineel && <details className="mt-1.5"><summary className="text-xs cursor-pointer" style={{ color: C.grijs }}>Originele tekst</summary><pre className="text-xs whitespace-pre-wrap mt-1" style={{ color: C.staal, fontFamily: "inherit" }}>{a.origineel}</pre></details>}
                </div>
              )}

              {a.blokkades.map((b) => (
                <div key={b} className="rounded-md px-3 py-2 mb-2 border-l-4 flex items-start gap-2" style={{ background: "#FBEAE8", borderLeftColor: C.rood }}>
                  <XCircle size={15} className="mt-0.5 shrink-0" style={{ color: C.rood }} />
                  <span className="text-sm font-semibold" style={{ color: "#8C1D16" }}>{b}</span>
                </div>
              ))}
              {a.aandacht.map((x) => (
                <div key={x} className="rounded-md px-3 py-2 mb-2 border-l-4 flex items-start gap-2" style={{ background: "#FBF7EA", borderLeftColor: C.amber }}>
                  <AlertTriangle size={15} className="mt-0.5 shrink-0" style={{ color: C.amber }} />
                  <span className="text-sm" style={{ color: "#6E5309" }}>{x}</span>
                </div>
              ))}
              {(a.bijlagen||[]).length>0 && <div className="rounded-lg border p-3 mt-4" style={{borderColor:'#d2e7d8',background:'#f8fcf8'}}>
                <div className="text-xs font-bold mb-2" style={{color:'#217648'}}>Bijlagen bij de werkvoorbereiding ({a.bijlagen.length})</div>
                <div className="flex flex-wrap gap-2">{a.bijlagen.map(b=><a key={b.id} href={b.url} target="_blank" rel="noreferrer" className="rounded-md border bg-white px-3 py-2 text-xs font-semibold flex items-center gap-2" style={{color:'#1e6947',borderColor:'#d3e6dc'}}><FileText size={14}/>{b.naam}</a>)}</div>
              </div>}

              <div className="grid sm:grid-cols-2 gap-4 mt-4">
                <div>
                  <div className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide mb-2" style={{ color: C.grijs }}><Users size={13} /> Gevraagde bemensing</div>
                  {a.crew.map((c) => (
                    <div key={c.rol} className="flex items-center gap-2 text-sm mb-1" style={{ color: C.inkt }}>
                      <HardHat size={13} style={{ color: c.vast ? C.grijs : C.oranje }} /> {c.rol}
                    </div>
                  ))}
                  <div className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide mb-2 mt-4" style={{ color: C.grijs }}><FlaskConical size={13} /> Product</div>
                  <div className="text-sm" style={{ color: C.inkt }}>{a.product}</div>
                  <div className="text-sm font-semibold" style={{ color: a.asn.includes("✓") ? C.groen : C.amber }}>{a.asn}</div>
                </div>
                <div>
                  <div className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide mb-2" style={{ color: C.grijs }}><Truck size={13} /> Materieel</div>
                  {a.middelen.map((m) => (
                    <div key={m} className="flex items-start gap-2 text-sm mb-1" style={{ color: C.inkt }}>
                      <CheckCircle2 size={13} className="mt-0.5 shrink-0" style={{ color: C.groen }} /> {m}
                    </div>
                  ))}
                  <div className="rounded-lg p-2.5 mt-3" style={{ background: C.beton }}>
                    <div className="text-xs" style={{ color: C.grijs }}>Inschatting</div>
                    <div className="text-sm font-bold" style={{ color: C.inkt }}>{a.uren} uur · {a.manuren} manuren</div>
                  </div>
                </div>
              </div>

              {a.dienst === 'verhuur' && ['nieuw','info_gevraagd'].includes(a.status) ? (
                <div className="mt-5 pt-4 border-t" style={{borderColor:'#dce7df'}}>
                  <div className="rounded-lg px-4 py-3 mb-3" style={{background:'#fff9e6',border:'1px solid #f1e4ae'}}><strong style={{color:'#665012'}}>Beoordeling machineverhuur nodig</strong><p className="mt-1 text-xs" style={{color:'#756640'}}>Bevestig beschikbaarheid, machine, machinist, transport, voorwaarden en tarief met de klant. Geen automatische reinigingswerkbon of inzetplanning genereren.</p><div className="mt-2 text-xs" style={{color:'#665012'}}>Periode: {a.datumWens||'Onbekend'} t/m {a.datumTot||'Onbekend'} · {a.bediening||'Bediening te bespreken'} · {a.transport||'Transport te bespreken'} · Contact: {a.email||a.tel||'Nog onbekend'}</div></div>
                  <div className="flex gap-2 flex-wrap"><button className="cw-btn cw-btn-dark" onClick={()=>behandelAanvraag(a.nr,'info_gevraagd','Beschikbaarheid, prijs, voorwaarden en uitvoering bevestigen; neem contact op met de aanvrager.')}><MessageSquare size={15}/> Markeer voor vervolgcontact</button><button onClick={()=>behandelAanvraag(a.nr,'afgewezen','Verhuuraanvraag niet uitvoerbaar; klant persoonlijk informeren.')} className="cw-btn" style={{background:'#fbeae8',color:'#9b3836'}}><XCircle size={15}/> Niet beschikbaar</button></div>
                </div>
              ) : a.status !== "nieuw" && a.status !== "info_gevraagd" ? (
                <div className="mt-5 pt-4 border-t text-sm" style={{ borderColor: "#E6E9EB", color: C.grijs }}>
                  Deze aanvraag is afgehandeld ({a.status === "ingepland" ? "ingepland" : "afgewezen"}).
                </div>
              ) : stap === null ? (
                <div className="flex flex-wrap gap-2 mt-5 pt-4 border-t" style={{ borderColor: "#E6E9EB" }}>
                  <button onClick={() => setStap("dag")} disabled={geblokkeerd} className="flex items-center gap-1.5 text-sm font-bold rounded-md px-4 py-2.5 text-white"
                    style={{ background: geblokkeerd ? "#B4BAC1" : C.staalDonker, cursor: geblokkeerd ? "not-allowed" : "pointer" }}>
                    <CalendarDays size={15} /> Inplannen
                  </button>
                  <button onClick={() => behandelAanvraag(a.nr, "info_gevraagd", "Aanvullende informatie opgevraagd bij de klant: ontbrekende MSDS en foto's van de opstelplaats.")}
                    className="flex items-center gap-1.5 text-sm font-semibold rounded-md px-4 py-2.5 border" style={{ color: C.staal, borderColor: "#CDD3D9" }}>
                    <MessageSquare size={15} /> Info opvragen
                  </button>
                  <button onClick={() => behandelAanvraag(a.nr, "afgewezen", "Afgewezen: geen capaciteit binnen het gevraagde venster.")}
                    className="flex items-center gap-1.5 text-sm font-semibold rounded-md px-4 py-2.5 border" style={{ color: C.rood, borderColor: "#F0C4BF" }}>
                    <XCircle size={15} /> Afwijzen
                  </button>
                  {geblokkeerd && <div className="w-full text-xs mt-1" style={{ color: C.rood }}>Inplannen kan pas als de blokkades opgelost zijn — anders staat er straks een volle wagen te wachten.</div>}
                </div>
              ) : stap === "dag" ? (
                <div className="mt-5 pt-4 border-t" style={{ borderColor: "#E6E9EB" }}>
                  <div className="flex items-center gap-2 mb-3">
                    <span className="w-5 h-5 rounded-full flex items-center justify-center text-xs font-bold text-white" style={{ background: C.oranje }}>1</span>
                    <span className="text-xs font-semibold uppercase tracking-wide" style={{ color: C.grijs }}>Kies wagen en dag · {manNodig} man nodig</span>
                  </div>
                  <WeekBalk weekStart={weekStart} zet={zetWeek} />
                  <div className="flex flex-wrap items-center gap-2 mb-3">
                    <span className="text-xs font-semibold" style={{ color: C.grijs }}>Duur van de opdracht:</span>
                    {[1, 2, 3, 5, 10].map((n) => (
                      <button key={n} onClick={() => setAantalDagen(n)} className="text-xs font-bold rounded-md px-3 py-1.5 border"
                        style={{ background: aantalDagen === n ? C.staalDonker : "#fff", color: aantalDagen === n ? "#fff" : C.grijs, borderColor: "#DDE1E4" }}>
                        {n === 1 ? "1 dag" : `${n} dagen`}
                      </button>
                    ))}
                    {aantalDagen > 1 && <PlanChip kleur="blauw">Meerdaags — klant tekent een weekstaat</PlanChip>}
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-xs">
                      <thead>
                        <tr>
                          <th></th>
                          {dagen.map((d) => {
                            const vrij = vrijOpDag(bezetting, reserveringen, d.id);
                            const res = gereserveerdOpDag(reserveringen, d.id, false);
                            return (
                              <th key={d.id} className="pb-1.5 font-semibold" style={{ color: C.grijs }}>
                                <div>{d.label}</div>
                                <div style={{ color: vrij >= manNodig ? C.groen : C.rood }}>{vrij} vrij</div>
                                {res > 0 && <div style={{ color: C.oranjeDiep }}>{res} gereserveerd</div>}
                              </th>
                            );
                          })}
                        </tr>
                      </thead>
                      <tbody>
                        {materieel.filter((w) => w.actief && w.planbaar).map((w) => (
                          <tr key={w.id}>
                            <td className="pr-2 py-1 text-xs font-semibold whitespace-nowrap" style={{ color: C.inkt }}>{w.naam}</td>
                            {dagen.map((d) => {
                              const k = `${w.id}-${d.id}`;
                              const dicht = d.man === 0;
                              const oordeel = dicht ? { kan: false, reden: "—" } : blokKan(w, d.id, aantalDagen);
                              const kan = oordeel.kan;
                              const tekst = dicht ? "—" : kan ? (aantalDagen > 1 ? `${aantalDagen} dagen vrij` : "vrij") : oordeel.reden;
                              return (
                                <td key={d.id} className="p-0.5">
                                  <button disabled={!kan} title={tekst} onClick={() => { setKeuze({ slot: k, wagen: w, dag: d, dagen: oordeel.dagen }); setStap("mensen"); }}
                                    className="w-full rounded text-xs font-semibold px-1 py-2 border"
                                    style={{
                                      background: dicht ? "#F7F8F8" : kan ? "#E8F5EE" : tekst === "bezet" ? "#EEF0F2" : "#FBEAE8",
                                      borderColor: kan ? "#BFE2CE" : tekst === "bezet" ? "#DDE1E4" : "#F0C4BF",
                                      color: dicht ? "#C4CACF" : kan ? C.groenDiep : tekst === "bezet" ? C.grijs : C.rood,
                                      cursor: kan ? "pointer" : "not-allowed",
                                      lineHeight: 1.15,
                                    }}>
                                    {tekst}
                                  </button>
                                </td>
                              );
                            })}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  <div className="text-xs mt-2" style={{ color: C.grijs }}>
                    Bij meerdaags werk toetst het bord alle opeenvolgende werkdagen tegelijk: materieel, keuringen én manbezetting. Weekenden worden overgeslagen.
                  </div>
                  <button onClick={reset} className="text-xs font-semibold mt-2" style={{ color: C.grijs }}>Annuleren</button>
                </div>
              ) : (
                <div className="mt-5 pt-4 border-t" style={{ borderColor: "#E6E9EB" }}>
                  <div className="flex items-center gap-2 mb-1">
                    <span className="w-5 h-5 rounded-full flex items-center justify-center text-xs font-bold text-white" style={{ background: C.oranje }}>2</span>
                    <span className="text-xs font-semibold uppercase tracking-wide" style={{ color: C.grijs }}>Wijs mensen toe</span>
                    <span className="ml-auto text-xs font-semibold" style={{ color: C.inkt }}>
                      {keuze.wagen.naam} · {keuze.dagen.length > 1
                        ? `${labelKort(keuze.dagen[0])} t/m ${labelKort(keuze.dagen[keuze.dagen.length - 1])}`
                        : keuze.dag.label}
                    </span>
                  </div>
                  <p className="text-xs mb-3" style={{ color: C.grijs }}>
                    Alleen bevoegde en beschikbare mensen zijn selecteerbaar. Certificaten worden getoetst op de uitvoeringsdatum.
                  </p>

                  {a.crew.map((c, i) => {
                    const rolCode = ROLCODE[c.rol] || "spuiter";
                    const niemand = medewerkers.every((p) => {
                      const alGekozen = Object.entries(toewijzing).some(([k, v]) => Number(k) !== i && v && v.id === p.id);
                      return alGekozen || !beoordeelInzet(p, rolCode, keuze.dag.id, bezetting, null).kan;
                    });
                    return (
                      <div key={i} className="rounded-lg border p-3 mb-2" style={{ borderColor: toewijzing[i] ? "#BFE2CE" : "#DDE1E4", background: toewijzing[i] ? "#F6FBF8" : "#fff" }}>
                        <div className="flex items-center gap-2 mb-2">
                          <HardHat size={14} style={{ color: c.vast ? C.grijs : C.oranje }} />
                          <span className="text-sm font-bold" style={{ color: C.inkt }}>{c.rol}</span>
                          {toewijzing[i] && <span className="ml-auto text-xs font-bold" style={{ color: C.groenDiep }}>{toewijzing[i].naam} ✓</span>}
                        </div>
                        {niemand && (
                          <div className="rounded-md px-3 py-2 mb-2 text-xs font-semibold" style={{ background: "#FBEAE8", color: "#8C1D16" }}>
                            Niemand beschikbaar en bevoegd voor deze rol op {keuze.dag.label}. Kies een andere dag of los de certificering op.
                          </div>
                        )}
                        <div className="flex flex-wrap gap-1.5">
                          {medewerkers.filter((p) => p.actief).map((p) => {
                            const alGekozen = Object.entries(toewijzing).some(([k, v]) => Number(k) !== i && v && v.id === p.id);
                            const oordeel = beoordeelInzet(p, rolCode, keuze.dag.id, bezetting, null);
                            const kan = oordeel.kan && !alGekozen;
                            const gekozen = toewijzing[i]?.id === p.id;
                            const reden = alGekozen ? "Al toegewezen aan andere rol" : oordeel.reden;
                            return (
                              <button key={p.id} disabled={!kan && !gekozen}
                                onClick={() => setToewijzing((o) => ({ ...o, [i]: gekozen ? null : p }))}
                                title={kan ? (oordeel.waarschuwing || "Beschikbaar") : reden}
                                className="rounded-md border px-2.5 py-1.5 text-xs font-semibold text-left"
                                style={{
                                  borderColor: gekozen ? C.groenDiep : kan ? "#CDD3D9" : "#EEF0F2",
                                  background: gekozen ? C.groenDiep : "#fff",
                                  color: gekozen ? "#fff" : kan ? C.inkt : "#B4BAC1",
                                  cursor: kan || gekozen ? "pointer" : "not-allowed",
                                }}>
                                {p.naam}
                                {!kan && !gekozen && <span className="block text-xs font-normal" style={{ color: "#B4BAC1" }}>{reden}</span>}
                                {kan && oordeel.waarschuwing && !gekozen && <span className="block text-xs font-normal" style={{ color: C.amber }}>{oordeel.waarschuwing}</span>}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })}

                  {extraEis && !gasmeetDekking && <Hint>Deze klus vraagt gasmeting. Zorg dat minstens één van de toegewezen mensen gasmeetbevoegd is.</Hint>}

                  <div className="flex flex-wrap gap-2 mt-3">
                    <button onClick={() => setStap("dag")} className="flex items-center gap-1.5 text-sm font-semibold rounded-md px-4 py-2.5 border" style={{ color: C.staal, borderColor: "#CDD3D9" }}>
                      <ChevronLeft size={15} /> Andere dag
                    </button>
                    <button disabled={!alleRollenGevuld || (extraEis && !gasmeetDekking)}
                      onClick={() => { planIn(a, keuze.wagen, keuze.dagen, a.crew.map((c, i) => ({ rol: c.rol, ...toewijzing[i] }))); reset(); setSel(null); }}
                      className="flex items-center gap-1.5 text-sm font-bold rounded-md px-5 py-2.5 text-white"
                      style={{ background: alleRollenGevuld && !(extraEis && !gasmeetDekking) ? C.oranjeDiep : "#B4BAC1", cursor: alleRollenGevuld ? "pointer" : "not-allowed" }}>
                      <CheckCircle2 size={15} /> Bevestig planning
                    </button>
                    <button onClick={reset} className="text-xs font-semibold px-2" style={{ color: C.grijs }}>Annuleren</button>
                  </div>
                  {!alleRollenGevuld && <div className="text-xs mt-2" style={{ color: C.grijs }}>Wijs iemand toe aan elke rol om te bevestigen.</div>}
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

/* ---------- Weekbord ---------- */

function PlanWeekbord({ bezetting, reserveringen, materieel, geefVrij, weekStart, zetWeek }) {
  const [sel, setSel] = useState(null);
  const dagen = weekDagen(weekStart);
  const werkdagen = dagen.filter((d) => d.man > 0);
  const vloot = materieel.filter((w) => w.actief && w.planbaar);
  const slots = vloot.length * Math.max(1, werkdagen.length);
  const gevuldWeek = dagen.reduce((s, d) => s + vloot.filter((w) => bezetting[`${w.id}-${d.id}`]).length, 0);
  const graad = Math.round((gevuldWeek / slots) * 100);
  const overbezet = dagen.filter((d) => bezetPerDag(bezetting, d.id) + gereserveerdOpDag(reserveringen, d.id) > d.man);
  const weekRes = reserveringen.filter((r) => dagen.some((d) => dektReservering(r, d.id)));

  return (
    <div>
      <WeekBalk weekStart={weekStart} zet={zetWeek} />

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-5">
        <Kpi icoon={Gauge} label="Bezetting materieel" waarde={`${graad}%`} sub={`${gevuldWeek} van ${slots} dagdelen`} accent={graad > 70 ? C.groen : C.amber} />
        <Kpi icoon={Users} label="Man ingezet" waarde={dagen.reduce((s, d) => s + bezetPerDag(bezetting, d.id), 0)} sub="Deze week" />
        <Kpi icoon={ShieldCheck} label="Gereserveerd voor stops" waarde={dagen.reduce((s, d) => s + gereserveerdOpDag(reserveringen, d.id), 0)} sub="Mandagen" accent={C.oranje} />
        <Kpi icoon={AlertTriangle} label="Dagen overbezet" waarde={overbezet.length} sub={overbezet.length ? overbezet.map((d) => d.label).join(", ") : "Geen"} accent={overbezet.length ? C.rood : C.groen} />
      </div>

      {weekRes.length > 0 && (
        <div className="mb-4">
          {weekRes.map((r) => (
            <div key={r.id} className="rounded-lg border-l-4 px-4 py-2.5 mb-2 flex flex-wrap items-center gap-2"
              style={{ background: r.status === "vast" ? "#FFF4EC" : "#FBF7EA", borderLeftColor: r.status === "vast" ? C.oranje : C.amber }}>
              <ShieldCheck size={15} style={{ color: r.status === "vast" ? C.oranjeDiep : C.amber }} />
              <span className="text-sm font-bold" style={{ color: C.inkt }}>{r.titel}</span>
              <PlanChip kleur={r.status === "vast" ? "groen" : "amber"}>{r.status === "vast" ? "Vastgelegd" : "Optie"}</PlanChip>
              <span className="text-xs" style={{ color: C.grijs }}>{r.klant} · {labelDatum(r.van)} — {labelDatum(r.tot)} · {r.man} man, {r.wagens} wagen(s)</span>
            </div>
          ))}
        </div>
      )}

      <div className="bg-white rounded-lg border p-4 overflow-x-auto" style={{ borderColor: "#DDE1E4" }}>
        <table className="w-full">
          <thead>
            <tr>
              <th className="text-left pb-2 text-xs font-semibold uppercase tracking-wide" style={{ color: C.grijs }}>Materieel</th>
              {dagen.map((d) => {
                const bezet = bezetPerDag(bezetting, d.id);
                const res = gereserveerdOpDag(reserveringen, d.id);
                const totaal = bezet + res;
                return (
                  <th key={d.id} className="pb-2 px-1">
                    <div className="text-xs font-bold" style={{ color: d.man === 0 ? "#B4BAC1" : C.inkt }}>{d.label}</div>
                    <div className="text-xs" style={{ color: totaal > d.man ? C.rood : totaal >= d.man && d.man > 0 ? C.amber : C.grijs }}>{totaal}/{d.man} man</div>
                    <span className="inline-block rounded-full overflow-hidden mt-1" style={{ width: "52px", height: "4px", background: "#E6E9EB" }}>
                      <span className="inline-block h-full align-top" style={{ width: `${d.man ? Math.min(100, (bezet / d.man) * 100) : 0}%`, background: C.blauw }} />
                      <span className="inline-block h-full align-top" style={{ width: `${d.man ? Math.min(100 - Math.min(100, (bezet / d.man) * 100), (res / d.man) * 100) : 0}%`, background: C.oranje }} />
                    </span>
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody>
            {vloot.map((w) => (
              <tr key={w.id}>
                <td className="pr-3 py-1 whitespace-nowrap">
                  <div className="text-sm font-semibold" style={{ color: C.inkt }}>{w.naam}</div>
                  <div className="text-xs" style={{ color: C.grijs, fontFamily: MONO }}>{w.kenteken}</div>
                </td>
                {dagen.map((d) => {
                  const k = `${w.id}-${d.id}`;
                  const b = bezetting[k];
                  const mat = materieelInzetbaar(w, d.id);
                  const kleur = !b ? null : b.type === "spoed" ? C.rood : b.type === "stop" ? C.oranje : C.blauw;
                  return (
                    <td key={d.id} className="p-1" style={{ minWidth: "116px", verticalAlign: "top" }}>
                      {b ? (
                        <button onClick={() => setSel(sel === k ? null : k)} className="w-full text-left rounded-md px-2 py-2 border-l-4"
                          style={{ background: sel === k ? "#F2F3F1" : "#fff", borderLeftColor: kleur, boxShadow: "0 1px 2px rgba(0,0,0,0.08)" }}>
                          <div className="text-xs font-bold leading-tight" style={{ color: C.inkt }}>{b.titel}</div>
                          <div className="text-xs" style={{ color: C.grijs }}>{b.klant} · {b.man} man</div>
                          {b.namen && <div className="text-xs mt-1" style={{ color: C.grijs }}>{b.namen.join(", ")}</div>}
                        </button>
                      ) : !mat.kan ? (
                        <div className="rounded-md py-2 px-1 text-center text-xs font-semibold" style={{ background: "#FBEAE8", color: C.rood, lineHeight: 1.15 }}>
                          {mat.reden}
                        </div>
                      ) : (
                        <div className="rounded-md py-2 text-center text-xs" style={{ background: d.man === 0 ? "#F7F8F8" : C.beton, color: "#B4BAC1" }}>
                          {d.man === 0 ? "gesloten" : "vrij"}
                        </div>
                      )}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {sel && bezetting[sel] && (
        <div className="mt-3 bg-white rounded-lg border p-4" style={{ borderColor: "#DDE1E4" }}>
          <div className="flex flex-wrap items-center gap-2 mb-2">
            <span className="text-sm font-bold" style={{ color: C.inkt }}>{bezetting[sel].titel}</span>
            <TypeChip type={bezetting[sel].type} />
            <span className="text-xs" style={{ color: C.grijs }}>{bezetting[sel].klant} · {bezetting[sel].man} man</span>
          </div>
          {bezetting[sel].namen && (
            <div className="flex flex-wrap gap-1.5 mb-3">
              {bezetting[sel].namen.map((n) => <PlanChip key={n} kleur="grijs">{n}</PlanChip>)}
            </div>
          )}
          <div className="flex flex-wrap gap-2">
            <button onClick={() => { geefVrij(sel); setSel(null); }} className="flex items-center gap-1.5 text-sm font-semibold rounded-md px-4 py-2 border" style={{ color: C.rood, borderColor: "#F0C4BF" }}>
              <XCircle size={15} /> Dagdeel vrijgeven
            </button>
            <span className="text-xs self-center" style={{ color: C.grijs }}>Vrijgeven maakt ruimte voor spoedwerk. De klant ziet de wijziging direct in het portaal.</span>
          </div>
        </div>
      )}

      <div className="text-xs mt-3" style={{ color: C.grijs }}>
        Blauw is ingeplande bezetting, oranje is capaciteit die voor stops is gereserveerd. Elk leeg vak is een wagen die niet draait.
      </div>
    </div>
  );
}

/* ---------- Vooruitblik: maanden vooruit ---------- */

function PlanVooruitblik({ bezetting, reserveringen, materieel, zetReservering, verwijderReservering, gaNaarWeek }) {
  const [horizon, setHorizon] = useState(16);
  const [formOpen, setFormOpen] = useState(false);
  const [form, setForm] = useState({ klant: "", titel: "", van: plusDagen(VANDAAG_ISO, 60), tot: plusDagen(VANDAAG_ISO, 64), man: 4, wagens: 1 });

  const vloot = materieel.filter((w) => w.actief && w.planbaar);
  const weken = Array.from({ length: horizon }, (_, i) => {
    const start = plusDagen(maandagVan(VANDAAG_ISO), i * 7);
    const dagen = weekDagen(start);
    const cap = dagen.reduce((s, d) => s + d.man, 0);
    const bezet = dagen.reduce((s, d) => s + bezetPerDag(bezetting, d.id), 0);
    const resVast = dagen.reduce((s, d) => s + gereserveerdOpDag(reserveringen, d.id, true), 0);
    const resOptie = dagen.reduce((s, d) => s + gereserveerdOpDag(reserveringen, d.id, false), 0) - resVast;
    const items = reserveringen.filter((r) => dagen.some((d) => dektReservering(r, d.id)));
    return { start, dagen, cap, bezet, resVast, resOptie, items, vrij: cap - bezet - resVast };
  });

  const maandGrens = (w, i) => i === 0 || isoNaarDatum(w.start).getMonth() !== isoNaarDatum(weken[i - 1].start).getMonth();

  const opslaan = () => {
    if (!form.klant || !form.titel || form.van > form.tot) return;
    zetReservering({
      id: "RES-" + Math.random().toString(36).slice(2, 6).toUpperCase(),
      klant: form.klant, titel: form.titel, van: form.van, tot: form.tot,
      man: Number(form.man), wagens: Number(form.wagens), status: "optie",
      notitie: "Nieuw aangemeld stopvenster.",
    });
    setFormOpen(false);
  };

  return (
    <div>
      <div className="flex flex-wrap items-center gap-2 mb-4">
        <div>
          <div className="text-sm font-bold" style={{ color: C.inkt, fontFamily: DISPLAY }}>Capaciteit vooruit</div>
          <div className="text-xs" style={{ color: C.grijs }}>Vanaf {labelDatum(maandagVan(VANDAAG_ISO))} · {horizon} weken</div>
        </div>
        <div className="flex gap-1 ml-auto">
          {[8, 16, 26, 52].map((n) => (
            <button key={n} onClick={() => setHorizon(n)} className="text-xs font-semibold rounded-md px-2.5 py-1.5 border"
              style={{ background: horizon === n ? C.staalDonker : "#fff", color: horizon === n ? "#fff" : C.grijs, borderColor: "#DDE1E4" }}>
              {n} wk
            </button>
          ))}
        </div>
        <button onClick={() => setFormOpen(!formOpen)} className="flex items-center gap-1.5 text-sm font-bold rounded-md px-4 py-2 text-white" style={{ background: C.oranjeDiep }}>
          <Plus size={15} /> Stop reserveren
        </button>
      </div>

      {formOpen && (
        <div className="bg-white rounded-lg border p-4 mb-4" style={{ borderColor: "#DDE1E4" }}>
          <div className="text-xs font-semibold uppercase tracking-wide mb-3" style={{ color: C.grijs }}>Nieuw stopvenster vastleggen</div>
          <div className="grid sm:grid-cols-2 gap-x-4">
            <div>
              <Label verplicht>Klant</Label>
              <Tekstveld waarde={form.klant} zet={(v) => setForm({ ...form, klant: v })} plaats="Bedrijfsnaam" />
            </div>
            <div>
              <Label verplicht>Omschrijving</Label>
              <Tekstveld waarde={form.titel} zet={(v) => setForm({ ...form, titel: v })} plaats="Bijv. Turnaround unit 2" />
            </div>
            <div>
              <Label verplicht>Van</Label>
              <Tekstveld waarde={form.van} zet={(v) => setForm({ ...form, van: v })} plaats="2026-10-05" />
            </div>
            <div>
              <Label verplicht>Tot en met</Label>
              <Tekstveld waarde={form.tot} zet={(v) => setForm({ ...form, tot: v })} plaats="2026-10-16" />
            </div>
            <div>
              <Label>Man per dag</Label>
              <Tekstveld waarde={form.man} zet={(v) => setForm({ ...form, man: v })} type="number" />
            </div>
            <div>
              <Label>Wagens</Label>
              <Tekstveld waarde={form.wagens} zet={(v) => setForm({ ...form, wagens: v })} type="number" />
            </div>
          </div>
          <Hint kleur="blauw">
            Een reservering wordt als <b>optie</b> vastgelegd: capaciteit is geblokkeerd, maar de scope hoeft nog niet bekend te zijn. Bij bevestiging door de klant zet u hem op vastgelegd.
          </Hint>
          <div className="flex gap-2">
            <button onClick={opslaan} className="flex items-center gap-1.5 text-sm font-bold rounded-md px-4 py-2.5 text-white" style={{ background: C.staalDonker }}>
              <CheckCircle2 size={15} /> Reservering opslaan
            </button>
            <button onClick={() => setFormOpen(false)} className="text-sm font-semibold px-3" style={{ color: C.grijs }}>Annuleren</button>
          </div>
        </div>
      )}

      <div className="bg-white rounded-lg border overflow-hidden" style={{ borderColor: "#DDE1E4" }}>
        {weken.map((w, i) => {
          const pctBezet = w.cap ? (w.bezet / w.cap) * 100 : 0;
          const pctVast = w.cap ? (w.resVast / w.cap) * 100 : 0;
          const pctOptie = w.cap ? (w.resOptie / w.cap) * 100 : 0;
          const vol = w.vrij <= 0;
          return (
            <div key={w.start}>
              {maandGrens(w, i) && (
                <div className="px-4 py-1.5 text-xs font-bold uppercase tracking-widest" style={{ background: C.staalDonker, color: "#9AA3AD" }}>
                  {MAANDNAMEN[isoNaarDatum(w.start).getMonth()]} {isoNaarDatum(w.start).getFullYear()}
                </div>
              )}
              <button onClick={() => gaNaarWeek(w.start)} className="w-full text-left px-4 py-2.5 border-t flex flex-wrap items-center gap-3" style={{ borderColor: "#EEF0F2" }}>
                <span className="text-xs font-bold" style={{ color: C.inkt, fontFamily: MONO, minWidth: "3.2rem" }}>wk {weeknummer(w.start)}</span>
                <span className="text-xs" style={{ color: C.grijs, minWidth: "5.5rem" }}>{isoNaarDatum(w.start).getDate()} {MAANDNAMEN[isoNaarDatum(w.start).getMonth()]}</span>
                <span className="rounded-full overflow-hidden inline-block flex-1" style={{ height: "12px", background: "#EEF0F2", minWidth: "8rem" }}>
                  <span className="inline-block h-full align-top" style={{ width: `${pctBezet}%`, background: C.blauw }} />
                  <span className="inline-block h-full align-top" style={{ width: `${pctVast}%`, background: C.oranje }} />
                  <span className="inline-block h-full align-top" style={{ width: `${pctOptie}%`, background: "#EFD9A8" }} />
                </span>
                <span className="text-xs font-bold" style={{ color: vol ? C.rood : C.groen, minWidth: "5rem", textAlign: "right" }}>
                  {w.vrij} mandagen vrij
                </span>
                {w.items.map((r) => (
                  <PlanChip key={r.id} kleur={r.status === "vast" ? "groen" : "amber"}>{r.titel}</PlanChip>
                ))}
              </button>
            </div>
          );
        })}
      </div>
      <div className="flex flex-wrap gap-4 mt-3 text-xs" style={{ color: C.grijs }}>
        <span className="flex items-center gap-1.5"><span className="w-3 h-3 rounded-sm" style={{ background: C.blauw }} /> Ingeplande bonnen</span>
        <span className="flex items-center gap-1.5"><span className="w-3 h-3 rounded-sm" style={{ background: C.oranje }} /> Stop vastgelegd</span>
        <span className="flex items-center gap-1.5"><span className="w-3 h-3 rounded-sm" style={{ background: "#EFD9A8" }} /> Stop als optie</span>
        <span>Klik een week om naar het weekbord te gaan.</span>
      </div>

      <SectieTitel>Stops en turnarounds</SectieTitel>
      <div className="flex flex-col gap-2">
        {reserveringen.sort((a, b) => a.van.localeCompare(b.van)).map((r) => (
          <div key={r.id} className="bg-white rounded-lg border p-4" style={{ borderColor: r.status === "vast" ? "#FFD9BD" : "#DDE1E4" }}>
            <div className="flex flex-wrap items-center gap-2 mb-1">
              <span className="text-xs font-bold tracking-wider" style={{ fontFamily: MONO, color: C.grijs }}>{r.id}</span>
              <span className="text-sm font-bold" style={{ color: C.inkt }}>{r.titel}</span>
              <PlanChip kleur={r.status === "vast" ? "groen" : "amber"}>{r.status === "vast" ? "Vastgelegd" : "Optie"}</PlanChip>
              <span className="ml-auto text-xs font-bold" style={{ color: C.grijs, fontFamily: MONO }}>
                {dagenTussen(VANDAAG_ISO, r.van) > 0 ? `over ${dagenTussen(VANDAAG_ISO, r.van)} dagen` : "loopt"}
              </span>
            </div>
            <div className="text-xs mb-2" style={{ color: C.grijs }}>
              {r.klant} · {labelDatum(r.van)} — {labelDatum(r.tot)} · {dagenTussen(r.van, r.tot)} dagen · {r.man} man per dag · {r.wagens} wagen(s)
              {" · "}totaal {r.man * dagenTussen(r.van, r.tot)} mandagen
            </div>
            {r.notitie && <div className="text-sm mb-2" style={{ color: "#3D4650" }}>{r.notitie}</div>}
            <div className="flex flex-wrap gap-2">
              {r.status === "optie" ? (
                <button onClick={() => zetReservering({ ...r, status: "vast", notitie: "Bevestigd door klant; capaciteit definitief geblokkeerd." })}
                  className="flex items-center gap-1.5 text-xs font-bold rounded-md px-3 py-2 text-white" style={{ background: C.groenDiep }}>
                  <CheckCircle2 size={14} /> Vastleggen
                </button>
              ) : (
                <button onClick={() => zetReservering({ ...r, status: "optie", notitie: "Teruggezet naar optie." })}
                  className="flex items-center gap-1.5 text-xs font-semibold rounded-md px-3 py-2 border" style={{ color: C.staal, borderColor: "#CDD3D9" }}>
                  <RotateCcw size={14} /> Terug naar optie
                </button>
              )}
              <button onClick={() => gaNaarWeek(maandagVan(r.van))} className="flex items-center gap-1.5 text-xs font-semibold rounded-md px-3 py-2 border" style={{ color: C.staal, borderColor: "#CDD3D9" }}>
                <CalendarDays size={14} /> Naar die week
              </button>
              <button onClick={() => verwijderReservering(r.id)} className="flex items-center gap-1.5 text-xs font-semibold rounded-md px-3 py-2 border" style={{ color: C.rood, borderColor: "#F0C4BF" }}>
                <XCircle size={14} /> Vrijgeven
              </button>
            </div>
          </div>
        ))}
      </div>
      <div className="text-xs mt-3" style={{ color: C.grijs }}>
        Stops vullen zich maanden vooruit. Wie capaciteit vroeg vastlegt, kan later ja zeggen tegen spoedwerk zonder een stop in de knel te brengen.
      </div>
    </div>
  );
}

/* ---------- Opdrachten: de laag boven de werkbonnen ---------- */

function VoortgangBalk({ deel, totaal, kleurVol = C.rood }) {
  const pct = totaal > 0 ? Math.min(100, Math.round((deel / totaal) * 100)) : 0;
  return (
    <span className="rounded-full overflow-hidden inline-block" style={{ width: "100%", height: "8px", background: "#E6E9EB" }}>
      <span className="block h-full rounded-full" style={{ width: `${pct}%`, background: pct > 100 ? kleurVol : pct > 85 ? C.amber : C.groen }} />
    </span>
  );
}

function PlanOpdrachten({ opdrachten, bonnen, zetOpdracht, factureerOpdracht }) {
  const [sel, setSel] = useState(null);
  const [mwOpen, setMwOpen] = useState(false);
  const [mw, setMw] = useState({ omschrijving: "", manuren: 4, bedrag: 600 });

  const o = opdrachten.find((x) => x.nr === sel) || opdrachten[0];
  const eigen = o ? bonnenVan(bonnen, o.nr).sort((a, b) => a.datum.localeCompare(b.datum)) : [];
  const gewerkt = o ? opdrachtManuren(bonnen, o.nr) : 0;
  const bedrag = o ? opdrachtBedrag(bonnen, o) : 0;
  const status = o ? opdrachtStatus(bonnen, o) : "gepland";

  // Weken waarin deze opdracht bonnen heeft
  const weken = o ? [...new Set(eigen.map((b) => maandagVan(b.datum)))].sort() : [];

  const voegMeerwerkToe = () => {
    if (!mw.omschrijving.trim()) return;
    zetOpdracht({
      ...o,
      meerwerk: [...(o.meerwerk || []), {
        id: "MW-" + Math.random().toString(36).slice(2, 5).toUpperCase(),
        omschrijving: mw.omschrijving, manuren: Number(mw.manuren), bedrag: Number(mw.bedrag),
        akkoord: false, akkoordDoor: null,
      }],
    });
    setMw({ omschrijving: "", manuren: 4, bedrag: 600 });
    setMwOpen(false);
  };

  const statusKleur = { gepland: "blauw", lopend: "amber", getekend: "groen", gefactureerd: "grijs" }[status];
  const statusLabel = { gepland: "Gepland", lopend: "Loopt", getekend: "Opgeleverd", gefactureerd: "Gefactureerd" }[status];

  return (
    <div className="grid lg:grid-cols-5 gap-4">
      <div className="lg:col-span-2">
        <div className="flex items-center gap-2 mb-2.5">
          <h2 className="text-sm font-bold uppercase tracking-wide" style={{ color: C.inkt, fontFamily: DISPLAY }}>Opdrachten</h2>
          <span className="text-xs font-bold rounded-full px-2 py-0.5" style={{ background: C.staalDonker, color: "#fff" }}>{opdrachten.length}</span>
        </div>
        <div className="flex flex-col gap-2">
          {opdrachten.map((x) => {
            const st = opdrachtStatus(bonnen, x);
            const uren = opdrachtManuren(bonnen, x.nr);
            const n = bonnenVan(bonnen, x.nr).length;
            const klaar = bonnenVan(bonnen, x.nr).filter((b) => ["afgerond", "getekend", "gefactureerd"].includes(b.status)).length;
            return (
              <button key={x.nr} onClick={() => { setSel(x.nr); setMwOpen(false); }} className="text-left rounded-lg border-2 bg-white p-3"
                style={{ borderColor: o?.nr === x.nr ? C.staalDonker : "#DDE1E4" }}>
                <div className="flex items-center gap-2 mb-1">
                  <TypeChip type={x.type} />
                  <span className="text-xs font-bold tracking-wider" style={{ fontFamily: MONO, color: C.grijs }}>{x.nr}</span>
                  {isMeerdaags(x) && <PlanChip kleur="blauw">{werkdagenIn(x.van, x.tot).length} dagen</PlanChip>}
                </div>
                <div className="text-sm font-semibold" style={{ color: C.inkt }}>{x.titel}</div>
                <div className="text-xs" style={{ color: C.grijs }}>{x.klant} · {x.asset} · {labelDatum(x.van)}{isMeerdaags(x) ? ` — ${labelDatum(x.tot)}` : ""}</div>
                <div className="mt-2 mb-1"><VoortgangBalk deel={uren} totaal={x.begrootManuren} /></div>
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-xs" style={{ color: uren > x.begrootManuren ? C.rood : C.grijs }}>
                    {nlGetal(uren, 1)} van {x.begrootManuren} manuren
                  </span>
                  <span className="text-xs" style={{ color: C.grijs }}>· {klaar}/{n} bonnen</span>
                  {(x.meerwerk || []).length > 0 && <PlanChip kleur="amber">{x.meerwerk.length}× meerwerk</PlanChip>}
                </div>
              </button>
            );
          })}
        </div>
      </div>

      <div className="lg:col-span-3">
        {o && (
          <div className="bg-white rounded-lg border" style={{ borderColor: "#DDE1E4" }}>
            <div className="px-4 py-3.5 border-b" style={{ borderColor: "#E6E9EB" }}>
              <div className="flex flex-wrap items-center gap-2 mb-1">
                <TypeChip type={o.type} /><TagPlaat code={o.asset} size="sm" />
                <span className="text-xs font-bold tracking-wider" style={{ fontFamily: MONO, color: C.grijs }}>{o.nr}</span>
                <PlanChip kleur={statusKleur}>{statusLabel}</PlanChip>
              </div>
              <div className="text-base font-bold" style={{ color: C.inkt, fontFamily: DISPLAY }}>{o.titel}</div>
              <div className="text-sm" style={{ color: C.grijs }}>
                {o.klant} · {labelDatum(o.van)}{isMeerdaags(o) ? ` t/m ${labelDatum(o.tot)}` : ""} · {o.contact}
              </div>
            </div>

            <div className="p-4">
              <div className="grid sm:grid-cols-3 gap-3 mb-4">
                <div className="rounded-lg p-3" style={{ background: C.beton }}>
                  <div className="text-xs font-semibold uppercase tracking-wide mb-1" style={{ color: C.grijs }}>Manuren</div>
                  <div className="text-lg font-bold" style={{ color: gewerkt > o.begrootManuren ? C.rood : C.inkt, fontFamily: DISPLAY }}>
                    {nlGetal(gewerkt, 1)} / {o.begrootManuren}
                  </div>
                  <div className="mt-1.5"><VoortgangBalk deel={gewerkt} totaal={o.begrootManuren} /></div>
                </div>
                <div className="rounded-lg p-3" style={{ background: C.beton }}>
                  <div className="text-xs font-semibold uppercase tracking-wide mb-1" style={{ color: C.grijs }}>Waarde</div>
                  <div className="text-lg font-bold" style={{ color: C.inkt, fontFamily: DISPLAY }}>€ {bedrag.toLocaleString("nl-NL")}</div>
                  <div className="text-xs mt-0.5" style={{ color: bedrag > o.begrootBedrag ? C.rood : C.grijs }}>
                    begroot € {o.begrootBedrag.toLocaleString("nl-NL")}
                  </div>
                </div>
                <div className="rounded-lg p-3" style={{ background: C.beton }}>
                  <div className="text-xs font-semibold uppercase tracking-wide mb-1" style={{ color: C.grijs }}>Werkbonnen</div>
                  <div className="text-lg font-bold" style={{ color: C.inkt, fontFamily: DISPLAY }}>{eigen.length}</div>
                  <div className="text-xs mt-0.5" style={{ color: C.grijs }}>
                    {eigen.filter((b) => ["getekend", "gefactureerd"].includes(b.status)).length} getekend
                  </div>
                </div>
              </div>

              <div className="text-xs font-semibold uppercase tracking-wide mb-2" style={{ color: C.grijs }}>Dagen</div>
              <div className="flex flex-col gap-1.5 mb-4">
                {eigen.map((b) => (
                  <div key={b.nr} className="rounded-lg border px-3 py-2 flex flex-wrap items-center gap-x-3 gap-y-1" style={{ borderColor: "#DDE1E4" }}>
                    <span className="text-xs font-bold" style={{ fontFamily: MONO, color: C.staal, minWidth: "7.5rem" }}>{b.dag}</span>
                    <span className="text-xs" style={{ fontFamily: MONO, color: C.grijs }}>{b.nr}</span>
                    <span className="text-xs flex-1" style={{ color: C.grijs, minWidth: "8rem" }}>{b.crew.length} man · {b.wagen}</span>
                    <span className="text-xs font-bold" style={{ color: C.inkt, fontFamily: MONO }}>
                      {b.seconden > 0 ? `${nlGetal(urenUit(b.seconden) * b.man, 1)} mu` : "—"}
                    </span>
                    <Chip status={b.status} />
                  </div>
                ))}
                {eigen.length === 0 && <div className="text-sm" style={{ color: C.grijs }}>Nog geen werkbonnen ingepland.</div>}
              </div>

              {/* Weekstaten */}
              {isMeerdaags(o) && weken.length > 0 && (
                <>
                  <div className="text-xs font-semibold uppercase tracking-wide mb-2" style={{ color: C.grijs }}>Weekstaten</div>
                  <div className="flex flex-col gap-2 mb-4">
                    {weken.map((w) => {
                      const inWeek = bonnenInWeek(bonnen, o.nr, w);
                      const gereed = inWeek.filter((b) => ["afgerond", "getekend", "gefactureerd"].includes(b.status));
                      const ws = weekstaatVan(o, w);
                      const mu = gereed.reduce((s, b) => s + urenUit(b.seconden) * b.man, 0);
                      return (
                        <div key={w} className="rounded-lg border p-3" style={{ borderColor: ws ? "#BFE2CE" : "#DDE1E4", background: ws ? "#F6FBF8" : "#fff" }}>
                          <div className="flex flex-wrap items-center gap-2 mb-1">
                            <span className="text-sm font-bold" style={{ color: C.inkt }}>Week {weeknummer(w)}</span>
                            <span className="text-xs" style={{ color: C.grijs }}>{labelDatum(w)} — {labelDatum(plusDagen(w, 4))}</span>
                            {ws ? <PlanChip kleur="groen">Getekend {ws.getekendOp}</PlanChip> : <PlanChip kleur="amber">{gereed.length}/{inWeek.length} dagen gereed</PlanChip>}
                            <span className="ml-auto text-sm font-bold" style={{ color: C.inkt, fontFamily: MONO }}>{nlGetal(mu, 1)} mu</span>
                          </div>
                          <div className="flex flex-wrap gap-2 mt-2">
                            {ws ? (
                              <button onClick={() => pdfDownload(maakWeekstaat(o, gereed, w, ws), `Weekstaat-${o.nr}-wk${weeknummer(w)}.pdf`)}
                                className="flex items-center gap-1.5 text-xs font-bold rounded-md px-3 py-2 text-white" style={{ background: C.staalDonker }}>
                                <Download size={13} /> Weekstaat (PDF)
                              </button>
                            ) : (
                              <>
                                <button disabled={gereed.length === 0}
                                  onClick={() => pdfDownload(maakWeekstaat(o, gereed, w, null), `Weekstaat-concept-${o.nr}.pdf`)}
                                  className="flex items-center gap-1.5 text-xs font-semibold rounded-md px-3 py-2 border"
                                  style={{ color: gereed.length ? C.staal : "#B4BAC1", borderColor: "#CDD3D9" }}>
                                  <FileText size={13} /> Concept bekijken
                                </button>
                                <span className="text-xs self-center" style={{ color: C.grijs }}>
                                  De ploeg laat de weekstaat op locatie tekenen.
                                </span>
                              </>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </>
              )}

              {/* Meerwerk */}
              <div className="flex items-center gap-2 mb-2">
                <span className="text-xs font-semibold uppercase tracking-wide" style={{ color: C.grijs }}>Meer- en minderwerk</span>
                <button onClick={() => setMwOpen(!mwOpen)} className="text-xs font-semibold rounded-md px-2.5 py-1 border" style={{ color: C.staal, borderColor: "#CDD3D9" }}>
                  <Plus size={11} className="inline" /> Toevoegen
                </button>
              </div>

              {mwOpen && (
                <div className="rounded-lg border p-3 mb-3" style={{ borderColor: C.oranje }}>
                  <Label verplicht>Omschrijving</Label>
                  <Tekstveld waarde={mw.omschrijving} zet={(v) => setMw({ ...mw, omschrijving: v })} plaats="Bijv. extra zuigwerk buiten de oorspronkelijke scope" />
                  <div className="grid sm:grid-cols-2 gap-x-4">
                    <div><Label>Manuren</Label><Tekstveld waarde={mw.manuren} zet={(v) => setMw({ ...mw, manuren: v })} type="number" /></div>
                    <div><Label>Bedrag (EUR)</Label><Tekstveld waarde={mw.bedrag} zet={(v) => setMw({ ...mw, bedrag: v })} type="number" /></div>
                  </div>
                  <button onClick={voegMeerwerkToe} className="text-sm font-bold rounded-md px-4 py-2 text-white" style={{ background: C.staalDonker }}>Vastleggen</button>
                </div>
              )}

              <div className="flex flex-col gap-2 mb-4">
                {(o.meerwerk || []).length === 0 && <div className="text-sm" style={{ color: C.grijs }}>Geen meerwerk vastgelegd.</div>}
                {(o.meerwerk || []).map((m) => (
                  <div key={m.id} className="rounded-lg border px-3 py-2.5" style={{ borderColor: m.akkoord ? "#BFE2CE" : "#EAD9A6", background: m.akkoord ? "#F6FBF8" : "#FBF7EA" }}>
                    <div className="flex flex-wrap items-center gap-2 mb-1">
                      <span className="text-xs font-bold" style={{ fontFamily: MONO, color: C.grijs }}>{m.id}</span>
                      <span className="text-sm font-semibold flex-1" style={{ color: C.inkt, minWidth: "10rem" }}>{m.omschrijving}</span>
                      <span className="text-sm font-bold" style={{ color: C.inkt, fontFamily: MONO }}>€ {m.bedrag.toLocaleString("nl-NL")}</span>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-xs" style={{ color: C.grijs }}>{nlGetal(m.manuren, 1)} manuren</span>
                      {m.akkoord ? (
                        <PlanChip kleur="groen">Akkoord — {m.akkoordDoor}</PlanChip>
                      ) : (
                        <button onClick={() => zetOpdracht({ ...o, meerwerk: o.meerwerk.map((x) => (x.id === m.id ? { ...x, akkoord: true, akkoordDoor: o.contact } : x)) })}
                          className="text-xs font-bold rounded-md px-3 py-1.5 text-white" style={{ background: C.groenDiep }}>
                          Akkoord van klant vastleggen
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>

              {(o.meerwerk || []).some((m) => !m.akkoord) && (
                <Hint>Meerwerk zonder akkoord factureert u niet. Laat het tekenen vóórdat het werk uitgevoerd wordt — dat is waar de marge weglekt.</Hint>
              )}

              {/* Facturatie op opdrachtniveau */}
              {status === "getekend" && (
                <div className="pt-3 border-t" style={{ borderColor: "#E6E9EB" }}>
                  <div className="flex flex-wrap gap-2 items-center">
                    <button onClick={() => factureerOpdracht(o.nr)} className="flex items-center gap-1.5 text-sm font-bold rounded-md px-4 py-2.5 text-white" style={{ background: C.oranjeDiep }}>
                      <Send size={15} /> Conceptfactuur gereedmaken
                    </button>
                    <button onClick={() => pdfDownload(maakVerzamelfactuur(o, eigen), `Verzamelfactuur-${o.nr}.pdf`)}
                      className="flex items-center gap-1.5 text-sm font-semibold rounded-md px-4 py-2.5 border" style={{ color: C.staal, borderColor: "#CDD3D9" }}>
                      <Receipt size={14} /> Concept bekijken (PDF)
                    </button>
                    <span className="text-xs" style={{ color: C.grijs }}>{eigen.length} bonnen op één factuur</span>
                  </div>
                </div>
              )}
              {status === "gefactureerd" && (
                <div className="pt-3 border-t flex flex-wrap gap-2 items-center" style={{ borderColor: "#E6E9EB" }}>
                  <div className="rounded-md px-3 py-2 text-sm flex items-center gap-2" style={{ background: "#E8F5EE", color: C.groenDiep }}>
                    <CheckCircle2 size={15} /> Conceptfactuur gemarkeerd; download de PDF voor verwerking in uw boekhouding.
                  </div>
                  <button onClick={() => pdfDownload(maakVerzamelfactuur(o, eigen), `Verzamelfactuur-${o.nr}.pdf`)}
                    className="flex items-center gap-1.5 text-sm font-semibold rounded-md px-4 py-2.5 border" style={{ color: C.staal, borderColor: "#CDD3D9" }}>
                    <Receipt size={14} /> Factuur (PDF)
                  </button>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

/* ---------- Materieel: overzicht én beheer ---------- */

function LeegMaterieel() {
  return {
    id: "M" + Math.random().toString(36).slice(2, 5).toUpperCase(),
    naam: "", soort: MATERIEEL_SOORTEN[0], kenteken: "", bouwjaar: 2026,
    dagtarief: 145, actief: true, planbaar: true, draaiuren: 0, onderhoudBij: 1000,
    keuringen: [{ naam: KEURING_SOORTEN[0], verlooptOp: plusDagen(VANDAAG_ISO, 365) }],
    onderhoud: [], meldingen: [],
  };
}

function MaterieelFormulier({ start, opslaan, annuleren }) {
  const [w, setW] = useState(start);
  const zet = (k, v) => setW((o) => ({ ...o, [k]: v }));

  const zetKeur = (i, veld, waarde) => zet("keuringen", w.keuringen.map((k, j) => (j === i ? { ...k, [veld]: waarde } : k)));
  const verleng = (i, jaren) => zet("keuringen", w.keuringen.map((k, j) => {
    if (j !== i) return k;
    const basis = k.verlooptOp > VANDAAG_ISO ? k.verlooptOp : VANDAAG_ISO;
    return { ...k, verlooptOp: plusDagen(basis, jaren * 365) };
  }));
  const nieuwKeur = () => zet("keuringen", [...w.keuringen, { naam: KEURING_SOORTEN[0], verlooptOp: plusDagen(VANDAAG_ISO, 365) }]);
  const wegKeur = (i) => zet("keuringen", w.keuringen.filter((_, j) => j !== i));

  const nieuwOnderhoud = () => zet("onderhoud", [...(w.onderhoud || []), { van: plusDagen(VANDAAG_ISO, 14), tot: plusDagen(VANDAAG_ISO, 15), reden: "Periodiek onderhoud" }]);
  const zetOnderhoud = (i, veld, waarde) => zet("onderhoud", w.onderhoud.map((o, j) => (j === i ? { ...o, [veld]: waarde } : o)));
  const wegOnderhoud = (i) => zet("onderhoud", w.onderhoud.filter((_, j) => j !== i));

  const zetMelding = (i, veld, waarde) => zet("meldingen", w.meldingen.map((m, j) => (j === i ? { ...m, [veld]: waarde } : m)));
  const wegMelding = (i) => zet("meldingen", w.meldingen.filter((_, j) => j !== i));

  const geldig = w.naam.trim().length > 0;

  return (
    <div className="bg-white rounded-lg border-2 p-4 mb-4" style={{ borderColor: C.oranje }}>
      <div className="flex items-center gap-2 mb-3">
        <Truck size={16} style={{ color: C.oranjeDiep }} />
        <span className="text-sm font-bold" style={{ color: C.inkt, fontFamily: DISPLAY }}>{start.naam ? `${start.naam} beheren` : "Nieuw materieel"}</span>
        {!w.actief && <PlanChip kleur="grijs">Buiten dienst</PlanChip>}
      </div>

      <div className="grid sm:grid-cols-2 gap-x-4">
        <div>
          <Label verplicht>Omschrijving</Label>
          <Tekstveld waarde={w.naam} zet={(v) => zet("naam", v)} plaats="Bijv. Vacuümwagen 33" />
        </div>
        <div>
          <Label>Soort</Label>
          <select value={w.soort} onChange={(e) => zet("soort", e.target.value)} className="w-full rounded-md border px-3 py-2 text-sm mb-4 bg-white" style={{ borderColor: "#CDD3D9", color: C.inkt }}>
            {MATERIEEL_SOORTEN.map((x) => <option key={x} value={x}>{x}</option>)}
          </select>
        </div>
        <div>
          <Label>Kenteken</Label>
          <Tekstveld waarde={w.kenteken} zet={(v) => zet("kenteken", v)} plaats="BX-42-JD of —" />
        </div>
        <div>
          <Label>Bouwjaar</Label>
          <Tekstveld waarde={w.bouwjaar} zet={(v) => zet("bouwjaar", v)} type="number" />
        </div>
        <div>
          <Label>Dagtarief (EUR)</Label>
          <Tekstveld waarde={w.dagtarief} zet={(v) => zet("dagtarief", Number(v))} type="number" />
        </div>
        <div>
          <Label>Draaiuren / onderhoud bij</Label>
          <div className="flex gap-2 mb-4">
            <input value={w.draaiuren} onChange={(e) => zet("draaiuren", Number(e.target.value))} type="number"
              className="w-full rounded-md border px-3 py-2 text-sm bg-white" style={{ borderColor: "#CDD3D9", color: C.inkt }} />
            <input value={w.onderhoudBij} onChange={(e) => zet("onderhoudBij", Number(e.target.value))} type="number"
              className="w-full rounded-md border px-3 py-2 text-sm bg-white" style={{ borderColor: "#CDD3D9", color: C.inkt }} />
          </div>
        </div>
      </div>

      <div className="flex flex-wrap gap-2 mb-4">
        <button onClick={() => zet("planbaar", !w.planbaar)} className="rounded-full border px-3 py-1.5 text-xs font-semibold"
          style={{ borderColor: w.planbaar ? C.staalDonker : "#CDD3D9", background: w.planbaar ? C.staalDonker : "#fff", color: w.planbaar ? "#fff" : C.grijs }}>
          {w.planbaar ? "✓ " : ""}Inzetbaar op het planbord
        </button>
        <span className="text-xs self-center" style={{ color: C.grijs }}>Zet uit voor verhuurunits die niet met een eigen ploeg meegaan.</span>
      </div>

      <Label>Keuringen</Label>
      <div className="flex flex-col gap-2 mb-2">
        {w.keuringen.length === 0 && <div className="text-xs" style={{ color: C.grijs }}>Geen keuringen vastgelegd.</div>}
        {w.keuringen.map((k, i) => {
          const verlopen = k.verlooptOp < VANDAAG_ISO;
          const bijna = !verlopen && dagenTot(VANDAAG_ISO, k.verlooptOp) <= 45;
          return (
            <div key={i} className="rounded-lg border p-2.5 flex flex-wrap items-center gap-2" style={{ borderColor: verlopen ? "#F0C4BF" : bijna ? "#EAD9A6" : "#DDE1E4" }}>
              <select value={k.naam} onChange={(e) => zetKeur(i, "naam", e.target.value)} className="rounded-md border px-2 py-1.5 text-xs bg-white" style={{ borderColor: "#CDD3D9", color: C.inkt }}>
                {KEURING_SOORTEN.map((x) => <option key={x} value={x}>{x}</option>)}
              </select>
              <input value={k.verlooptOp} onChange={(e) => zetKeur(i, "verlooptOp", e.target.value)}
                className="rounded-md border px-2 py-1.5 text-xs bg-white" style={{ borderColor: "#CDD3D9", color: C.inkt, width: "8rem", fontFamily: MONO }} />
              <span className="text-xs font-semibold" style={{ color: verlopen ? C.rood : bijna ? C.amber : C.groen }}>
                {verlopen ? `verlopen (${-dagenTot(VANDAAG_ISO, k.verlooptOp)} dgn)` : `nog ${dagenTot(VANDAAG_ISO, k.verlooptOp)} dagen`}
              </span>
              <div className="ml-auto flex gap-1">
                <button onClick={() => verleng(i, 1)} className="text-xs font-bold rounded px-2 py-1 border" style={{ color: C.groenDiep, borderColor: "#BFE2CE" }}>+1 jaar</button>
                <button onClick={() => wegKeur(i)} className="text-xs rounded px-2 py-1 border" style={{ color: C.rood, borderColor: "#F0C4BF" }}>×</button>
              </div>
            </div>
          );
        })}
      </div>
      <button onClick={nieuwKeur} className="flex items-center gap-1.5 text-xs font-semibold rounded-md px-3 py-2 border mb-4" style={{ color: C.staal, borderColor: "#CDD3D9" }}>
        <Plus size={13} /> Keuring toevoegen
      </button>

      <Label>Onderhoud en niet-beschikbaarheid</Label>
      <div className="flex flex-col gap-2 mb-2">
        {(w.onderhoud || []).length === 0 && <div className="text-xs" style={{ color: C.grijs }}>Geen onderhoud ingepland.</div>}
        {(w.onderhoud || []).map((o, i) => (
          <div key={i} className="rounded-lg border p-2.5 flex flex-wrap items-center gap-2" style={{ borderColor: "#DDE1E4" }}>
            <select value={o.reden} onChange={(e) => zetOnderhoud(i, "reden", e.target.value)} className="rounded-md border px-2 py-1.5 text-xs bg-white" style={{ borderColor: "#CDD3D9", color: C.inkt }}>
              {ONDERHOUD_REDENEN.map((x) => <option key={x} value={x}>{x}</option>)}
            </select>
            <span className="text-xs" style={{ color: C.grijs }}>van</span>
            <input value={o.van} onChange={(e) => zetOnderhoud(i, "van", e.target.value)} className="rounded-md border px-2 py-1.5 text-xs bg-white" style={{ borderColor: "#CDD3D9", color: C.inkt, width: "8rem", fontFamily: MONO }} />
            <span className="text-xs" style={{ color: C.grijs }}>t/m</span>
            <input value={o.tot} onChange={(e) => zetOnderhoud(i, "tot", e.target.value)} className="rounded-md border px-2 py-1.5 text-xs bg-white" style={{ borderColor: "#CDD3D9", color: C.inkt, width: "8rem", fontFamily: MONO }} />
            <span className="text-xs font-semibold" style={{ color: C.blauw }}>{dagenTussen(o.van, o.tot)} dagen</span>
            <button onClick={() => wegOnderhoud(i)} className="ml-auto text-xs rounded px-2 py-1 border" style={{ color: C.rood, borderColor: "#F0C4BF" }}>×</button>
          </div>
        ))}
      </div>
      <button onClick={nieuwOnderhoud} className="flex items-center gap-1.5 text-xs font-semibold rounded-md px-3 py-2 border mb-4" style={{ color: C.staal, borderColor: "#CDD3D9" }}>
        <Plus size={13} /> Onderhoudsvenster toevoegen
      </button>

      {(w.meldingen || []).length > 0 && (
        <>
          <Label>Storingsmeldingen</Label>
          <div className="flex flex-col gap-2 mb-4">
            {w.meldingen.map((m, i) => (
              <div key={i} className="rounded-lg border p-2.5" style={{ borderColor: m.open ? "#EAD9A6" : "#DDE1E4" }}>
                <div className="flex flex-wrap items-center gap-2 mb-1">
                  <span className="text-xs font-bold" style={{ fontFamily: MONO, color: C.grijs }}>{m.datum}</span>
                  <PlanChip kleur={m.open ? "amber" : "groen"}>{m.open ? "Open" : "Afgehandeld"}</PlanChip>
                  <button onClick={() => zetMelding(i, "blokkeert", !m.blokkeert)} className="text-xs font-semibold rounded px-2 py-1 border"
                    style={{ color: m.blokkeert ? C.rood : C.grijs, borderColor: m.blokkeert ? "#F0C4BF" : "#DDE1E4" }}>
                    {m.blokkeert ? "Blokkeert inzet" : "Blokkeert niet"}
                  </button>
                  <div className="ml-auto flex gap-1">
                    <button onClick={() => zetMelding(i, "open", !m.open)} className="text-xs font-semibold rounded px-2 py-1 border" style={{ color: C.groenDiep, borderColor: "#BFE2CE" }}>
                      {m.open ? "Afhandelen" : "Heropenen"}
                    </button>
                    <button onClick={() => wegMelding(i)} className="text-xs rounded px-2 py-1 border" style={{ color: C.rood, borderColor: "#F0C4BF" }}>×</button>
                  </div>
                </div>
                <div className="text-sm" style={{ color: C.inkt }}>{m.tekst}</div>
              </div>
            ))}
          </div>
        </>
      )}

      <Hint kleur="blauw">
        Een verlopen keuring of ingepland onderhoud maakt de wagen op die datum onselecteerbaar in de planning. Op papier beschikbaar is niet hetzelfde als mogen rijden.
      </Hint>

      <div className="flex flex-wrap gap-2">
        <button onClick={() => opslaan(w)} disabled={!geldig} className="flex items-center gap-1.5 text-sm font-bold rounded-md px-4 py-2.5 text-white"
          style={{ background: geldig ? C.staalDonker : "#B4BAC1", cursor: geldig ? "pointer" : "not-allowed" }}>
          <CheckCircle2 size={15} /> Opslaan
        </button>
        <button onClick={annuleren} className="text-sm font-semibold px-3" style={{ color: C.grijs }}>Annuleren</button>
        {start.naam && (
          <button onClick={() => opslaan({ ...w, actief: !w.actief })} className="ml-auto flex items-center gap-1.5 text-sm font-semibold rounded-md px-4 py-2.5 border"
            style={{ color: w.actief ? C.rood : C.groenDiep, borderColor: w.actief ? "#F0C4BF" : "#BFE2CE" }}>
            {w.actief ? <><XCircle size={15} /> Buiten dienst stellen</> : <><RotateCcw size={15} /> Weer in dienst</>}
          </button>
        )}
      </div>
      {!geldig && <div className="text-xs mt-2" style={{ color: C.grijs }}>Vul een omschrijving in.</div>}
    </div>
  );
}

function PlanMaterieel({ materieel, bezetting, weekStart, zetWeek, zetMaterieel }) {
  const [bewerk, setBewerk] = useState(null);
  const [toonUit, setToonUit] = useState(false);
  const dagen = weekDagen(weekStart);
  const zichtbaar = materieel.filter((w) => w.actief || toonUit);
  const actief = materieel.filter((w) => w.actief);

  const inzetVan = (id) => dagen.filter((d) => bezetting[`${id}-${d.id}`]).length;
  const openMeldingen = actief.reduce((s, w) => s + (w.meldingen || []).filter((m) => m.open).length, 0);
  const geblokkeerd = actief.filter((w) => !materieelInzetbaar(w, VANDAAG_ISO).kan);

  return (
    <div>
      <WeekBalk weekStart={weekStart} zet={zetWeek} />

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-5">
        <Kpi icoon={Truck} label="In dienst" waarde={actief.length} sub={`${actief.filter((w) => w.planbaar).length} inzetbaar op planbord`} />
        <Kpi icoon={BadgeCheck} label="Keuringen in orde" waarde={actief.filter((w) => keuringOp(w, VANDAAG_ISO).verlopen.length === 0 && keuringOp(w, VANDAAG_ISO).bijna.length === 0).length} sub="Ruim geldig" accent={C.groen} />
        <Kpi icoon={AlertTriangle} label="Aandacht" waarde={actief.filter((w) => keuringOp(w, VANDAAG_ISO).bijna.length > 0 || w.draaiuren >= w.onderhoudBij).length} sub="Keuring of onderhoud nadert" accent={C.amber} />
        <Kpi icoon={XCircle} label="Niet inzetbaar vandaag" waarde={geblokkeerd.length} sub={geblokkeerd.length ? geblokkeerd.map((w) => w.id).join(", ") : "Geen"} accent={C.rood} />
      </div>

      <div className="flex flex-wrap items-center gap-2 mb-3">
        <button onClick={() => setBewerk(LeegMaterieel())} className="flex items-center gap-1.5 text-sm font-bold rounded-md px-4 py-2 text-white" style={{ background: C.oranjeDiep }}>
          <Plus size={15} /> Nieuw materieel
        </button>
        <button onClick={() => setToonUit(!toonUit)} className="text-xs font-semibold rounded-md px-3 py-2 border bg-white" style={{ color: C.grijs, borderColor: "#DDE1E4" }}>
          {toonUit ? "Verberg buiten dienst" : "Toon ook buiten dienst"}
        </button>
        {openMeldingen > 0 && <PlanChip kleur="amber">{openMeldingen} open storingsmelding{openMeldingen > 1 ? "en" : ""}</PlanChip>}
      </div>

      {bewerk && (
        <MaterieelFormulier
          start={bewerk}
          annuleren={() => setBewerk(null)}
          opslaan={(w) => { zetMaterieel(w); setBewerk(null); }}
        />
      )}

      <SectieTitel>Wagenpark</SectieTitel>
      <div className="flex flex-col gap-2">
        {zichtbaar.map((w) => {
          const oordeel = materieelInzetbaar(w, VANDAAG_ISO);
          const { verlopen, bijna } = keuringOp(w, VANDAAG_ISO);
          const urenPct = Math.min(100, Math.round((w.draaiuren / w.onderhoudBij) * 100));
          const open = (w.meldingen || []).filter((m) => m.open);
          return (
            <div key={w.id} className="bg-white rounded-lg border p-4" style={{ borderColor: verlopen.length ? "#F0C4BF" : "#DDE1E4", opacity: w.actief ? 1 : 0.6 }}>
              <div className="flex flex-wrap items-center gap-2 mb-2">
                <TagPlaat code={w.id} size="sm" />
                <div className="flex-1" style={{ minWidth: "10rem" }}>
                  <div className="text-sm font-bold" style={{ color: C.inkt }}>{w.naam}</div>
                  <div className="text-xs" style={{ color: C.grijs }}>{w.soort} · {w.kenteken || "geen kenteken"} · bouwjaar {w.bouwjaar} · {eur(w.dagtarief, 0)} EUR/dag</div>
                </div>
                {!w.actief ? <PlanChip kleur="grijs">Buiten dienst</PlanChip>
                  : !oordeel.kan ? <PlanChip kleur="rood">{oordeel.reden}</PlanChip>
                    : oordeel.waarschuwing ? <PlanChip kleur="amber">{oordeel.waarschuwing}</PlanChip>
                      : <PlanChip kleur="groen">Inzetbaar</PlanChip>}
                {!w.planbaar && <PlanChip kleur="blauw">Verhuur</PlanChip>}
                <button onClick={() => setBewerk(w)} className="flex items-center gap-1.5 text-xs font-semibold rounded-md px-3 py-1.5 border" style={{ color: C.staal, borderColor: "#CDD3D9" }}>
                  <PenLine size={13} /> Beheren
                </button>
              </div>

              {w.planbaar && (
                <div className="flex gap-1 mb-2">
                  {dagen.map((d) => {
                    const bezet = bezetting[`${w.id}-${d.id}`];
                    const oor = materieelInzetbaar(w, d.id);
                    const dicht = d.man === 0;
                    return (
                      <span key={d.id} title={!oor.kan ? oor.reden : bezet ? bezet.titel : "Vrij"} className="flex-1 text-center text-xs font-semibold rounded py-1"
                        style={{
                          background: !oor.kan ? "#FBEAE8" : bezet ? C.staalDonker : dicht ? "#F7F8F8" : "#E8F5EE",
                          color: !oor.kan ? C.rood : bezet ? "#fff" : dicht ? "#C4CACF" : C.groenDiep,
                        }}>
                        {DAGNAMEN[dagIndex(d.id)]}
                      </span>
                    );
                  })}
                </div>
              )}

              <div className="flex flex-wrap items-center gap-x-5 gap-y-1 text-xs mb-1">
                {(w.keuringen || []).map((k) => {
                  const dgn = dagenTot(VANDAAG_ISO, k.verlooptOp);
                  return (
                    <span key={k.naam} className="flex items-center gap-1.5" style={{ color: dgn < 0 ? C.rood : dgn <= 45 ? C.amber : C.grijs }}>
                      <BadgeCheck size={12} /> {k.naam} — {dgn < 0 ? `verlopen ${labelDatum(k.verlooptOp)}` : `t/m ${labelDatum(k.verlooptOp)}`}
                    </span>
                  );
                })}
                {(w.keuringen || []).length === 0 && <span className="text-xs" style={{ color: C.grijs }}>Geen keuringen geregistreerd</span>}
              </div>

              <div className="flex flex-wrap items-center gap-2 mt-2">
                <span className="text-xs" style={{ color: C.grijs }}>Draaiuren {w.draaiuren.toLocaleString("nl-NL")} / {w.onderhoudBij.toLocaleString("nl-NL")}</span>
                <span className="rounded-full overflow-hidden inline-block" style={{ width: "90px", height: "6px", background: "#E6E9EB" }}>
                  <span className="block h-full rounded-full" style={{ width: `${urenPct}%`, background: urenPct >= 100 ? C.rood : urenPct > 85 ? C.amber : C.groen }} />
                </span>
                {w.planbaar
                  ? <PlanChip kleur={inzetVan(w.id) >= 4 ? "amber" : "grijs"}>{inzetVan(w.id)} van {dagen.length} dagen ingezet</PlanChip>
                  : <PlanChip kleur="grijs">{w.verhuurdagen || 0} verhuurdagen deze maand</PlanChip>}
              </div>

              {(w.onderhoud || []).length > 0 && (
                <div className="mt-2 text-xs font-semibold" style={{ color: C.blauw }}>
                  Gepland: {w.onderhoud.map((o) => `${o.reden} ${labelDatum(o.van)} — ${labelDatum(o.tot)}`).join(" · ")}
                </div>
              )}
              {open.length > 0 && (
                <div className="mt-2 rounded-md px-3 py-2 text-xs" style={{ background: "#FBF7EA", color: "#6E5309" }}>
                  <b>Open melding:</b> {open[0].tekst} ({open[0].datum})
                </div>
              )}
            </div>
          );
        })}
      </div>
      <div className="text-xs mt-3" style={{ color: C.grijs }}>
        Keuringen en onderhoud worden op de uitvoeringsdatum getoetst, net als de certificaten van de mensen. Een wagen die in oktober door de keuring moet, verdwijnt vanzelf uit de planning van november.
      </div>
    </div>
  );
}

/* ---------- Mensen: overzicht én beheer ---------- */

function LegeMedewerker() {
  return {
    id: "m" + Math.random().toString(36).slice(2, 6),
    naam: "", functie: "", actief: true,
    bevoegd: ["spuiter"],
    certificaten: [{ naam: "VCA Basis", verlooptOp: plusDagen(VANDAAG_ISO, 365) }],
    afwezigheden: [],
  };
}

function MedewerkerFormulier({ start, opslaan, annuleren }) {
  const [p, setP] = useState(start);
  const zet = (k, v) => setP((o) => ({ ...o, [k]: v }));

  const wisselBevoegd = (b) => zet("bevoegd", p.bevoegd.includes(b) ? p.bevoegd.filter((x) => x !== b) : [...p.bevoegd, b]);
  const zetCert = (i, veld, waarde) => zet("certificaten", p.certificaten.map((c, j) => (j === i ? { ...c, [veld]: waarde } : c)));
  const verlengCert = (i, jaren) => zet("certificaten", p.certificaten.map((c, j) => {
    if (j !== i) return c;
    const basis = c.verlooptOp > VANDAAG_ISO ? c.verlooptOp : VANDAAG_ISO;
    return { ...c, verlooptOp: plusDagen(basis, jaren * 365) };
  }));
  const nieuwCert = () => zet("certificaten", [...p.certificaten, { naam: CERT_SOORTEN[0], verlooptOp: plusDagen(VANDAAG_ISO, 365) }]);
  const wegCert = (i) => zet("certificaten", p.certificaten.filter((_, j) => j !== i));

  const nieuwAfwezig = () => zet("afwezigheden", [...(p.afwezigheden || []), { van: plusDagen(VANDAAG_ISO, 7), tot: plusDagen(VANDAAG_ISO, 11), reden: "Verlof" }]);
  const zetAfwezig = (i, veld, waarde) => zet("afwezigheden", p.afwezigheden.map((a, j) => (j === i ? { ...a, [veld]: waarde } : a)));
  const wegAfwezig = (i) => zet("afwezigheden", p.afwezigheden.filter((_, j) => j !== i));

  const geldig = p.naam.trim() && p.bevoegd.length > 0;

  return (
    <div className="bg-white rounded-lg border-2 p-4 mb-4" style={{ borderColor: C.oranje }}>
      <div className="flex items-center gap-2 mb-3">
        <HardHat size={16} style={{ color: C.oranjeDiep }} />
        <span className="text-sm font-bold" style={{ color: C.inkt, fontFamily: DISPLAY }}>{start.naam ? `${start.naam} bewerken` : "Nieuwe medewerker"}</span>
        {!p.actief && <PlanChip kleur="grijs">Uit dienst</PlanChip>}
      </div>

      <div className="grid sm:grid-cols-2 gap-x-4">
        <div>
          <Label verplicht>Naam</Label>
          <Tekstveld waarde={p.naam} zet={(v) => zet("naam", v)} plaats="Bijv. J. de Vries" />
        </div>
        <div>
          <Label>Functie</Label>
          <Tekstveld waarde={p.functie} zet={(v) => zet("functie", v)} plaats="Bijv. Machinist / mangatwacht" />
        </div>
      </div>

      <Label verplicht>Bevoegdheden</Label>
      <div className="flex flex-wrap gap-2 mb-4">
        {BEVOEGDHEDEN.map((b) => {
          const aan = p.bevoegd.includes(b);
          return (
            <button key={b} onClick={() => wisselBevoegd(b)} className="rounded-full border px-3 py-1.5 text-xs font-semibold"
              style={{ borderColor: aan ? C.staalDonker : "#CDD3D9", background: aan ? C.staalDonker : "#fff", color: aan ? "#fff" : C.grijs }}>
              {aan && "✓ "}{ROLNAAM[b]}
            </button>
          );
        })}
      </div>

      <Label>Certificaten</Label>
      <div className="flex flex-col gap-2 mb-2">
        {p.certificaten.map((c, i) => {
          const verlopen = c.verlooptOp < VANDAAG_ISO;
          const bijna = !verlopen && dagenTot(VANDAAG_ISO, c.verlooptOp) <= 45;
          return (
            <div key={i} className="rounded-lg border p-2.5 flex flex-wrap items-center gap-2" style={{ borderColor: verlopen ? "#F0C4BF" : bijna ? "#EAD9A6" : "#DDE1E4" }}>
              <select value={c.naam} onChange={(e) => zetCert(i, "naam", e.target.value)} className="rounded-md border px-2 py-1.5 text-xs bg-white" style={{ borderColor: "#CDD3D9", color: C.inkt }}>
                {CERT_SOORTEN.map((x) => <option key={x} value={x}>{x}</option>)}
              </select>
              <input value={c.verlooptOp} onChange={(e) => zetCert(i, "verlooptOp", e.target.value)}
                className="rounded-md border px-2 py-1.5 text-xs bg-white" style={{ borderColor: "#CDD3D9", color: C.inkt, width: "8rem", fontFamily: MONO }} />
              <span className="text-xs font-semibold" style={{ color: verlopen ? C.rood : bijna ? C.amber : C.groen }}>
                {verlopen ? `verlopen (${-dagenTot(VANDAAG_ISO, c.verlooptOp)} dgn geleden)` : `nog ${dagenTot(VANDAAG_ISO, c.verlooptOp)} dagen`}
              </span>
              <div className="ml-auto flex gap-1">
                <button onClick={() => verlengCert(i, 1)} className="text-xs font-bold rounded px-2 py-1 border" style={{ color: C.groenDiep, borderColor: "#BFE2CE" }}>+1 jaar</button>
                <button onClick={() => verlengCert(i, 3)} className="text-xs font-bold rounded px-2 py-1 border" style={{ color: C.groenDiep, borderColor: "#BFE2CE" }}>+3 jaar</button>
                <button onClick={() => wegCert(i)} className="text-xs rounded px-2 py-1 border" style={{ color: C.rood, borderColor: "#F0C4BF" }}>×</button>
              </div>
            </div>
          );
        })}
      </div>
      <button onClick={nieuwCert} className="flex items-center gap-1.5 text-xs font-semibold rounded-md px-3 py-2 border mb-4" style={{ color: C.staal, borderColor: "#CDD3D9" }}>
        <Plus size={13} /> Certificaat toevoegen
      </button>

      <Label>Afwezigheid</Label>
      <div className="flex flex-col gap-2 mb-2">
        {(p.afwezigheden || []).length === 0 && <div className="text-xs" style={{ color: C.grijs }}>Geen afwezigheid vastgelegd.</div>}
        {(p.afwezigheden || []).map((a, i) => (
          <div key={i} className="rounded-lg border p-2.5 flex flex-wrap items-center gap-2" style={{ borderColor: "#DDE1E4" }}>
            <select value={a.reden} onChange={(e) => zetAfwezig(i, "reden", e.target.value)} className="rounded-md border px-2 py-1.5 text-xs bg-white" style={{ borderColor: "#CDD3D9", color: C.inkt }}>
              {AFWEZIG_REDENEN.map((x) => <option key={x} value={x}>{x}</option>)}
            </select>
            <span className="text-xs" style={{ color: C.grijs }}>van</span>
            <input value={a.van} onChange={(e) => zetAfwezig(i, "van", e.target.value)} className="rounded-md border px-2 py-1.5 text-xs bg-white" style={{ borderColor: "#CDD3D9", color: C.inkt, width: "8rem", fontFamily: MONO }} />
            <span className="text-xs" style={{ color: C.grijs }}>t/m</span>
            <input value={a.tot} onChange={(e) => zetAfwezig(i, "tot", e.target.value)} className="rounded-md border px-2 py-1.5 text-xs bg-white" style={{ borderColor: "#CDD3D9", color: C.inkt, width: "8rem", fontFamily: MONO }} />
            <span className="text-xs font-semibold" style={{ color: C.blauw }}>{dagenTussen(a.van, a.tot)} dagen</span>
            <button onClick={() => wegAfwezig(i)} className="ml-auto text-xs rounded px-2 py-1 border" style={{ color: C.rood, borderColor: "#F0C4BF" }}>×</button>
          </div>
        ))}
      </div>
      <button onClick={nieuwAfwezig} className="flex items-center gap-1.5 text-xs font-semibold rounded-md px-3 py-2 border mb-4" style={{ color: C.staal, borderColor: "#CDD3D9" }}>
        <Plus size={13} /> Periode toevoegen
      </button>

      <Hint kleur="blauw">
        Wijzigingen werken direct door in de planning. Een certificaat dat op de uitvoeringsdatum verlopen is, maakt iemand niet inzetbaar — ook als het vandaag nog geldig is.
      </Hint>

      <div className="flex flex-wrap gap-2">
        <button onClick={() => opslaan(p)} disabled={!geldig} className="flex items-center gap-1.5 text-sm font-bold rounded-md px-4 py-2.5 text-white"
          style={{ background: geldig ? C.staalDonker : "#B4BAC1", cursor: geldig ? "pointer" : "not-allowed" }}>
          <CheckCircle2 size={15} /> Opslaan
        </button>
        <button onClick={annuleren} className="text-sm font-semibold px-3" style={{ color: C.grijs }}>Annuleren</button>
        {start.naam && (
          <button onClick={() => { zet("actief", !p.actief); opslaan({ ...p, actief: !p.actief }); }}
            className="ml-auto flex items-center gap-1.5 text-sm font-semibold rounded-md px-4 py-2.5 border"
            style={{ color: p.actief ? C.rood : C.groenDiep, borderColor: p.actief ? "#F0C4BF" : "#BFE2CE" }}>
            {p.actief ? <><XCircle size={15} /> Uit dienst melden</> : <><RotateCcw size={15} /> Weer in dienst</>}
          </button>
        )}
      </div>
      {!geldig && <div className="text-xs mt-2" style={{ color: C.grijs }}>Vul een naam in en kies minstens één bevoegdheid.</div>}
    </div>
  );
}

function PlanMensen({ medewerkers, bezetting, weekStart, zetWeek, zetMedewerker }) {
  const [bewerk, setBewerk] = useState(null);
  const [toonUitDienst, setToonUitDienst] = useState(false);
  const dagen = weekDagen(weekStart);
  const zichtbaar = medewerkers.filter((p) => p.actief || toonUitDienst);

  const inzetVan = (id) => dagen.filter((d) => ingezetOpDag(bezetting, d.id).has(id)).length;
  const actieve = medewerkers.filter((p) => p.actief);

  // Inzetbaarheidsmatrix: waar is de bezetting dun?
  const dekking = BEVOEGDHEDEN.map((b) => ({
    code: b,
    mensen: actieve.filter((p) => p.bevoegd.includes(b) && certOp(p, VANDAAG_ISO).verlopen.length === 0),
  }));

  return (
    <div>
      <WeekBalk weekStart={weekStart} zet={zetWeek} />

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-5">
        <Kpi icoon={Users} label="In dienst" waarde={actieve.length} sub={`${medewerkers.length - actieve.length} uit dienst`} />
        <Kpi icoon={BadgeCheck} label="Papieren in orde" waarde={actieve.filter((p) => certOp(p, VANDAAG_ISO).verlopen.length === 0 && certOp(p, VANDAAG_ISO).bijna.length === 0).length} sub="Ruim geldig" accent={C.groen} />
        <Kpi icoon={AlertTriangle} label="Verloopt binnen 45 dagen" waarde={actieve.filter((p) => certOp(p, VANDAAG_ISO).bijna.length > 0).length} sub="Verlenging inplannen" accent={C.amber} />
        <Kpi icoon={XCircle} label="Niet inzetbaar" waarde={actieve.filter((p) => certOp(p, VANDAAG_ISO).verlopen.length > 0).length} sub="Verlopen papieren" accent={C.rood} />
      </div>

      <div className="flex flex-wrap items-center gap-2 mb-3">
        <button onClick={() => setBewerk(LegeMedewerker())} className="flex items-center gap-1.5 text-sm font-bold rounded-md px-4 py-2 text-white" style={{ background: C.oranjeDiep }}>
          <Plus size={15} /> Nieuwe medewerker
        </button>
        <button onClick={() => setToonUitDienst(!toonUitDienst)} className="text-xs font-semibold rounded-md px-3 py-2 border bg-white" style={{ color: C.grijs, borderColor: "#DDE1E4" }}>
          {toonUitDienst ? "Verberg uit dienst" : "Toon ook uit dienst"}
        </button>
      </div>

      {bewerk && (
        <MedewerkerFormulier
          start={bewerk}
          annuleren={() => setBewerk(null)}
          opslaan={(p) => { zetMedewerker(p); setBewerk(null); }}
        />
      )}

      <SectieTitel>Bezetting en bevoegdheden</SectieTitel>
      <div className="flex flex-col gap-2">
        {zichtbaar.map((p) => {
          const ingepland = inzetVan(p.id);
          const { verlopen, bijna } = certOp(p, VANDAAG_ISO);
          const wegDezeWeek = dagen.filter((d) => afwezigOp(p, d.id));
          return (
            <div key={p.id} className="bg-white rounded-lg border p-4" style={{ borderColor: verlopen.length ? "#F0C4BF" : "#DDE1E4", opacity: p.actief ? 1 : 0.6 }}>
              <div className="flex flex-wrap items-center gap-2 mb-2">
                <div className="w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold text-white" style={{ background: C.staal }}>
                  {p.naam.split(" ").map((x) => x[0]).join("").slice(0, 2)}
                </div>
                <div className="flex-1" style={{ minWidth: "10rem" }}>
                  <div className="text-sm font-bold" style={{ color: C.inkt }}>{p.naam}</div>
                  <div className="text-xs" style={{ color: C.grijs }}>{p.functie || "—"}</div>
                </div>
                {!p.actief ? <PlanChip kleur="grijs">Uit dienst</PlanChip>
                  : verlopen.length ? <PlanChip kleur="rood">Niet inzetbaar</PlanChip>
                    : bijna.length ? <PlanChip kleur="amber">Certificaat verloopt</PlanChip>
                      : <PlanChip kleur="groen">Inzetbaar</PlanChip>}
                <PlanChip kleur={ingepland >= 4 ? "amber" : "grijs"}>{ingepland} van {dagen.length} dagen</PlanChip>
                <button onClick={() => setBewerk(p)} className="flex items-center gap-1.5 text-xs font-semibold rounded-md px-3 py-1.5 border" style={{ color: C.staal, borderColor: "#CDD3D9" }}>
                  <PenLine size={13} /> Beheren
                </button>
              </div>

              <div className="flex gap-1 mb-2">
                {dagen.map((d) => {
                  const bezig = ingezetOpDag(bezetting, d.id).has(p.id);
                  const weg = afwezigOp(p, d.id);
                  const dicht = d.man === 0;
                  return (
                    <span key={d.id} title={weg || (bezig ? "Ingepland" : "Beschikbaar")} className="flex-1 text-center text-xs font-semibold rounded py-1"
                      style={{
                        background: weg ? "#EAF1F6" : bezig ? C.staalDonker : dicht ? "#F7F8F8" : "#E8F5EE",
                        color: weg ? C.blauw : bezig ? "#fff" : dicht ? "#C4CACF" : C.groenDiep,
                      }}>
                      {DAGNAMEN[dagIndex(d.id)]}
                    </span>
                  );
                })}
              </div>

              <div className="flex flex-wrap gap-1.5 mb-2">
                {p.bevoegd.map((b) => <PlanChip key={b} kleur="blauw">{ROLNAAM[b] || b}</PlanChip>)}
              </div>

              <div className="flex flex-wrap gap-x-5 gap-y-1 text-xs">
                {p.certificaten.map((c) => {
                  const dgn = dagenTot(VANDAAG_ISO, c.verlooptOp);
                  return (
                    <span key={c.naam} className="flex items-center gap-1.5" style={{ color: dgn < 0 ? C.rood : dgn <= 45 ? C.amber : C.grijs }}>
                      <BadgeCheck size={12} /> {c.naam} — {dgn < 0 ? `verlopen ${labelDatum(c.verlooptOp)}` : `geldig t/m ${labelDatum(c.verlooptOp)}`}
                    </span>
                  );
                })}
              </div>

              {wegDezeWeek.length > 0 && (
                <div className="mt-2 text-xs font-semibold" style={{ color: C.blauw }}>
                  Afwezig deze week: {wegDezeWeek.map((d) => labelKort(d.id)).join(", ")} — {afwezigOp(p, wegDezeWeek[0].id)}
                </div>
              )}
            </div>
          );
        })}
      </div>

      <SectieTitel>Inzetbaarheid per rol</SectieTitel>
      <div className="bg-white rounded-lg border p-4" style={{ borderColor: "#DDE1E4" }}>
        {dekking.map((d) => {
          const dun = d.mensen.length <= 2;
          return (
            <div key={d.code} className="flex flex-wrap items-center gap-2 py-2 border-b last:border-0" style={{ borderColor: "#EEF0F2" }}>
              <span className="text-sm font-semibold" style={{ color: C.inkt, minWidth: "9rem" }}>{ROLNAAM[d.code]}</span>
              <span className="text-sm font-bold" style={{ color: dun ? C.amber : C.groen, fontFamily: MONO, minWidth: "2rem" }}>{d.mensen.length}</span>
              <div className="flex flex-wrap gap-1.5 flex-1">
                {d.mensen.map((p) => <PlanChip key={p.id} kleur="grijs">{p.naam}</PlanChip>)}
                {d.mensen.length === 0 && <span className="text-xs font-semibold" style={{ color: C.rood }}>Niemand inzetbaar</span>}
              </div>
              {dun && d.mensen.length > 0 && <PlanChip kleur="amber">Dun bezet</PlanChip>}
            </div>
          );
        })}
      </div>
      <div className="text-xs mt-3" style={{ color: C.grijs }}>
        Waar maar één of twee mensen bevoegd zijn, staat de planning stil bij ziekte of verlof. Dat is een opleidingsvraag, geen planningsvraag.
      </div>
    </div>
  );
}

function PlanFacturatie({ bonnen, factureer }) {
  const relevant = bonnen.filter((b) => !b.meerdaags && (["getekend", "gefactureerd", "uitvoering", "afgerond"].includes(b.status)));
  return (
    <div>
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-5">
        <Kpi icoon={Clock} label="Handtekening → factuur" waarde="6 uur" sub="Was gemiddeld 19 dagen" accent={C.groen} />
        <Kpi icoon={Receipt} label="Klaar om te versturen" waarde={bonnen.filter((b) => b.status === "getekend").length} sub="Getekende werkbonnen" />
        <Kpi icoon={PenLine} label="Nog in uitvoering" waarde={bonnen.filter((b) => b.status === "uitvoering").length} sub="Ploeg is bezig" accent={C.amber} />
        <Kpi icoon={FileText} label="Creditnota's dit jaar" waarde="0" sub="Foto's en handtekening als bewijs" accent={C.groen} />
      </div>
      <div className="flex flex-col gap-3">
        {relevant.map((b) => (
          <div key={b.nr} className="bg-white rounded-lg border p-4" style={{ borderColor: b.status === "uitvoering" ? "#EAD9A6" : "#DDE1E4" }}>
            <div className="flex flex-wrap items-center gap-2 mb-2">
              <TagPlaat code={b.asset} size="sm" />
              <span className="text-xs font-bold tracking-wider" style={{ fontFamily: MONO, color: C.grijs }}>{b.nr}</span>
              <span className="text-sm font-semibold" style={{ color: C.inkt }}>{b.titel}</span>
              <span className="ml-auto text-lg font-bold" style={{ color: C.inkt, fontFamily: DISPLAY }}>€ {bonBedrag(b).toLocaleString("nl-NL")}</span>
            </div>
            <div className="flex flex-wrap gap-x-5 gap-y-1 text-xs mb-3" style={{ color: C.grijs }}>
              <span>{b.klant}</span>
              <span className="flex items-center gap-1"><Clock size={12} /> {urenUit(b.seconden)} uur × {b.man} man</span>
              <span className="flex items-center gap-1"><Camera size={12} /> {b.fotosVoor + b.fotosNa} foto's</span>
              {b.getekendOp
                ? <span className="flex items-center gap-1" style={{ color: C.groen }}><PenLine size={12} /> Getekend {b.getekendOp} — {b.getekendDoor}</span>
                : <span className="flex items-center gap-1" style={{ color: C.amber }}><PenLine size={12} /> Nog niet getekend</span>}
              {b.toeslag && <span style={{ color: C.oranjeDiep }}>{b.toeslag} (+35%)</span>}
            </div>
            {["uitvoering", "afgerond"].includes(b.status) ? (
              <div className="rounded-md px-3 py-2 text-sm flex items-center gap-2" style={{ background: "#FBF7EA", color: "#6E5309" }}>
                <AlertTriangle size={15} /> {b.status === "afgerond" ? "Wacht op handtekening van de klant." : "Ploeg is nog bezig — factuur volgt automatisch na ondertekening."}
              </div>
            ) : b.status === "gefactureerd" ? (
              <div className="flex flex-wrap items-center gap-2">
                <div className="rounded-md px-3 py-2 text-sm flex items-center gap-2" style={{ background: "#E8F5EE", color: C.groenDiep }}>
                  <CheckCircle2 size={15} /> Conceptfactuur staat in SnelStart ter controle.
                </div>
                <button onClick={() => pdfDownload(maakFactuur(b), `Factuur-F-2026-${b.nr.slice(-4)}.pdf`)}
                  className="flex items-center gap-1.5 text-sm font-semibold rounded-md px-3 py-2 border" style={{ color: C.staal, borderColor: "#CDD3D9" }}>
                  <Receipt size={14} /> Factuur (PDF)
                </button>
                <button onClick={() => downloadOpleverrapport(b)}
                  className="flex items-center gap-1.5 text-sm font-semibold rounded-md px-3 py-2 border" style={{ color: C.staal, borderColor: "#CDD3D9" }}>
                  <FileText size={14} /> Rapport (PDF)
                </button>
              </div>
            ) : (
              <div className="flex flex-wrap gap-2">
                <button onClick={() => factureer(b.nr)} className="flex items-center gap-1.5 text-sm font-bold rounded-md px-4 py-2.5 text-white" style={{ background: C.oranjeDiep }}>
                  <Send size={15} /> Naar SnelStart
                </button>
                <button onClick={() => pdfDownload(maakFactuur(b), `Conceptfactuur-${b.nr}.pdf`)}
                  className="flex items-center gap-1.5 text-sm font-semibold rounded-md px-4 py-2.5 border" style={{ color: C.staal, borderColor: "#CDD3D9" }}>
                  <Receipt size={14} /> Conceptfactuur bekijken (PDF)
                </button>
                <button onClick={() => downloadOpleverrapport(b)}
                  className="flex items-center gap-1.5 text-sm font-semibold rounded-md px-4 py-2.5 border" style={{ color: C.staal, borderColor: "#CDD3D9" }}>
                  <FileText size={14} /> Rapport (PDF)
                </button>
              </div>
            )}
          </div>
        ))}
      </div>
      <div className="text-xs mt-3" style={{ color: C.grijs }}>Uren, materiaal en toeslagen komen rechtstreeks uit de werkbon-app. Niemand tikt iets over.</div>
    </div>
  );
}

/* ================= 4. WERKBON-APP ================= */

function Handtekening({ opGetekend, gezet }) {
  const ref = useRef(null);
  const tekent = useRef(false);
  const strokes = useRef([]);
  const huidige = useRef(null);
  const [leeg, setLeeg] = useState(true);

  useEffect(() => {
    const c = ref.current;
    if (!c) return;
    const ctx = c.getContext("2d");
    ctx.lineWidth = 3; ctx.lineCap = "round"; ctx.lineJoin = "round"; ctx.strokeStyle = "#1B2129";
  }, []);

  const punt = (e) => {
    const c = ref.current, r = c.getBoundingClientRect();
    return { x: (e.clientX - r.left) * (c.width / r.width), y: (e.clientY - r.top) * (c.height / r.height) };
  };
  const start = (e) => {
    if (gezet) return;
    e.preventDefault(); tekent.current = true;
    const ctx = ref.current.getContext("2d"); const p = punt(e);
    ctx.beginPath(); ctx.moveTo(p.x, p.y);
    huidige.current = [p];
    setLeeg(false);
  };
  const beweeg = (e) => {
    if (!tekent.current) return;
    e.preventDefault();
    const ctx = ref.current.getContext("2d"); const p = punt(e);
    ctx.lineTo(p.x, p.y); ctx.stroke();
    if (huidige.current) huidige.current.push(p);
  };
  const stop = () => {
    tekent.current = false;
    if (huidige.current && huidige.current.length > 1) strokes.current.push(huidige.current);
    huidige.current = null;
  };
  const wis = () => {
    const c = ref.current; c.getContext("2d").clearRect(0, 0, c.width, c.height);
    strokes.current = []; huidige.current = null; setLeeg(true);
  };

  return (
    <div>
      <div className="rounded-lg border-2 bg-white relative overflow-hidden" style={{ borderColor: gezet ? C.groen : "#CDD3D9" }}>
        <canvas ref={ref} width={640} height={220} onPointerDown={start} onPointerMove={beweeg} onPointerUp={stop} onPointerLeave={stop}
          className="w-full block" style={{ height: "150px", touchAction: "none", cursor: gezet ? "default" : "crosshair" }} />
        {leeg && <div className="absolute inset-0 flex items-center justify-center pointer-events-none"><span className="text-sm" style={{ color: "#B4BAC1" }}>Laat de klant hier tekenen</span></div>}
        <div className="absolute left-4 right-4" style={{ bottom: "26px", borderTop: "1px dashed #CDD3D9" }} />
      </div>
      <div className="flex gap-2 mt-2">
        <button onClick={wis} disabled={gezet} className="flex items-center gap-1.5 text-xs font-semibold rounded-md px-3 py-2 border"
          style={{ color: C.grijs, borderColor: "#CDD3D9", opacity: gezet ? 0.4 : 1 }}><RotateCcw size={13} /> Wissen</button>
        <button onClick={() => opGetekend(strokes.current.map((s) => s.slice()))} disabled={leeg || gezet} className="flex-1 text-sm font-bold rounded-md px-3 py-2 text-white"
          style={{ background: leeg || gezet ? "#B4BAC1" : C.groenDiep }}>{gezet ? "Getekend ✓" : "Handtekening vastleggen"}</button>
      </div>
    </div>
  );
}

function Balk({ terug, titel, sub, rechts }) {
  return (
    <div className="px-4 py-3 flex items-center gap-3 text-white" style={{ background: C.staalDonker }}>
      {terug && <button onClick={terug} className="p-1 rounded" style={{ minWidth: "32px" }}><ChevronLeft size={22} /></button>}
      <div className="flex-1 min-w-0">
        <div className="text-base font-bold leading-tight truncate" style={{ fontFamily: DISPLAY }}>{titel}</div>
        {sub && <div className="text-xs opacity-60 truncate">{sub}</div>}
      </div>
      {rechts}
    </div>
  );
}

function WerkbonApp({ bonnen, opdrachten, startBon, tekenBon, tekenWeekstaat, rondDagAf, gebruiker, syncStatus }) {
  const [bonNr, setBonNr] = useState(null);
  const [wsKeuze, setWsKeuze] = useState(null);   // { opdracht, weekStart, bonnen }
  const [scherm, setScherm] = useState("vandaag");
  const [gescand, setGescand] = useState(false);
  const [seconden, setSeconden] = useState(0);
  const [notitie, setNotitie] = useState("");
  const [fotosVoor, setFotosVoor] = useState(0);
  const [fotosNa, setFotosNa] = useState(0);
  const [fotoVoorUrls, setFotoVoorUrls] = useState([]);
  const [fotoNaUrls, setFotoNaUrls] = useState([]);
  const [materialen, setMaterialen] = useState({});

  const bon = bonnen.find((b) => b.nr === bonNr);
  const opdrachtVan = (b) => opdrachten.find((o) => o.nr === b?.opdrachtNr);
  const reset = () => { setBonNr(null); setWsKeuze(null); setScherm("vandaag"); setGescand(false); setSeconden(0); setNotitie(""); setFotosVoor(0); setFotosNa(0); setFotoVoorUrls([]); setFotoNaUrls([]); setMaterialen({}); };

  // Weekstaten die klaarstaan om te tekenen: meerdaagse opdrachten met afgeronde dagen
  const openWeekstaten = [];
  opdrachten.filter((o) => isMeerdaags(o)).forEach((o) => {
    const eigen = bonnenVan(bonnen, o.nr);
    const weken = [...new Set(eigen.map((b) => maandagVan(b.datum)))];
    weken.forEach((w) => {
      if (weekstaatVan(o, w)) return;
      const gereed = bonnenInWeek(bonnen, o.nr, w).filter((b) => b.status === "afgerond");
      if (gereed.length > 0) openWeekstaten.push({ opdracht: o, weekStart: w, bonnen: gereed });
    });
  });

  const voegFotoToe = async (soort, bestand) => {
    let url;
    try { url = await uploadFoto(bestand, { bon: bonNr, soort }); }
    catch (e) { alert(e.message); return; }
    if (soort === "voor") { setFotoVoorUrls((o) => [...o, url]); setFotosVoor((n) => n + 1); }
    else { setFotoNaUrls((o) => [...o, url]); setFotosNa((n) => n + 1); }
  };
  const staat = { seconden, notitie, fotosVoor, fotosNa, fotoVoorUrls, fotoNaUrls, voegFotoToe, materialen, zetFotosVoor: setFotosVoor, zetFotosNa: setFotosNa, zetMaterialen: setMaterialen };
  const teDoen = bonnen.filter((b) => ["gepland", "uitvoering"].includes(b.status));

  return (
    <div className="cw-werkbon-stage">
      <div className="cw-werkbon-intro">
        <span className="cw-kicker">Field operations</span>
        <h1>Werkbon-app</h1>
        <p>LMRA, uren, foto's en digitale handtekening — direct zichtbaar voor planning en klant.</p>
      </div>

      <div className="cw-werkbon-device">
        {scherm === "vandaag" && (
          <div>
            <Balk titel="Vandaag" sub={`${gebruiker?.naam || "Ploeg"} · ${labelKort(VANDAAG_ISO)}`} rechts={<Cloud size={18} className={syncStatus === "live" ? "opacity-60" : ""} style={{ color: syncStatus === "live" ? undefined : C.amber }} />} />
            <div className="p-4">
              <div className="text-xs font-semibold uppercase tracking-wide mb-3" style={{ color: C.grijs }}>Uw bonnen · {teDoen.length}</div>
              {teDoen.map((b) => (
                <button key={b.nr} onClick={() => { setBonNr(b.nr); setScherm("werkplan"); }} className="w-full text-left rounded-xl border-2 bg-white p-4 mb-3"
                  style={{ borderColor: b.status === "uitvoering" ? C.oranje : "#DDE1E4" }}>
                  <div className="flex items-center gap-2 mb-1.5">
                    <TagPlaat code={b.asset} size="sm" />
                    <span className="text-xs font-bold tracking-wider" style={{ fontFamily: MONO, color: C.grijs }}>{b.nr}</span>
                    <span className="ml-auto text-xs font-bold" style={{ color: C.inkt, fontFamily: MONO }}>{b.dag}</span>
                  </div>
                  <div className="text-base font-bold" style={{ color: C.inkt, fontFamily: DISPLAY }}>{b.titel}</div>
                  <div className="text-sm" style={{ color: C.grijs }}>{b.klant} · {b.locatie}</div>
                  <div className="flex items-center gap-2 mt-2.5">
                    <Chip status={b.status} />
                    {b.besloten && <span className="text-xs font-bold rounded-full px-2.5 py-1" style={{ background: "#FBF7EA", color: "#6E5309" }}>Besloten ruimte</span>}
                    <ChevronRight size={18} className="ml-auto" style={{ color: C.oranje }} />
                  </div>
                </button>
              ))}
              {teDoen.length === 0 && (
                <div className="rounded-xl border-2 border-dashed p-6 text-center text-sm" style={{ borderColor: "#DDE1E4", color: C.grijs }}>
                  Geen open bonnen. Laat planning er een inplannen.
                </div>
              )}

              {openWeekstaten.length > 0 && (
                <>
                  <div className="text-xs font-semibold uppercase tracking-wide mb-2 mt-5" style={{ color: C.grijs }}>Weekstaat laten tekenen</div>
                  {openWeekstaten.map((w) => {
                    const mu = w.bonnen.reduce((s2, b) => s2 + urenUit(b.seconden) * b.man, 0);
                    return (
                      <button key={w.opdracht.nr + w.weekStart} onClick={() => { setWsKeuze(w); setScherm("weekstaat"); }}
                        className="w-full text-left rounded-xl border-2 bg-white p-4 mb-3" style={{ borderColor: C.amber }}>
                        <div className="flex items-center gap-2 mb-1.5">
                          <TagPlaat code={w.opdracht.asset} size="sm" />
                          <span className="text-xs font-bold tracking-wider" style={{ fontFamily: MONO, color: C.grijs }}>{w.opdracht.nr}</span>
                          <span className="ml-auto text-xs font-bold" style={{ color: C.inkt, fontFamily: MONO }}>wk {weeknummer(w.weekStart)}</span>
                        </div>
                        <div className="text-base font-bold" style={{ color: C.inkt, fontFamily: DISPLAY }}>{w.opdracht.titel}</div>
                        <div className="text-sm" style={{ color: C.grijs }}>{w.bonnen.length} dagen gereed · {nlGetal(mu, 1)} manuren</div>
                        <div className="flex items-center gap-2 mt-2.5">
                          <span className="text-xs font-bold rounded-full px-2.5 py-1" style={{ background: "#FBF7EA", color: "#6E5309" }}>Klaar om te tekenen</span>
                          <ChevronRight size={18} className="ml-auto" style={{ color: C.oranje }} />
                        </div>
                      </button>
                    );
                  })}
                </>
              )}
              {teDoen.length === 0 && openWeekstaten.length === 0 && (
                <div className="rounded-xl border bg-white p-5 text-center text-sm" style={{ borderColor: "#DDE1E4", color: C.grijs }}>
                  <CheckCircle2 size={22} className="mx-auto mb-2" style={{ color: C.groen }} />Geen openstaande werkbonnen. Nieuwe opdrachten verschijnen hier zodra planning ze inplant.
                </div>
              )}
            </div>
          </div>
        )}

        {scherm === "werkplan" && bon && (
          <div>
            <Balk terug={reset} titel={bon.titel} sub={`${bon.nr} · ${bon.klant}`} />
            <div className="p-4">
              {!gescand ? (
                <div className="rounded-xl border-2 border-dashed p-6 text-center mb-4" style={{ borderColor: "#CDD3D9" }}>
                  <QrCode size={44} className="mx-auto mb-3" style={{ color: C.staal }} />
                  <div className="text-base font-bold mb-1" style={{ color: C.inkt, fontFamily: DISPLAY }}>Scan de tag op de installatie</div>
                  <p className="text-sm mb-4" style={{ color: C.grijs }}>Zo weten wij zeker dat u bij de juiste installatie staat.</p>
                  <GroteKnop icoon={QrCode} onClick={() => setGescand(true)}>QR-code scannen</GroteKnop>
                </div>
              ) : (
                <div className="rounded-lg px-3.5 py-3 mb-4 flex items-center gap-2.5" style={{ background: "#E8F5EE", color: C.groenDiep }}>
                  <CheckCircle2 size={18} /><div className="text-sm font-semibold">{bon.asset} bevestigd · {bon.locatie}</div>
                </div>
              )}
              <div className="rounded-xl bg-white border p-4 mb-3" style={{ borderColor: "#DDE1E4" }}>
                <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide mb-2.5" style={{ color: C.grijs }}><MapPin size={13} /> Opdracht</div>
                <div className="flex flex-col gap-1.5 text-sm" style={{ color: C.inkt }}>
                  <div><span style={{ color: C.grijs }}>Product: </span><b>{bon.product}</b></div>
                  <div><span style={{ color: C.grijs }}>Afvalstroom: </span><b style={{ color: C.groen }}>{bon.asn}</b></div>
                  <div><span style={{ color: C.grijs }}>Goedkeurder: </span>{bon.goedkeurder} · {bon.goedkeurderTel}</div>
                  <div><span style={{ color: C.grijs }}>Materieel: </span>{bon.wagen}</div>
                </div>
              </div>
              <div className="rounded-xl bg-white border p-4 mb-3" style={{ borderColor: "#DDE1E4" }}>
                <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide mb-2.5" style={{ color: C.grijs }}><Users size={13} /> Ploeg · {bon.crew.length} man</div>
                {bon.crew.map((c) => <div key={c} className="flex items-center gap-2 text-sm mb-1" style={{ color: C.inkt }}><HardHat size={14} style={{ color: C.grijs }} /> {c}</div>)}
              </div>
              <div className="rounded-xl bg-white border p-4 mb-4" style={{ borderColor: "#DDE1E4" }}>
                <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide mb-2.5" style={{ color: C.grijs }}><Truck size={13} /> Mee te nemen</div>
                {bon.middelen.map((m) => <div key={m} className="flex items-start gap-2 text-sm mb-1" style={{ color: C.inkt }}><CheckCircle2 size={14} className="mt-0.5 shrink-0" style={{ color: C.groen }} /> {m}</div>)}
              </div>
              <GroteKnop icoon={ShieldCheck} kleur="oranje" uit={!gescand} onClick={() => setScherm("lmra")}>Start LMRA</GroteKnop>
              {!gescand && <div className="text-xs text-center mt-2" style={{ color: C.grijs }}>Scan eerst de tag op de installatie.</div>}
            </div>
          </div>
        )}

        {scherm === "lmra" && bon && (
          <AppLmra bon={bon} terug={() => setScherm("werkplan")} stop={() => setScherm("stop")}
            verder={() => { startBon(bon.nr); setScherm("werk"); }} />
        )}

        {scherm === "stop" && bon && (
          <div>
            <div className="px-4 py-3 flex items-center gap-2.5 text-white" style={{ background: C.rood }}>
              <AlertTriangle size={20} /><div className="text-base font-bold" style={{ fontFamily: DISPLAY }}>STOP — niet starten</div>
            </div>
            <div className="p-4">
              <div className="rounded-xl border-2 p-4 mb-4" style={{ borderColor: C.rood, background: "#FBEAE8" }}>
                <div className="text-base font-bold mb-1.5" style={{ color: C.roodDiep, fontFamily: DISPLAY }}>Een verplicht LMRA-punt is niet in orde</div>
                <p className="text-sm" style={{ color: C.roodDiep }}>Begin niet aan het werk. Meld dit bij de wachtchef en bij uw eigen planning. De melding is vastgelegd op de bon — inclusief tijdstip.</p>
              </div>
              <div className="mb-2.5"><GroteKnop icoon={Phone} kleur="rood">Bel {bon.goedkeurder}</GroteKnop></div>
              <div className="mb-4"><GroteKnop icoon={Phone}>Bel eigen planning</GroteKnop></div>
              <button onClick={() => setScherm("lmra")} className="w-full text-sm font-semibold py-3" style={{ color: C.grijs }}>Terug naar de LMRA</button>
            </div>
          </div>
        )}

        {scherm === "werk" && bon && (
          <AppWerk bon={bon} staat={staat} seconden={seconden} zetSeconden={setSeconden} notitie={notitie} zetNotitie={setNotitie}
            terug={() => setScherm("lmra")} verder={() => setScherm("afronden")} />
        )}

        {scherm === "afronden" && bon && (
          <AppAfronden bon={bon} staat={staat} meerdaags={isMeerdaags(opdrachtVan(bon) || {})}
            terug={() => setScherm("werk")}
            verder={() => {
              if (isMeerdaags(opdrachtVan(bon) || {})) {
                rondDagAf(bon.nr, { seconden, notitie, fotosVoor, fotosNa, fotoVoorUrls, fotoNaUrls, materialen });
                setScherm("dagklaar");
              } else setScherm("tekenen");
            }} />
        )}

        {scherm === "dagklaar" && bon && (
          <AppDagKlaar bon={bon} opdracht={opdrachtVan(bon)} staat={staat} opnieuw={reset} />
        )}

        {scherm === "weekstaat" && wsKeuze && (
          <AppWeekstaat weekstaat={wsKeuze} terug={reset}
            verder={(handtekening, naam) => {
              tekenWeekstaat(wsKeuze.opdracht.nr, wsKeuze.weekStart, { handtekening, naam, bonNrs: wsKeuze.bonnen.map((b) => b.nr) });
              setScherm("weekklaar");
            }} />
        )}

        {scherm === "weekklaar" && wsKeuze && (
          <AppWeekKlaar weekstaat={wsKeuze} opnieuw={reset} />
        )}

        {scherm === "tekenen" && bon && (
          <AppTekenen bon={bon} terug={() => setScherm("afronden")}
            verder={(strokes, naam) => { tekenBon(bon.nr, { seconden, notitie, fotosVoor, fotosNa, fotoVoorUrls, fotoNaUrls, materialen, handtekening: strokes, getekendDoor: naam }); setScherm("klaar"); }} />
        )}

        {scherm === "klaar" && bon && (
          <AppKlaar bon={bon} staat={staat} syncStatus={syncStatus} opnieuw={reset} />
        )}
      </div>
    </div>
  );
}

function AppLmra({ bon, terug, verder, stop }) {
  const items = [...LMRA_BASIS, ...(bon.besloten ? LMRA_BESLOTEN : []), ...(bon.zichtlijnNee ? LMRA_ZICHT : [])];
  const [antw, setAntw] = useState({});
  const alles = items.every((i) => antw[i.id]);
  const geblokkeerd = items.some((i) => antw[i.id] === "nee" && i.blok);
  return (
    <div>
      <Balk terug={terug} titel="LMRA" sub="Laatste Minuut Risico Analyse" />
      <div className="p-4">
        <div className="rounded-lg px-3.5 py-3 mb-4 text-sm" style={{ background: "#FFF0E6", color: "#7A3E0E" }}>
          Loop dit samen door vóór u begint. Eén keer nee op een verplicht punt betekent: niet starten.
        </div>
        {items.map((i) => (
          <div key={i.id} className="rounded-xl bg-white border p-3.5 mb-2.5" style={{ borderColor: antw[i.id] === "nee" && i.blok ? C.rood : "#DDE1E4" }}>
            <div className="text-sm font-semibold mb-2.5" style={{ color: C.inkt }}>{i.vraag} {i.blok && <span style={{ color: C.oranje }}>*</span>}</div>
            <div className="flex gap-2">
              {[["ja", "Ja", C.groenDiep], ["nee", "Nee", C.rood]].map(([v, l, k]) => {
                const aan = antw[i.id] === v;
                return <button key={v} onClick={() => setAntw((o) => ({ ...o, [i.id]: v }))} className="flex-1 rounded-lg border-2 text-sm font-bold"
                  style={{ minHeight: "48px", borderColor: aan ? k : "#CDD3D9", background: aan ? k : "#fff", color: aan ? "#fff" : C.grijs }}>{l}</button>;
              })}
            </div>
          </div>
        ))}
        <div className="mt-4">
          {geblokkeerd
            ? <GroteKnop icoon={XCircle} kleur="rood" onClick={stop}>Werk niet starten</GroteKnop>
            : <GroteKnop icoon={CheckCircle2} kleur="groen" uit={!alles} onClick={verder}>LMRA akkoord — aan het werk</GroteKnop>}
          {!alles && !geblokkeerd && <div className="text-xs text-center mt-2" style={{ color: C.grijs }}>Beantwoord alle punten.</div>}
        </div>
      </div>
    </div>
  );
}

function AppWerk({ bon, staat, seconden, zetSeconden, notitie, zetNotitie, terug, verder }) {
  const [loopt, setLoopt] = useState(true);
  useEffect(() => {
    if (!loopt) return;
    const t = setInterval(() => zetSeconden((s) => s + 1), 1000);
    return () => clearInterval(t);
  }, [loopt, zetSeconden]);

  const wijzigMat = (naam, d) => staat.zetMaterialen((o) => ({ ...o, [naam]: Math.max(0, (o[naam] || 0) + d) }));

  return (
    <div>
      <Balk terug={terug} titel="Aan het werk" sub={`${bon.nr} · ${bon.asset}`} />
      <div className="p-4">
        <div className="rounded-xl p-4 mb-3 text-white text-center" style={{ background: C.staal }}>
          <div className="text-xs uppercase tracking-widest opacity-60 mb-1">Gewerkte tijd</div>
          <div className="text-4xl font-bold tracking-tight" style={{ fontFamily: MONO }}>{tijdFormat(seconden)}</div>
          <div className="text-xs opacity-60 mt-1">{bon.crew.length} man · {bon.wagen}</div>
          <button onClick={() => setLoopt(!loopt)} className="mt-3 inline-flex items-center gap-2 rounded-lg px-4 py-2.5 text-sm font-bold"
            style={{ background: loopt ? C.staalLijn : C.oranje, color: "#fff", minHeight: "44px" }}>
            {loopt ? <><Pause size={16} /> Pauze</> : <><Play size={16} /> Hervatten</>}
          </button>
        </div>

        <div className="rounded-xl bg-white border p-4 mb-3" style={{ borderColor: staat.fotosVoor > 0 ? "#DDE1E4" : C.oranje }}>
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide mb-2.5" style={{ color: C.grijs }}>
            <Camera size={13} /> Foto's vóór {staat.fotosVoor === 0 && <span style={{ color: C.oranje }}>· verplicht</span>}
          </div>
          {staat.fotosVoor > 0 && (
            <div className="grid grid-cols-3 gap-2 mb-2.5">
              {Array.from({ length: staat.fotosVoor }).map((_, i) => <FotoTegel key={i} label={`Vóór ${i + 1}`} src={staat.fotoVoorUrls[i]} />)}
            </div>
          )}
          <FotoKnop onFoto={(b) => staat.voegFotoToe("voor", b)} />
        </div>

        <div className="rounded-xl bg-white border p-4 mb-3" style={{ borderColor: "#DDE1E4" }}>
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide mb-2.5" style={{ color: C.grijs }}><Package size={13} /> Verbruikt materiaal</div>
          {MATERIAAL_OPTIES.map((m) => (
            <div key={m.naam} className="flex items-center gap-2 py-1.5">
              <span className="flex-1 text-sm" style={{ color: C.inkt }}>{m.naam}</span>
              <button onClick={() => wijzigMat(m.naam, -1)} className="rounded-lg border flex items-center justify-center" style={{ width: "40px", height: "40px", borderColor: "#CDD3D9", color: C.grijs }}><Minus size={16} /></button>
              <span className="text-sm font-bold text-center" style={{ width: "28px", color: C.inkt, fontFamily: MONO }}>{staat.materialen[m.naam] || 0}</span>
              <button onClick={() => wijzigMat(m.naam, 1)} className="rounded-lg border flex items-center justify-center" style={{ width: "40px", height: "40px", borderColor: "#CDD3D9", color: C.staal }}><Plus size={16} /></button>
            </div>
          ))}
        </div>

        <div className="rounded-xl bg-white border p-4 mb-4" style={{ borderColor: "#DDE1E4" }}>
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide mb-2" style={{ color: C.grijs }}><MessageSquare size={13} /> Opmerkingen voor de klant</div>
          <textarea value={notitie} onChange={(e) => zetNotitie(e.target.value)} rows={3} placeholder="Bijv. meer sediment dan verwacht…"
            className="w-full rounded-lg border px-3 py-2.5 text-sm" style={{ borderColor: "#CDD3D9", color: C.inkt }} />
        </div>

        <GroteKnop icoon={ChevronRight} kleur="oranje" uit={staat.fotosVoor === 0} onClick={verder}>Klaar met werk — afronden</GroteKnop>
        {staat.fotosVoor === 0 && <div className="text-xs text-center mt-2" style={{ color: C.grijs }}>Maak eerst minimaal één foto vóór het werk.</div>}
      </div>
    </div>
  );
}

function AppAfronden({ bon, staat, terug, verder, meerdaags }) {
  return (
    <div>
      <Balk terug={terug} titel="Oplevering" sub="Foto's na en controle" />
      <div className="p-4">
        <div className="rounded-xl bg-white border p-4 mb-3" style={{ borderColor: staat.fotosNa > 0 ? "#DDE1E4" : C.oranje }}>
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide mb-2.5" style={{ color: C.grijs }}>
            <Camera size={13} /> Foto's ná {staat.fotosNa === 0 && <span style={{ color: C.oranje }}>· verplicht</span>}
          </div>
          {staat.fotosNa > 0 && (
            <div className="grid grid-cols-3 gap-2 mb-2.5">
              {Array.from({ length: staat.fotosNa }).map((_, i) => <FotoTegel key={i} label={`Na ${i + 1}`} na src={staat.fotoNaUrls[i]} />)}
            </div>
          )}
          <FotoKnop onFoto={(b) => staat.voegFotoToe("na", b)} />
        </div>

        <div className="rounded-xl bg-white border p-4 mb-4" style={{ borderColor: "#DDE1E4" }}>
          <div className="text-xs font-semibold uppercase tracking-wide mb-2.5" style={{ color: C.grijs }}>Samenvatting</div>
          <div className="flex flex-col gap-2 text-sm">
            <div className="flex justify-between"><span style={{ color: C.grijs }}>Gewerkte tijd</span><b style={{ color: C.inkt, fontFamily: MONO }}>{tijdFormat(staat.seconden)}</b></div>
            <div className="flex justify-between"><span style={{ color: C.grijs }}>Ploeg</span><b style={{ color: C.inkt }}>{bon.crew.length} man</b></div>
            <div className="flex justify-between"><span style={{ color: C.grijs }}>Foto's</span><b style={{ color: C.inkt }}>{staat.fotosVoor} vóór · {staat.fotosNa} ná</b></div>
            <div className="flex justify-between"><span style={{ color: C.grijs }}>LMRA</span><b style={{ color: C.groen }}>Akkoord ✓</b></div>
            {Object.entries(staat.materialen).filter(([, v]) => v > 0).map(([k, v]) => (
              <div key={k} className="flex justify-between"><span style={{ color: C.grijs }}>{k}</span><b style={{ color: C.inkt }}>{v}</b></div>
            ))}
          </div>
          {staat.notitie && <div className="mt-3 pt-3 border-t text-sm" style={{ borderColor: "#E6E9EB", color: C.inkt }}><span style={{ color: C.grijs }}>Opmerking: </span>{staat.notitie}</div>}
        </div>

        {meerdaags && (
          <div className="rounded-lg px-3.5 py-3 mb-3 text-sm" style={{ background: "#EAF1F6", color: "#2C536E" }}>
            Meerdaagse opdracht: u rondt alleen deze dag af. De klant tekent aan het eind van de week één weekstaat.
          </div>
        )}
        <GroteKnop icoon={meerdaags ? CheckCircle2 : PenLine} kleur="oranje" uit={staat.fotosNa === 0} onClick={verder}>
          {meerdaags ? "Dag afronden" : "Naar handtekening klant"}
        </GroteKnop>
        {staat.fotosNa === 0 && <div className="text-xs text-center mt-2" style={{ color: C.grijs }}>Maak eerst minimaal één foto ná het werk.</div>}
      </div>
    </div>
  );
}

function AppTekenen({ bon, terug, verder }) {
  const [strokes, setStrokes] = useState(null);
  const [naam, setNaam] = useState(bon.goedkeurder);
  const gezet = strokes !== null;
  return (
    <div>
      <Balk terug={terug} titel="Handtekening klant" sub="Opleverrapport akkoord" />
      <div className="p-4">
        <div className="rounded-lg px-3.5 py-3 mb-4 text-sm" style={{ background: "#EAF1F6", color: "#2C536E" }}>
          Laat de klant het werk bekijken en hier tekenen. Daarmee is de oplevering rond en gaat het rapport direct naar het klantportaal.
        </div>
        <div className="text-xs font-semibold uppercase tracking-wide mb-1.5" style={{ color: C.grijs }}>Naam goedkeurder</div>
        <input value={naam} onChange={(e) => setNaam(e.target.value)} className="w-full rounded-lg border px-3 py-2.5 text-sm mb-4" style={{ borderColor: "#CDD3D9", color: C.inkt }} />
        <div className="text-xs font-semibold uppercase tracking-wide mb-1.5" style={{ color: C.grijs }}>Handtekening</div>
        <Handtekening opGetekend={(s) => setStrokes(s || [])} gezet={gezet} />
        <div className="mt-5">
          <GroteKnop icoon={Send} kleur="groen" uit={!gezet} onClick={() => verder(strokes, naam)}>Werkbon afsluiten</GroteKnop>
          {!gezet && <div className="text-xs text-center mt-2" style={{ color: C.grijs }}>Teken in het vak en leg de handtekening vast.</div>}
        </div>
      </div>
    </div>
  );
}

function AppDagKlaar({ bon, opdracht, staat, opnieuw }) {
  return (
    <div>
      <div className="px-4 py-3 flex items-center gap-2.5 text-white" style={{ background: C.staal }}>
        <CheckCircle2 size={20} /><div className="text-base font-bold" style={{ fontFamily: DISPLAY }}>Dag afgerond</div>
      </div>
      <div className="p-4">
        <div className="rounded-xl bg-white border p-4 mb-3" style={{ borderColor: "#DDE1E4" }}>
          <div className="flex items-center gap-2 mb-2">
            <TagPlaat code={bon.asset} size="sm" />
            <span className="text-xs font-bold tracking-wider" style={{ fontFamily: MONO, color: C.grijs }}>{bon.nr}</span>
            <span className="ml-auto text-xs font-bold" style={{ color: C.inkt, fontFamily: MONO }}>{bon.dag}</span>
          </div>
          <div className="text-base font-bold mb-0.5" style={{ color: C.inkt, fontFamily: DISPLAY }}>{bon.titel}</div>
          <div className="text-sm" style={{ color: C.grijs }}>
            {tijdFormat(staat.seconden)} · {bon.crew.length} man · {staat.fotosVoor + staat.fotosNa} foto's
          </div>
        </div>

        <div className="rounded-lg px-3.5 py-3 mb-4 text-sm" style={{ background: "#FBF7EA", color: "#6E5309" }}>
          <b>Meerdaagse opdracht.</b> Uren en foto's zijn vastgelegd. De klant tekent aan het eind van de week één weekstaat voor alle dagen samen — dat scheelt hem vijf handtekeningen.
        </div>

        {opdracht && (
          <div className="rounded-xl bg-white border p-4 mb-4" style={{ borderColor: "#DDE1E4" }}>
            <div className="text-xs font-semibold uppercase tracking-wide mb-2" style={{ color: C.grijs }}>Opdracht {opdracht.nr}</div>
            <div className="text-sm mb-1" style={{ color: C.inkt }}>{labelDatum(opdracht.van)} t/m {labelDatum(opdracht.tot)}</div>
            <div className="text-xs" style={{ color: C.grijs }}>De weekstaat verschijnt op het startscherm zodra u klaar bent voor ondertekening.</div>
          </div>
        )}

        <button onClick={opnieuw} className="w-full text-sm font-semibold py-4" style={{ color: C.grijs }}>Terug naar vandaag</button>
      </div>
    </div>
  );
}

function AppWeekstaat({ weekstaat, terug, verder }) {
  const { opdracht, weekStart, bonnen } = weekstaat;
  const [strokes, setStrokes] = useState(null);
  const [naam, setNaam] = useState(opdracht.contact);
  const gezet = strokes !== null;
  const totMu = bonnen.reduce((s, b) => s + urenUit(b.seconden) * b.man, 0);
  const totU = bonnen.reduce((s, b) => s + urenUit(b.seconden), 0);

  const matTotaal = {};
  bonnen.forEach((b) => Object.entries(b.materialen || {}).forEach(([k, v]) => { matTotaal[k] = (matTotaal[k] || 0) + v; }));

  return (
    <div>
      <Balk terug={terug} titel={`Weekstaat week ${weeknummer(weekStart)}`} sub={`${opdracht.nr} · ${opdracht.klant}`} />
      <div className="p-4">
        <div className="rounded-lg px-3.5 py-3 mb-4 text-sm" style={{ background: "#EAF1F6", color: "#2C536E" }}>
          Loop de week door met de opdrachtgever en laat één keer tekenen. Alle dagen hieronder worden daarmee opgeleverd.
        </div>

        <div className="rounded-xl bg-white border overflow-hidden mb-3" style={{ borderColor: "#DDE1E4" }}>
          <div className="px-3 py-2 flex text-xs font-semibold uppercase tracking-wide" style={{ background: C.beton, color: C.grijs }}>
            <span className="flex-1">Dag</span><span style={{ width: "3rem" }}>Man</span><span style={{ width: "3.5rem", textAlign: "right" }}>Manuren</span>
          </div>
          {bonnen.map((b) => (
            <div key={b.nr} className="px-3 py-2.5 border-t" style={{ borderColor: "#EEF0F2" }}>
              <div className="flex items-center">
                <span className="flex-1 text-sm font-semibold" style={{ color: C.inkt }}>{b.dag}</span>
                <span className="text-sm" style={{ width: "3rem", color: C.grijs, fontFamily: MONO }}>{b.man}</span>
                <span className="text-sm font-bold" style={{ width: "3.5rem", textAlign: "right", color: C.inkt, fontFamily: MONO }}>
                  {nlGetal(urenUit(b.seconden) * b.man, 1)}
                </span>
              </div>
              {b.notitie && <div className="text-xs mt-1" style={{ color: C.grijs }}>{b.notitie}</div>}
            </div>
          ))}
          <div className="px-3 py-2.5 flex items-center text-white" style={{ background: C.staalDonker }}>
            <span className="flex-1 text-sm font-bold">Totaal</span>
            <span className="text-sm" style={{ fontFamily: MONO }}>{nlGetal(totU, 1)} u</span>
            <span className="text-sm font-bold ml-3" style={{ fontFamily: MONO }}>{nlGetal(totMu, 1)} mu</span>
          </div>
        </div>

        {Object.keys(matTotaal).length > 0 && (
          <div className="rounded-xl bg-white border p-3.5 mb-3" style={{ borderColor: "#DDE1E4" }}>
            <div className="text-xs font-semibold uppercase tracking-wide mb-2" style={{ color: C.grijs }}>Verbruikt materiaal</div>
            {Object.entries(matTotaal).map(([k, v]) => (
              <div key={k} className="flex justify-between text-sm" style={{ color: C.inkt }}>
                <span>{k}</span><span style={{ fontFamily: MONO }}>{v}</span>
              </div>
            ))}
          </div>
        )}

        {(opdracht.meerwerk || []).filter((m) => m.akkoord).length > 0 && (
          <div className="rounded-xl border p-3.5 mb-3" style={{ borderColor: "#EAD9A6", background: "#FBF7EA" }}>
            <div className="text-xs font-semibold uppercase tracking-wide mb-2" style={{ color: "#6E5309" }}>Meerwerk met akkoord</div>
            {opdracht.meerwerk.filter((m) => m.akkoord).map((m) => (
              <div key={m.id} className="text-sm" style={{ color: "#6E5309" }}>{m.omschrijving} — {nlGetal(m.manuren, 1)} mu</div>
            ))}
          </div>
        )}

        <div className="text-xs font-semibold uppercase tracking-wide mb-1.5" style={{ color: C.grijs }}>Naam opdrachtgever</div>
        <input value={naam} onChange={(e) => setNaam(e.target.value)} className="w-full rounded-lg border px-3 py-2.5 text-sm mb-4" style={{ borderColor: "#CDD3D9", color: C.inkt }} />

        <div className="text-xs font-semibold uppercase tracking-wide mb-1.5" style={{ color: C.grijs }}>Handtekening</div>
        <Handtekening opGetekend={(x) => setStrokes(x || [])} gezet={gezet} />

        <div className="mt-5">
          <GroteKnop icoon={Send} kleur="groen" uit={!gezet} onClick={() => verder(strokes, naam)}>
            Weekstaat vastleggen — {bonnen.length} dagen
          </GroteKnop>
          {!gezet && <div className="text-xs text-center mt-2" style={{ color: C.grijs }}>Teken in het vak en leg de handtekening vast.</div>}
        </div>
      </div>
    </div>
  );
}

function AppWeekKlaar({ weekstaat, opnieuw }) {
  const { opdracht, weekStart, bonnen } = weekstaat;
  const totMu = bonnen.reduce((s, b) => s + urenUit(b.seconden) * b.man, 0);
  return (
    <div>
      <div className="px-4 py-3 flex items-center gap-2.5 text-white" style={{ background: C.groenDiep }}>
        <CheckCircle2 size={20} /><div className="text-base font-bold" style={{ fontFamily: DISPLAY }}>Weekstaat getekend</div>
      </div>
      <div className="p-4">
        <div className="rounded-xl bg-white border p-4 mb-3" style={{ borderColor: "#DDE1E4" }}>
          <div className="text-base font-bold mb-0.5" style={{ color: C.inkt, fontFamily: DISPLAY }}>{opdracht.titel}</div>
          <div className="text-sm" style={{ color: C.grijs }}>
            Week {weeknummer(weekStart)} · {bonnen.length} dagen · {nlGetal(totMu, 1)} manuren
          </div>
        </div>
        <div className="rounded-xl bg-white border p-4 mb-4" style={{ borderColor: "#DDE1E4" }}>
          <div className="text-xs font-semibold uppercase tracking-wide mb-3" style={{ color: C.grijs }}>Wat er automatisch gebeurt</div>
          {["Weekstaat als PDF in het klantportaal", `${bonnen.length} werkbonnen op status getekend`, "Uren klaar voor de verzamelfactuur"].map((t) => (
            <div key={t} className="flex items-start gap-2.5 mb-2">
              <CheckCircle2 size={16} className="mt-0.5 shrink-0" style={{ color: C.groen }} />
              <div className="text-sm flex-1" style={{ color: C.inkt }}>{t}</div>
            </div>
          ))}
        </div>
        <GroteKnop icoon={FileText} onClick={() => pdfDownload(maakWeekstaat(opdracht, bonnen, weekStart, { getekendDoor: opdracht.contact, getekendOp: "zojuist", handtekening: bonnen[0]?.handtekening }), `Weekstaat-${opdracht.nr}.pdf`)}>
          Weekstaat openen (PDF)
        </GroteKnop>
        <button onClick={opnieuw} className="w-full text-sm font-semibold py-4" style={{ color: C.grijs }}>Terug naar vandaag</button>
      </div>
    </div>
  );
}

function AppKlaar({ bon, staat, syncStatus, opnieuw }) {
  const gesynct = syncStatus !== "fout";
  return (
    <div>
      <div className="px-4 py-3 flex items-center gap-2.5 text-white" style={{ background: C.groenDiep }}>
        <CheckCircle2 size={20} /><div className="text-base font-bold" style={{ fontFamily: DISPLAY }}>Werkbon afgesloten</div>
      </div>
      <div className="p-4">
        <div className="rounded-xl bg-white border p-4 mb-3" style={{ borderColor: "#DDE1E4" }}>
          <div className="flex items-center gap-2 mb-2"><TagPlaat code={bon.asset} size="sm" /><span className="text-xs font-bold tracking-wider" style={{ fontFamily: MONO, color: C.grijs }}>{bon.nr}</span></div>
          <div className="text-base font-bold mb-0.5" style={{ color: C.inkt, fontFamily: DISPLAY }}>{bon.titel}</div>
          <div className="text-sm" style={{ color: C.grijs }}>{tijdFormat(staat.seconden)} · {bon.crew.length} man · {staat.fotosVoor + staat.fotosNa} foto's</div>
        </div>
        <div className="rounded-xl bg-white border p-4 mb-3" style={{ borderColor: "#DDE1E4" }}>
          <div className="text-xs font-semibold uppercase tracking-wide mb-3" style={{ color: C.grijs }}>Wat er automatisch gebeurt</div>
          {[{ t: "Opleverrapport als PDF gegenereerd", k: true, i: FileText },
          { t: `Zichtbaar in klantportaal bij ${bon.asset}`, k: true, i: ShieldCheck },
          { t: "Uren en materiaal naar facturatie", k: gesynct, i: Send }].map((r) => (
            <div key={r.t} className="flex items-start gap-2.5 mb-2">
              <r.i size={16} className="mt-0.5 shrink-0" style={{ color: r.k ? C.groen : C.amber }} />
              <div className="text-sm flex-1" style={{ color: C.inkt }}>{r.t}</div>
              {r.k ? <CheckCircle2 size={16} style={{ color: C.groen }} /> : <Clock size={16} style={{ color: C.amber }} />}
            </div>
          ))}
        </div>
        {!gesynct ? (
          <div className="rounded-lg border px-3.5 py-3 text-sm mb-3 flex items-start gap-2.5" style={{ background: "#FBEAE8", borderColor: "#F0C4BF", color: C.roodDiep }}>
            <AlertTriangle size={16} className="mt-0.5 shrink-0" />
            <div className="flex-1"><b>Niet opgeslagen.</b> De server was niet bereikbaar; controleer de verbinding en rond de werkbon opnieuw af.</div>
          </div>
        ) : (
          <div className="rounded-lg px-3.5 py-3 text-sm mb-3 flex items-center gap-2.5" style={{ background: "#E8F5EE", color: C.groenDiep }}>
            <Cloud size={16} /> Opgeslagen — planning ziet de bon direct en kan factureren.
          </div>
        )}
        <GroteKnop icoon={FileText} onClick={() => downloadOpleverrapport(bon)}>Opleverrapport openen (PDF)</GroteKnop>
        <button onClick={opnieuw} className="w-full text-sm font-semibold py-4" style={{ color: C.grijs }}>Terug naar vandaag</button>
      </div>
    </div>
  );
}

/* ================= 5. KLANTPORTAAL ================= */

function Portaal({ klant, klanten = [], kiesKlant, bonnen, opdrachten, aanvragen = [], terug, gebruiker, zetKlant, nieuweAanvraag }) {
  const [pagina, setPagina] = useState("dashboard");
  const [assetOpen, setAssetOpen] = useState(false);
  const [bonOpen, setBonOpen] = useState(null);
  const nav = [["dashboard", "Dashboard", Activity], ["aanvragen", "Aanvragen", Inbox], ["opdrachten", "Opdrachten", Briefcase], ["installaties", "Installaties", Factory], ["werkbonnen", "Werkbonnen", ClipboardCheck], ["paspoort", "Fabriekspaspoort", ShieldCheck], ["facturen", "Facturen", Receipt]];
  if (!klant) return <main className="cw-page"><div className="kb-leeg groot">Dit account is nog niet gekoppeld aan een bedrijf in het klantenbestand. Neem contact op met Industrie Service.</div></main>;
  const van = (x) => klantMatch(x.klant, klant);
  const klantBonnen = bonnen.filter(van);
  const klantOpdrachten = opdrachten.filter(van);
  const klantAanvragen = aanvragen.filter(van);
  const score = paspoortScore(klant);
  const isKlant = gebruiker?.rol === "klant";

  return (
    <div className="pt-portaal">
      <aside className="pt-side">
        <div className="pt-side-kop">
          <span className="kb-logo" style={{ background: klant.kleur || C.groen }}>{klant.naam.replace(/[^A-Za-z ]/g, "").split(" ").filter(Boolean).map((w) => w[0]).join("").slice(0, 2)}</span>
          <div><b>{klant.naam}</b><small>{klant.locatie || "Klantportaal"}</small></div>
        </div>
        {!isKlant && kiesKlant && (
          <label className="pt-wissel"><span>Bekijk portaal als</span>
            <select value={klant.id} onChange={(e) => { kiesKlant(e.target.value); setAssetOpen(false); }}>{klanten.map((k) => <option key={k.id} value={k.id}>{k.naam}</option>)}</select>
          </label>
        )}
        <nav className="pt-nav" aria-label="Klantportaal">
          {nav.map(([id, label, I]) => (
            <button key={id} onClick={() => { setPagina(id); setAssetOpen(false); }} className={pagina === id ? "on" : ""} aria-current={pagina === id ? "page" : undefined}>
              <I size={16} /> {label}
              {id === "paspoort" && <em className={score.pct >= 80 ? "ok" : "let"}>{score.pct}%</em>}
              {id === "aanvragen" && klantAanvragen.filter((a) => a.status === "nieuw").length > 0 && <em className="let">{klantAanvragen.filter((a) => a.status === "nieuw").length}</em>}
            </button>
          ))}
        </nav>
        <div className="pt-side-voet">
          <button className="cw-btn-primary" onClick={() => nieuweAanvraag("gepland")}><Plus size={15} /> Nieuwe aanvraag</button>
          <a href="tel:0596634951" className="pt-spoed"><Phone size={14} /> Spoed 24/7 · 0596 634 951</a>
          {terug && <button onClick={terug} className="pt-link">Naar de website</button>}
        </div>
      </aside>

      <div className="pt-main">
        <div className="pt-mobiel-nav">
          {nav.map(([id, label]) => (
            <button key={id} onClick={() => { setPagina(id); setAssetOpen(false); }} className={pagina === id ? "on" : ""}>{label}</button>
          ))}
        </div>
        <main className="pt-inhoud">
          <div className="pt-kop">
            <div>
              <div className="cw-kicker">Klantportaal · {klant.naam}</div>
              <h1>{assetOpen ? "Installatie TK-101" : nav.find(([id]) => id === pagina)?.[1]}</h1>
            </div>
            <button className="cw-btn-primary pt-kop-actie" onClick={() => nieuweAanvraag("spoed")} style={{ background: C.rood }}><AlertTriangle size={15} /> Spoedmelding</button>
          </div>
          {pagina === "dashboard" && <PortDashboard klant={klant} aanvragen={klantAanvragen} bonnen={klantBonnen} openAsset={() => { setPagina("installaties"); setAssetOpen(true); }} openBon={setBonOpen} naarPaspoort={() => setPagina("paspoort")} />}
          {pagina === "aanvragen" && <PortAanvragen aanvragen={klantAanvragen} nieuweAanvraag={nieuweAanvraag} />}
          {pagina === "opdrachten" && <PortOpdrachten opdrachten={klantOpdrachten} bonnen={klantBonnen} openBon={setBonOpen} />}
          {pagina === "installaties" && !assetOpen && <PortInstallaties installaties={klant.installaties || []} openAsset={() => setAssetOpen(true)} />}
          {pagina === "installaties" && assetOpen && <PortAsset bonnen={klantBonnen} terug={() => setAssetOpen(false)} openBon={setBonOpen} />}
          {pagina === "werkbonnen" && <PortWerkbonnen bonnen={klantBonnen} openBon={setBonOpen} />}
          {pagina === "paspoort" && <PortPaspoort klant={klant} opslaan={zetKlant} />}
          {pagina === "facturen" && <PortFacturen bonnen={klantBonnen} />}
        </main>
      </div>

      {bonOpen && <PortBonModal bon={bonnen.find((b) => b.nr === bonOpen)} sluit={() => setBonOpen(null)} />}
    </div>
  );
}

const AANVRAAG_STATUS = { nieuw: ["Ontvangen", C.amber], ingepland: ["Ingepland", C.blauw], afgewezen: ["Afgewezen", C.rood], contact: ["Wij nemen contact op", C.blauw] };
function PortAanvragen({ aanvragen, nieuweAanvraag }) {
  return (
    <div>
      <p className="text-sm mb-4" style={{ color: C.grijs }}>Alle aanvragen die u of uw collega's hebben ingediend, met de actuele status bij onze planning.</p>
      {aanvragen.length === 0 && (
        <div className="kb-leeg groot">Nog geen aanvragen. <button className="underline font-semibold" onClick={() => nieuweAanvraag("gepland")}>Dien uw eerste aanvraag in</button>.</div>
      )}
      <div className="flex flex-col gap-2">
        {aanvragen.map((a) => {
          const [label, kleur] = AANVRAAG_STATUS[a.status] || [a.status, C.grijs];
          return (
            <div key={a.nr} className="bg-white border rounded-xl px-4 py-3 flex flex-wrap items-center gap-x-4 gap-y-1.5" style={{ borderColor: "#E5E9E9" }}>
              <span className="text-xs font-bold tracking-wider" style={{ fontFamily: MONO, color: a.type === "spoed" ? C.rood : C.staal }}>{a.nr}</span>
              <div className="flex-1" style={{ minWidth: "12rem" }}>
                <div className="text-sm font-semibold" style={{ color: C.inkt }}>{a.titel}</div>
                <div className="text-xs" style={{ color: C.grijs }}>{[a.locatie, a.datumWens && `wens: ${a.datumWens}`, a.contact].filter(Boolean).join(" · ")}</div>
              </div>
              <span className="inline-flex items-center gap-1.5 text-xs font-bold rounded-full px-2.5 py-1" style={{ color: kleur, background: `${kleur}17` }}><span className="w-1.5 h-1.5 rounded-full" style={{ background: kleur }} /> {label}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function PortDashboard({ klant, aanvragen = [], bonnen, openAsset, openBon, naarPaspoort }) {
  const lopend = bonnen.filter((b) => b.status === "uitvoering");
  const gepland = bonnen.filter((b) => b.status === "gepland" && b.datum && b.datum >= VANDAAG_ISO).sort((a, b) => a.datum.localeCompare(b.datum));
  const score = paspoortScore(klant);
  const heeftTk = (klant?.installaties || []).some((a) => a.id === "TK-101");
  return (
    <div>
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <Kpi icoon={Activity} label="Lopende werkzaamheden" waarde={lopend.length} sub={lopend[0] ? lopend[0].asset : "Geen actief werk"} />
        <Kpi icoon={Users} label="Monteurs op uw terrein" waarde={lopend.reduce((s, b) => s + b.crew.length, 0)} sub="Nu aanwezig" />
        <Kpi icoon={Inbox} label="Open aanvragen" waarde={aanvragen.filter((a) => a.status === "nieuw").length} sub={`${aanvragen.length} in totaal`} accent={C.amber} />
        <Kpi icoon={CalendarDays} label="Volgende inzet" waarde={gepland[0] ? labelKort(gepland[0].datum) : "—"} sub={gepland[0] ? `${gepland[0].asset} · ${gepland[0].titel}` : "Niets gepland"} accent={C.blauw} />
      </div>

      {score.pct < 100 && (
        <button onClick={naarPaspoort} className="w-full text-left mt-4 rounded-xl border p-4 flex items-center gap-4 bg-white" style={{ borderColor: score.pct >= 80 ? "#CBE6D6" : "#F2E0AD" }}>
          <ShieldCheck size={22} style={{ color: score.pct >= 80 ? C.groen : C.amber, flexShrink: 0 }} />
          <div className="flex-1"><div className="text-sm font-bold" style={{ color: C.inkt }}>Fabriekspaspoort {score.pct}% compleet</div>
            <div className="text-xs" style={{ color: C.grijs }}>Nog aanvullen: {score.ontbreekt.slice(0, 4).join(", ")}{score.ontbreekt.length > 4 ? "…" : ""}. Een compleet paspoort betekent snellere inzet bij spoed.</div></div>
          <ChevronRight size={18} style={{ color: C.grijs }} />
        </button>
      )}

      {lopend.length > 0 && (
        <>
          <SectieTitel>Nu op uw terrein</SectieTitel>
          {lopend.map((b) => (
            <div key={b.nr} className="bg-white border rounded-lg p-4 mb-2" style={{ borderColor: "#DDE1E4" }}>
              <div className="flex flex-wrap items-center gap-3 mb-3">
                <span className="relative flex h-2.5 w-2.5">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full opacity-60" style={{ background: C.oranje }} />
                  <span className="relative inline-flex rounded-full h-2.5 w-2.5" style={{ background: C.oranje }} />
                </span>
                <span className="text-sm font-semibold" style={{ color: C.inkt }}>{b.nr} · {b.titel}</span>
                <TagPlaat code={b.asset} size="sm" /><Chip status={b.status} />
              </div>
              <div className="grid sm:grid-cols-3 gap-3 text-sm" style={{ color: C.grijs }}>
                <div className="flex items-center gap-2"><HardHat size={15} /> {b.crew.length} man ter plaatse</div>
                <div className="flex items-center gap-2"><ClipboardCheck size={15} style={{ color: C.groen }} /> LMRA afgerond</div>
                <div className="flex items-center gap-2"><Truck size={15} /> {b.wagen}</div>
              </div>
              <button onClick={() => openBon(b.nr)} className="mt-3 text-xs font-semibold rounded-md px-3 py-1.5 text-white" style={{ background: C.staalDonker }}>Bekijk werkbon</button>
            </div>
          ))}
        </>
      )}

      <SectieTitel>Recente werkbonnen</SectieTitel>
      <div className="flex flex-col gap-2">
        {bonnen.slice(0, 5).map((b) => (
          <button key={b.nr} onClick={() => openBon(b.nr)} className="text-left bg-white border rounded-lg px-4 py-3 flex flex-wrap items-center gap-x-4 gap-y-1.5" style={{ borderColor: "#DDE1E4" }}>
            <span className="text-xs font-bold tracking-wider" style={{ fontFamily: MONO, color: C.staal }}>{b.nr}</span>
            <span className="text-sm font-medium flex-1" style={{ color: C.inkt, minWidth: "10rem" }}>{b.titel}</span>
            <span className="text-xs" style={{ color: C.grijs }}>{b.dag}</span>
            <Chip status={b.status} />
          </button>
        ))}
      </div>

      {bonnen.length === 0 && <div className="kb-leeg groot">Nog geen werkbonnen voor {klant?.naam}</div>}
      {heeftTk && (
        <div className="mt-4 rounded-lg p-4 text-sm border" style={{ background: "#FFF8E6", borderColor: "#F2E0AD", color: "#7A5A08" }}>
          <div className="flex items-center gap-2 font-semibold mb-1"><Gauge size={15} /> Advies beschikbaar</div>
          TK-101 vervuilt sneller dan gepland. <button onClick={openAsset} className="underline font-semibold">Bekijk analyse →</button>
        </div>
      )}
    </div>
  );
}

function PortOpdrachten({ opdrachten, bonnen, openBon }) {
  return (
    <div>
      <SectieTitel>Uw opdrachten</SectieTitel>
      <p className="text-sm mb-4" style={{ color: C.grijs, marginTop: "-0.5rem" }}>
        Meerdaags werk staat hier als één opdracht met alle werkdagen eronder. Per week tekent u één weekstaat in plaats van elke dag apart.
      </p>
      <div className="flex flex-col gap-3">
        {opdrachten.map((o) => {
          const eigen = bonnenVan(bonnen, o.nr).sort((a, b) => a.datum.localeCompare(b.datum));
          const uren = opdrachtManuren(bonnen, o.nr);
          const st = opdrachtStatus(bonnen, o);
          const klaar = eigen.filter((b) => ["getekend", "gefactureerd"].includes(b.status)).length;
          const label = { gepland: "Gepland", lopend: "In uitvoering", getekend: "Opgeleverd", gefactureerd: "Gefactureerd" }[st];
          const kleur = { gepland: C.blauw, lopend: C.oranje, getekend: C.groen, gefactureerd: C.grijs }[st];
          return (
            <div key={o.nr} className="bg-white border rounded-lg p-4" style={{ borderColor: "#DDE1E4" }}>
              <div className="flex flex-wrap items-center gap-2 mb-1">
                <TagPlaat code={o.asset} size="sm" />
                <span className="text-xs font-bold tracking-wider" style={{ fontFamily: MONO, color: C.grijs }}>{o.nr}</span>
                <span className="text-sm font-bold flex-1" style={{ color: C.inkt, minWidth: "11rem" }}>{o.titel}</span>
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold" style={{ color: kleur }}>
                  <span className="w-2 h-2 rounded-full" style={{ background: kleur }} /> {label}
                </span>
              </div>
              <div className="text-xs mb-2.5" style={{ color: C.grijs }}>
                {labelDatum(o.van)}{isMeerdaags(o) ? ` t/m ${labelDatum(o.tot)} · ${werkdagenIn(o.van, o.tot).length} werkdagen` : ""}
              </div>

              {isMeerdaags(o) && (
                <div className="mb-3">
                  <div className="flex justify-between text-xs mb-1">
                    <span style={{ color: C.grijs }}>Voortgang</span>
                    <span className="font-bold" style={{ color: C.inkt }}>{klaar} van {eigen.length} dagen opgeleverd</span>
                  </div>
                  <VoortgangBalk deel={klaar} totaal={eigen.length} />
                </div>
              )}

              <div className="flex flex-wrap gap-1.5 mb-3">
                {eigen.map((b) => (
                  <button key={b.nr} onClick={() => openBon(b.nr)} className="rounded-md border px-2.5 py-1.5 text-xs font-semibold"
                    style={{
                      borderColor: "#DDE1E4",
                      background: ["getekend", "gefactureerd"].includes(b.status) ? "#E8F5EE" : b.status === "afgerond" ? "#FBF7EA" : "#fff",
                      color: ["getekend", "gefactureerd"].includes(b.status) ? C.groenDiep : b.status === "afgerond" ? "#6E5309" : C.grijs,
                    }}>
                    {b.dag}
                  </button>
                ))}
              </div>

              {(o.weekstaten || []).length > 0 && (
                <div className="flex flex-col gap-1.5 mb-3">
                  {o.weekstaten.map((w) => (
                    <div key={w.weekStart} className="flex flex-wrap items-center gap-2 rounded-md px-3 py-2" style={{ background: "#E8F5EE" }}>
                      <CheckCircle2 size={14} style={{ color: C.groen }} />
                      <span className="text-xs font-semibold flex-1" style={{ color: C.groenDiep, minWidth: "9rem" }}>
                        Weekstaat week {weeknummer(w.weekStart)} — getekend door {w.getekendDoor}
                      </span>
                      <button onClick={() => pdfDownload(maakWeekstaat(o, bonnenInWeek(bonnen, o.nr, w.weekStart), w.weekStart, w), `Weekstaat-${o.nr}-wk${weeknummer(w.weekStart)}.pdf`)}
                        className="flex items-center gap-1.5 text-xs font-bold rounded-md px-2.5 py-1.5 border" style={{ color: C.groenDiep, borderColor: "#BFE2CE" }}>
                        <Download size={12} /> PDF
                      </button>
                    </div>
                  ))}
                </div>
              )}

              {(o.meerwerk || []).length > 0 && (
                <div className="rounded-md px-3 py-2 mb-3 text-xs" style={{ background: "#FBF7EA", color: "#6E5309" }}>
                  <b>Meerwerk:</b> {o.meerwerk.map((m) => `${m.omschrijving} (${m.akkoord ? "akkoord" : "wacht op uw akkoord"})`).join(" · ")}
                </div>
              )}

              <div className="flex flex-wrap gap-x-5 gap-y-1 text-xs" style={{ color: C.grijs }}>
                <span className="flex items-center gap-1"><Clock size={12} /> {nlGetal(uren, 1)} manuren verantwoord</span>
                {st === "gefactureerd" && (
                  <button onClick={() => pdfDownload(maakVerzamelfactuur(o, eigen), `Verzamelfactuur-${o.nr}.pdf`)} className="flex items-center gap-1 font-semibold" style={{ color: C.staal }}>
                    <Receipt size={12} /> Verzamelfactuur (PDF)
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function PortInstallaties({ installaties, openAsset }) {
  return (
    <div>
      <SectieTitel>Uw installaties</SectieTitel>
      <p className="text-xs mb-3" style={{ color: C.grijs, marginTop: "-0.5rem" }}>Installaties uit uw fabriekspaspoort. {installaties.some((a) => a.id === "TK-101") && "TK-101 heeft een volledige analyse."}</p>
      {installaties.length === 0 && <div className="kb-leeg groot">Nog geen installaties vastgelegd — voeg ze toe in uw fabriekspaspoort.</div>}
      <div className="flex flex-col gap-2">
        {installaties.map((a) => {
          const klik = a.id === "TK-101";
          const kleur = a.status === "ok" ? C.groen : a.status === "aandacht" ? C.amber : C.blauw;
          const label = a.status === "ok" ? "In orde" : a.status === "aandacht" ? "Aandacht" : "Stop gepland";
          const Rij = klik ? "button" : "div";
          return (
            <Rij key={a.id} onClick={klik ? openAsset : undefined} className="text-left bg-white border rounded-lg px-4 py-3 flex flex-wrap items-center gap-x-4 gap-y-2"
              style={{ borderColor: klik ? "#B4BAC1" : "#DDE1E4", cursor: klik ? "pointer" : "default" }}>
              <TagPlaat code={a.id} size="sm" />
              <div className="flex-1" style={{ minWidth: "12rem" }}>
                <div className="text-sm font-semibold" style={{ color: C.inkt }}>{a.naam}</div>
                <div className="text-xs" style={{ color: C.grijs }}>{a.type} · {a.locatie}</div>
              </div>
              <div className="text-xs text-right" style={{ color: C.grijs }}>
                <div>Laatste: <span className="font-medium" style={{ color: C.inkt }}>{a.laatste}</span></div>
                <div>Volgende: {a.volgende}</div>
              </div>
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold" style={{ color: kleur }}>
                <span className="w-2 h-2 rounded-full" style={{ background: kleur }} /> {label}
              </span>
              <ChevronRight size={16} style={{ color: klik ? C.oranje : "#D5D9DD" }} />
            </Rij>
          );
        })}
      </div>
    </div>
  );
}

function PortAsset({ bonnen, terug, openBon }) {
  const [tab, setTab] = useState("overzicht");
  const tkBonnen = bonnen.filter((b) => b.asset === "TK-101");
  const maxV = Math.max(...TK101_TREND.map((x) => x.v));
  return (
    <div>
      <button onClick={terug} className="flex items-center gap-1.5 text-sm font-semibold mb-4" style={{ color: C.grijs }}><ArrowLeft size={16} /> Alle installaties</button>
      <div className="rounded-lg p-5 text-white mb-5" style={{ background: `linear-gradient(120deg, ${C.staalDonker} 0%, ${C.staal} 100%)` }}>
        <div className="flex flex-wrap items-center gap-4">
          <TagPlaat code="TK-101" size="lg" dark />
          <div className="flex-1" style={{ minWidth: "13rem" }}>
            <div className="text-lg font-bold" style={{ fontFamily: DISPLAY }}>Opslagtank natronloog 50%</div>
            <div className="text-sm opacity-70">Opslagtank 120 m³ · Tankput Noord</div>
          </div>
        </div>
        <div className="flex flex-wrap gap-x-6 gap-y-1.5 mt-4 text-xs opacity-90">
          <span className="flex items-center gap-1.5"><ShieldCheck size={14} /> Besloten ruimte — mangatwacht vereist</span>
          <span className="flex items-center gap-1.5"><AlertTriangle size={14} /> ATEX: buiten zone</span>
          <span className="flex items-center gap-1.5"><HardHat size={14} /> Extra PBM: gelaatsscherm + zuurpak</span>
        </div>
      </div>

      <div className="flex gap-1 overflow-x-auto border-b mb-5" style={{ borderColor: "#DDE1E4" }}>
        {[["overzicht", "Overzicht"], ["historie", "Historie"], ["adviezen", "Adviezen"]].map(([id, l]) => (
          <button key={id} onClick={() => setTab(id)} className="px-4 py-2 text-sm font-semibold whitespace-nowrap border-b-2"
            style={{ borderColor: tab === id ? C.oranje : "transparent", color: tab === id ? C.inkt : C.grijs, marginBottom: "-1px" }}>{l}</button>
        ))}
      </div>

      {tab === "overzicht" && (
        <div className="grid md:grid-cols-2 gap-4">
          <div className="bg-white border rounded-lg p-4" style={{ borderColor: "#DDE1E4" }}>
            <div className="text-xs font-semibold uppercase tracking-wide mb-3" style={{ color: C.grijs }}>Status</div>
            <div className="flex flex-col gap-2.5 text-sm" style={{ color: C.inkt }}>
              <div className="flex justify-between"><span style={{ color: C.grijs }}>Laatste reiniging</span><span className="font-medium">30 jun 2026</span></div>
              <div className="flex justify-between"><span style={{ color: C.grijs }}>Zuiguren laatste beurt</span><span className="font-medium" style={{ color: C.amber }}>14,0 uur ↑</span></div>
              <div className="flex justify-between"><span style={{ color: C.grijs }}>Afvalstroomnummer</span><span className="font-medium" style={{ color: C.groen }}>Vooraf geregeld ✓</span></div>
              <div className="flex justify-between"><span style={{ color: C.grijs }}>Bonnen op deze tank</span><span className="font-medium">{tkBonnen.length}</span></div>
            </div>
            <div className="mt-4 flex flex-col gap-2">
              {tkBonnen.map((b) => (
                <button key={b.nr} onClick={() => openBon(b.nr)} className="text-left rounded-md px-3 py-2 border flex items-center gap-2" style={{ borderColor: "#DDE1E4" }}>
                  <span className="text-xs font-bold" style={{ fontFamily: MONO, color: C.staal }}>{b.nr}</span>
                  <Chip status={b.status} />
                </button>
              ))}
            </div>
          </div>
          <div className="bg-white border rounded-lg p-4" style={{ borderColor: "#DDE1E4" }}>
            <div className="text-xs font-semibold uppercase tracking-wide mb-3" style={{ color: C.grijs }}>Vervuilingstrend — zuiguren per beurt</div>
            <div className="flex items-end gap-3 px-1">
              {TK101_TREND.map((b) => (
                <div key={b.p} className="flex-1 flex flex-col items-center gap-1">
                  <span className="text-xs font-bold" style={{ color: C.inkt, fontFamily: MONO }}>{b.v}</span>
                  <div className="w-full rounded-t" style={{ height: `${b.v * 6}px`, background: b.v === maxV ? C.oranje : "#AEB6BE" }} />
                  <span className="text-xs" style={{ color: C.grijs }}>{b.p}</span>
                </div>
              ))}
            </div>
            <div className="mt-3 text-xs" style={{ color: C.grijs }}>Stijgende lijn wijst op een procesoorzaak — zie Adviezen.</div>
          </div>
        </div>
      )}

      {tab === "historie" && (
        <div className="relative pl-6">
          <div className="absolute top-1 bottom-1 w-px" style={{ background: "#D5D9DD", left: "0.5rem" }} />
          <div className="flex flex-col gap-4">
            {TK101_HISTORIE.map((h, i) => {
              const k = h.t === "storing" ? C.rood : h.t === "inspectie" ? C.blauw : C.groen;
              const I = h.t === "storing" ? AlertTriangle : h.t === "inspectie" ? ClipboardCheck : Droplets;
              return (
                <div key={i} className="relative bg-white border rounded-lg px-4 py-3" style={{ borderColor: "#DDE1E4" }}>
                  <span className="absolute top-4 w-3.5 h-3.5 rounded-full border-2 border-white" style={{ background: k, left: "-1.18rem" }} />
                  <div className="flex items-center gap-2 text-xs font-bold mb-0.5" style={{ color: k }}>
                    <I size={13} /> {h.t.toUpperCase()} · <span style={{ fontFamily: MONO, color: C.grijs }}>{h.d}</span>
                  </div>
                  <div className="text-sm" style={{ color: C.inkt }}>{h.txt}</div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {tab === "adviezen" && (
        <div className="flex flex-col gap-3">
          {ADVIEZEN.map((adv) => (
            <div key={adv.titel} className="bg-white border rounded-lg p-4 border-l-4" style={{ borderColor: "#DDE1E4", borderLeftColor: C.oranje }}>
              <div className="flex flex-wrap items-center gap-2 mb-1">
                <span className="text-sm font-bold" style={{ color: C.inkt }}>{adv.titel}</span>
                <span className="text-xs font-semibold rounded-full px-2 py-0.5" style={{ background: "#FFF0E6", color: C.oranjeDiep }}>{adv.tag}</span>
              </div>
              <p className="text-sm leading-relaxed" style={{ color: "#3D4650" }}>{adv.tekst}</p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function PortWerkbonnen({ bonnen, openBon }) {
  return (
    <div>
      <SectieTitel>Werkbonnen</SectieTitel>
      <div className="flex flex-col gap-2">
        {bonnen.map((b) => (
          <button key={b.nr} onClick={() => openBon(b.nr)} className="text-left bg-white border rounded-lg px-4 py-3" style={{ borderColor: "#DDE1E4" }}>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5">
              <span className="text-xs font-bold tracking-wider" style={{ fontFamily: MONO, color: C.staal }}>{b.nr}</span>
              <TagPlaat code={b.asset} size="sm" />
              <span className="text-sm font-medium flex-1" style={{ color: C.inkt, minWidth: "11rem" }}>{b.titel}</span>
              <Chip status={b.status} />
            </div>
            <div className="flex flex-wrap gap-x-5 gap-y-1 mt-1.5 text-xs" style={{ color: C.grijs }}>
              <span className="flex items-center gap-1"><CalendarDays size={12} /> {b.dag}</span>
              <span className="flex items-center gap-1"><Users size={12} /> {b.crew.length} man</span>
              <span className="flex items-center gap-1"><Clock size={12} /> {b.seconden > 0 ? `${urenUit(b.seconden)} uur` : "—"}</span>
            </div>
          </button>
        ))}
      </div>
    </div>
  );
}

function PortBonModal({ bon, sluit }) {
  if (!bon) return null;
  const lopend = bon.status === "uitvoering";
  const gepland = bon.status === "gepland";
  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-6" style={{ background: "rgba(23,29,36,0.6)" }} onClick={sluit}>
      <div className="bg-white w-full overflow-y-auto rounded-t-2xl sm:rounded-xl" style={{ maxWidth: "36rem", maxHeight: "92vh" }} onClick={(e) => e.stopPropagation()}>
        <div className="sticky top-0 bg-white border-b px-5 py-4 flex items-center gap-3" style={{ borderColor: "#DDE1E4" }}>
          <span className="text-sm font-bold tracking-wider" style={{ fontFamily: MONO, color: C.staal }}>{bon.nr}</span>
          <Chip status={bon.status} />
          <button onClick={sluit} className="ml-auto p-1 rounded"><X size={18} style={{ color: C.grijs }} /></button>
        </div>
        <div className="px-5 py-4">
          <div className="flex items-center gap-3 mb-1">
            <TagPlaat code={bon.asset} size="sm" />
            <span className="text-base font-bold" style={{ color: C.inkt, fontFamily: DISPLAY }}>{bon.titel}</span>
          </div>
          <div className="text-xs mb-4" style={{ color: C.grijs }}>{bon.dag} · {bon.crew.length} man · {bon.wagen}</div>

          <div className="grid grid-cols-2 gap-2 text-sm mb-4">
            <div className="rounded-lg border p-3" style={{ borderColor: "#DDE1E4" }}>
              <div className="text-xs font-semibold uppercase tracking-wide mb-1" style={{ color: C.grijs }}>Veiligheid</div>
              <div className="flex flex-col gap-1 text-xs" style={{ color: C.inkt }}>
                <span className="flex items-center gap-1.5"><CheckCircle2 size={13} style={{ color: gepland ? "#CDD3D9" : C.groen }} /> LMRA {gepland ? "volgt" : "afgerond"}</span>
                {bon.besloten && <span className="flex items-center gap-1.5"><CheckCircle2 size={13} style={{ color: C.groen }} /> Mangatwacht</span>}
                {bon.zichtlijnNee && <span className="flex items-center gap-1.5"><CheckCircle2 size={13} style={{ color: C.groen }} /> Noodstopman</span>}
              </div>
            </div>
            <div className="rounded-lg border p-3" style={{ borderColor: "#DDE1E4" }}>
              <div className="text-xs font-semibold uppercase tracking-wide mb-1" style={{ color: C.grijs }}>Registratie</div>
              <div className="flex flex-col gap-1 text-xs" style={{ color: C.inkt }}>
                <span>Uren: <b>{bon.seconden > 0 ? urenUit(bon.seconden) : "—"}</b></span>
                <span>Afvalstroom: {bon.asn}</span>
                {bon.getekendOp && <span style={{ color: C.groen }}>Getekend {bon.getekendOp}</span>}
              </div>
            </div>
          </div>

          {bon.notitie && <Hint kleur="blauw"><b>Opmerking van de ploeg:</b> {bon.notitie}</Hint>}

          <div className="text-xs font-semibold uppercase tracking-wide mb-2" style={{ color: C.grijs }}>Foto's</div>
          <div className="grid grid-cols-2 gap-2 mb-4">
            {gepland ? (
              <div className="col-span-2 rounded-lg border-2 border-dashed flex items-center justify-center text-xs gap-2" style={{ height: "80px", borderColor: "#CDD3D9", color: C.grijs }}>
                <Camera size={15} /> Foto's worden tijdens de uitvoering vastgelegd
              </div>
            ) : (
              <>
                {(bon.fotoVoorUrls?.length ? bon.fotoVoorUrls : [null]).map((u, i) => <FotoTegel key={`v${i}`} label={`Vóór${bon.fotoVoorUrls?.length > 1 ? ` ${i + 1}` : ""}`} hoog="110px" src={u} />)}
                {lopend ? (
                  <div className="rounded-lg border-2 border-dashed flex flex-col items-center justify-center text-xs gap-1" style={{ height: "110px", borderColor: "#CDD3D9", color: C.grijs }}>
                    <Camera size={16} /> 'Na' volgt bij oplevering
                  </div>
                ) : (bon.fotoNaUrls?.length ? bon.fotoNaUrls : [null]).map((u, i) => <FotoTegel key={`n${i}`} label={`Na${bon.fotoNaUrls?.length > 1 ? ` ${i + 1}` : ""}`} na hoog="110px" src={u} />)}
              </>
            )}
          </div>

          {bon.getekendOp ? (
            <div className="flex flex-col sm:flex-row gap-2">
              <button onClick={() => downloadOpleverrapport(bon)}
                className="flex-1 flex items-center justify-center gap-2 text-sm font-semibold rounded-md px-3 py-2.5 text-white" style={{ background: C.staalDonker }}>
                <Download size={15} /> Opleverrapport (PDF)
              </button>
              {bon.status === "gefactureerd" && (
                <button onClick={() => pdfDownload(maakFactuur(bon), `Factuur-F-2026-${bon.nr.slice(-4)}.pdf`)}
                  className="flex-1 flex items-center justify-center gap-2 text-sm font-semibold rounded-md px-3 py-2.5 border" style={{ color: C.staal, borderColor: "#CDD3D9" }}>
                  <Receipt size={15} /> Factuur (PDF)
                </button>
              )}
            </div>
          ) : (
            <div className="rounded-lg p-3.5 text-sm border flex items-center gap-2.5" style={{ background: "#FFF0E6", borderColor: "#FFD9BD", color: "#7A3E0E" }}>
              <PenLine size={16} /> Handtekening volgt bij oplevering — daarna staat het rapport hier als PDF.
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function PortPaspoort({ klant, opslaan }) {
  return (
    <div>
      <p className="text-sm mb-4" style={{ color: C.grijs }}>Eén keer vastleggen, elke klus sneller. Bij een aanvraag of spoedmelding vullen wij deze gegevens automatisch in, zodat de ploeg met complete papieren aanrijdt.</p>
      <PaspoortWeergave klant={klant} opslaan={opslaan} />

      <SectieTitel>Certificeringen Industrie Service</SectieTitel>
      <div className="grid sm:grid-cols-2 gap-2">
        {CERTIFICATEN.map((c) => (
          <div key={c.naam} className="bg-white border rounded-lg px-4 py-3 flex items-center gap-3" style={{ borderColor: "#DDE1E4" }}>
            <BadgeCheck size={18} style={{ color: C.groen }} />
            <div className="flex-1"><div className="text-sm font-medium" style={{ color: C.inkt }}>{c.naam}</div><div className="text-xs" style={{ color: C.grijs }}>{c.geldig}</div></div>
          </div>
        ))}
      </div>
    </div>
  );
}

function PortFacturen({ bonnen }) {
  const facturabel = bonnen.filter((b) => b.status === "gefactureerd");
  return (
    <div>
      <SectieTitel>Facturen</SectieTitel>
      {facturabel.length === 0 && <div className="rounded-lg border-2 border-dashed p-6 text-center text-sm" style={{ borderColor: "#DDE1E4", color: C.grijs }}>Nog geen facturen. Zodra planning een getekende bon verstuurt, verschijnt hij hier.</div>}
      <div className="flex flex-col gap-2">
        {facturabel.map((b) => (
          <div key={b.nr} className="bg-white border rounded-lg px-4 py-3 flex flex-wrap items-center gap-x-4 gap-y-1.5" style={{ borderColor: "#DDE1E4" }}>
            <span className="text-xs font-bold tracking-wider" style={{ fontFamily: MONO, color: C.staal }}>F-{b.nr.slice(-4)}</span>
            <div className="flex-1" style={{ minWidth: "11rem" }}>
              <div className="text-sm font-medium" style={{ color: C.inkt }}>{b.titel}</div>
              <div className="text-xs" style={{ color: C.grijs }}>Werkbon {b.nr} · {urenUit(b.seconden)} uur</div>
            </div>
            <span className="text-sm font-bold" style={{ color: C.inkt, fontFamily: MONO }}>€ {bonBedrag(b).toLocaleString("nl-NL")}</span>
            <button onClick={() => pdfDownload(maakFactuur(b), `Factuur-F-2026-${b.nr.slice(-4)}.pdf`)}
              className="flex items-center gap-1.5 text-xs font-semibold rounded-md px-3 py-1.5 border" style={{ color: C.staal, borderColor: "#CDD3D9" }}>
              <Download size={13} /> PDF
            </button>
          </div>
        ))}
      </div>
      <div className="text-xs mt-3" style={{ color: C.grijs }}>Facturen volgen automatisch uit de getekende werkbon — meestal binnen 24 uur na oplevering.</div>
    </div>
  );
}

/* ================= 6. DIRECTIE — rendement en business case ================= */

const VOOR_NA = [
  { wat: "Handtekening → factuur", voor: "19 dagen", na: "6 uur", winst: "cashflow" },
  { wat: "Intake compleet in één keer", voor: "40%", na: "94%", winst: "minder nabellen" },
  { wat: "Wagen wacht op afvalstroomnummer", voor: "3,5 dag/mnd", na: "0,4 dag/mnd", winst: "declarabele uren" },
  { wat: "Creditnota's door discussie", voor: "7 per jaar", na: "0", winst: "marge" },
  { wat: "Administratie werkbonnen", voor: "11 uur/week", na: "3 uur/week", winst: "loonkosten" },
];

const ROLNAMEN_DEMO = { ...ROL_NAAM, planning: "Planning", ploeg: "Ploeg", directie: "Directie", cockpit: "Overzicht", klanten: "Klantenbestand" };

function SyncBadge({ status, aanwezig, wachtend }) {
  const s = {
    live: { k: C.groen, t: aanwezig > 1 ? `Live · ${aanwezig} online` : "Live" },
    opslaan: { k: C.amber, t: "Opslaan…" },
    verbinding: { k: C.amber, t: "Verbinding herstellen…" },
    fout: { k: C.rood, t: "Niet opgeslagen" },
    laden: { k: "#5A6572", t: "Verbinden…" },
  }[status] || { k: "#5A6572", t: status };
  return (
    <span className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider" style={{ color: s.k }} title="Status van de verbinding met de server">
      <span className="relative flex w-2 h-2">
        {status === "live" && <span className="animate-ping absolute inline-flex h-full w-full rounded-full opacity-60" style={{ background: s.k }} />}
        <span className="relative inline-flex rounded-full w-2 h-2" style={{ background: s.k }} />
      </span>
      {s.t}
    </span>
  );
}

function tijdGeleden(iso) {
  const s = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 1000));
  if (s < 60) return "zojuist";
  if (s < 3600) return `${Math.floor(s / 60)} min geleden`;
  if (s < 86400) return `${Math.floor(s / 3600)} uur geleden`;
  return new Date(iso).toLocaleDateString("nl-NL", { day: "numeric", month: "short" });
}

function ActiviteitFeed({ items, max = 12 }) {
  return (
    <div className="bg-white rounded-lg border p-4" style={{ borderColor: "#DDE1E4" }}>
      <div className="flex items-center gap-2 mb-3">
        <Radio size={14} style={{ color: C.groen }} />
        <div className="text-xs font-semibold uppercase tracking-wide" style={{ color: C.grijs }}>Live activiteit — alle rollen</div>
      </div>
      {(!items || items.length === 0) && <div className="text-sm" style={{ color: C.grijs }}>Nog geen activiteit. Wat klant, planning en ploeg doen verschijnt hier direct.</div>}
      {(items || []).slice(0, max).map((a) => (
        <div key={a.id} className="flex items-start gap-2.5 py-1.5 border-t first:border-t-0" style={{ borderColor: "#EEF0F2" }}>
          <span className="text-xs font-bold rounded px-1.5 py-0.5 shrink-0 mt-0.5" style={{ background: "#EEF0F2", color: C.staal, minWidth: "4.5rem", textAlign: "center" }}>{ROLNAMEN_DEMO[a.rol] || "Systeem"}</span>
          <span className="text-sm flex-1" style={{ color: C.inkt }}>{a.tekst}</span>
          <span className="text-xs shrink-0" style={{ color: C.grijs }}>{tijdGeleden(a.tijd)}</span>
        </div>
      ))}
    </div>
  );
}

function AiAnalyse({ kpis, aiActief }) {
  const [res, setRes] = useState(null);
  const [bezig, setBezig] = useState(false);
  const [fout, setFout] = useState(null);
  const vraag = async () => {
    setBezig(true); setFout(null);
    try { setRes(await aiRapport(kpis)); } catch (e) { setFout("Analyse niet gelukt: " + e.message); } finally { setBezig(false); }
  };
  const r = res?.rapport;
  return (
    <div className="rounded-lg border p-4 mb-4" style={{ background: "#fff", borderColor: "#DDE1E4", borderLeft: `4px solid ${C.oranje}` }}>
      <div className="flex items-center gap-2 flex-wrap">
        <Zap size={16} style={{ color: C.oranje }} />
        <div className="text-sm font-bold" style={{ color: C.inkt, fontFamily: DISPLAY }}>Wat vraagt nu aandacht?</div>
        <span className="text-xs rounded px-1.5 py-0.5" style={{ background: aiActief ? "#E8F5EE" : "#EEF0F2", color: aiActief ? C.groenDiep : C.grijs }}>{aiActief ? "Claude AI" : "Standaardanalyse"}</span>
        <button onClick={vraag} disabled={bezig} className="ml-auto text-xs font-bold rounded-md px-3 py-2 text-white" style={{ background: bezig ? "#B4BAC1" : C.staalDonker }}>
          {bezig ? "Analyseren…" : r ? "Opnieuw analyseren" : "Analyseer actuele cijfers"}
        </button>
      </div>
      {fout && <div className="text-sm mt-3" style={{ color: C.rood }}>{fout}</div>}
      {res?.waarschuwing && <div className="text-xs mt-2" style={{ color: C.amber }}>{res.waarschuwing}</div>}
      {r && (
        <div className="mt-3">
          <div className="text-base font-bold" style={{ color: C.inkt, fontFamily: DISPLAY }}>{r.kop}</div>
          <p className="text-sm mt-1 mb-3" style={{ color: C.staal }}>{r.alinea}</p>
          <div className="grid sm:grid-cols-2 gap-2">
            {r.acties.map((a, i) => (
              <div key={i} className="rounded-md border px-3 py-2.5" style={{ borderColor: "#E6E9EB" }}>
                <div className="flex items-center gap-2"><span className="text-xs font-bold uppercase" style={{ color: C.oranjeDiep }}>{a.eigenaar}</span></div>
                <div className="text-sm font-bold mt-0.5" style={{ color: C.inkt }}>{a.titel}</div>
                <div className="text-xs mt-0.5" style={{ color: C.grijs }}>{a.waarom}</div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

function Directie({ bonnen, aanvragen, bezetting, materieel, info, klanten }) {
  const [tab, setTab] = useState("rendement");

  const gefactureerd = bonnen.filter((b) => b.status === "gefactureerd");
  const getekend = bonnen.filter((b) => b.status === "getekend");
  const onderhanden = bonnen.filter((b) => ["gepland", "uitvoering"].includes(b.status));

  const omzetGef = gefactureerd.reduce((s, b) => s + bonBedrag(b), 0);
  const omzetKlaar = getekend.reduce((s, b) => s + bonBedrag(b), 0);
  const omzetOnderhanden = onderhanden.reduce((s, b) => s + (b.man || 2) * 8 * TARIEF + 8 * WAGENTARIEF, 0);

  const dezeWeek = weekDagen(maandagVan(VANDAAG_ISO));
  const vloot = materieel.filter((w) => w.actief && w.planbaar);
  const slots = Math.max(1, vloot.length * dezeWeek.length);
  const bezetGraad = Math.round((dezeWeek.reduce((s, d) => s + vloot.filter((w) => bezetting[`${w.id}-${d.id}`]).length, 0) / slots) * 100);
  const spoedBonnen = bonnen.filter((b) => b.nr.startsWith("SPOED")).length;
  const spoedAandeel = bonnen.length ? Math.round((spoedBonnen / bonnen.length) * 100) : 0;

  const perKlant = {};
  [...gefactureerd, ...getekend].forEach((b) => {
    perKlant[b.klant] = (perKlant[b.klant] || 0) + bonBedrag(b);
  });
  const klantRijen = Object.entries(perKlant).sort((a, b) => b[1] - a[1]);
  const maxKlant = Math.max(1, ...klantRijen.map(([, v]) => v));

  const verhuurUnits = materieel.filter((w) => w.actief && !w.planbaar);
  const verhuurOmzet = verhuurUnits.reduce((s, v) => s + v.dagtarief * (v.verhuurdagen || 0), 0);
  const verhuurBezet = verhuurUnits.length ? Math.round((verhuurUnits.reduce((s, v) => s + (v.verhuurdagen || 0), 0) / (verhuurUnits.length * 22)) * 100) : 0;

  const tabs = [["rendement", "Rendement", TrendingUp], ["klanten", "Klanten & advies", Users], ["verhuur", "Verhuur", Truck], ["businesscase", "Business case", Star]];

  return (
    <div style={{ background: C.beton, minHeight: "100vh" }}>
      <header className="cw-module-kop">
        <div className="cw-module-kop-inner">
          <div className="cw-kicker">Directie · intern</div>
          <h1>Rendement & sturing</h1>
          <p>Week {weeknummer(VANDAAG_ISO)} · {labelDatum(VANDAAG_ISO)}</p>
          <nav className="cw-module-tabs" aria-label="Directie">
            {tabs.map(([id, label, I]) => (
              <button key={id} onClick={() => setTab(id)} className={tab === id ? "on" : ""} aria-current={tab === id ? "page" : undefined}><I size={15} /> {label}</button>
            ))}
          </nav>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-4 py-5">
        {tab === "rendement" && (
          <div>
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-5">
              <Kpi icoon={Receipt} label="Gefactureerd" waarde={`€ ${omzetGef.toLocaleString("nl-NL")}`} sub={`${gefactureerd.length} bonnen`} accent={C.groen} />
              <Kpi icoon={PenLine} label="Klaar om te factureren" waarde={`€ ${omzetKlaar.toLocaleString("nl-NL")}`} sub={`${getekend.length} getekend, wacht op verzending`} accent={C.amber} />
              <Kpi icoon={Clock} label="Onderhanden werk" waarde={`€ ${omzetOnderhanden.toLocaleString("nl-NL")}`} sub={`${onderhanden.length} bonnen ingepland`} accent={C.blauw} />
              <Kpi icoon={Gauge} label="Bezetting materieel" waarde={`${bezetGraad}%`} sub={`${slots - Object.keys(bezetting).length} vrije dagdelen`} accent={bezetGraad > 70 ? C.groen : C.amber} />
            </div>

            <AiAnalyse aiActief={info?.ai} kpis={{
              gefactureerd: gefactureerd.length, gefactureerdBedrag: omzetGef,
              getekend: getekend.length, teFactureren: getekend.length, teFacturerenBedrag: omzetKlaar,
              gepland: onderhanden.filter((b) => b.status === "gepland").length, inUitvoering: onderhanden.filter((b) => b.status === "uitvoering").length,
              onderhandenBedrag: omzetOnderhanden, bezettingPct: bezetGraad, spoedAandeelPct: spoedAandeel,
              nieuweAanvragen: aanvragen.filter((a) => a.status === "nieuw").length,
              keuringenVerlopen: materieel.reduce((n, w) => n + (w.keuringen || []).filter((k) => k.verlooptOp && dagenTot(VANDAAG_ISO, k.verlooptOp) <= 30).length, 0),
              omzetPerKlant: Object.fromEntries(klantRijen),
              verhuurOmzet, verhuurBezettingPct: verhuurBezet,
            }} />

            <div className="mb-4"><ActiviteitFeed items={info?.activiteit} max={8} /></div>

            <div className="grid lg:grid-cols-2 gap-4">
              <div className="bg-white rounded-lg border p-4" style={{ borderColor: "#DDE1E4" }}>
                <div className="text-xs font-semibold uppercase tracking-wide mb-3" style={{ color: C.grijs }}>Omzet per klant</div>
                {klantRijen.length === 0 && <div className="text-sm" style={{ color: C.grijs }}>Nog geen getekende bonnen. Loop de keten door bij Ploeg.</div>}
                {klantRijen.map(([naam, bedragKlant]) => (
                  <div key={naam} className="mb-3">
                    <div className="flex justify-between text-sm mb-1">
                      <span style={{ color: C.inkt }}>{naam}</span>
                      <span className="font-bold" style={{ color: C.inkt, fontFamily: MONO }}>€ {bedragKlant.toLocaleString("nl-NL")}</span>
                    </div>
                    <div className="rounded-full overflow-hidden" style={{ height: "8px", background: "#E6E9EB" }}>
                      <div className="h-full rounded-full" style={{ width: `${(bedragKlant / maxKlant) * 100}%`, background: C.oranje }} />
                    </div>
                  </div>
                ))}
                <div className="text-xs mt-3" style={{ color: C.grijs }}>
                  Concentratie is een risico: één klant die wegvalt raakt direct de bezetting. Raamcontracten met fabriekspaspoort verlagen dat risico.
                </div>
              </div>

              <div className="bg-white rounded-lg border p-4" style={{ borderColor: "#DDE1E4" }}>
                <div className="text-xs font-semibold uppercase tracking-wide mb-3" style={{ color: C.grijs }}>Spoed versus gepland</div>
                <div className="flex items-end gap-4 mb-3">
                  <div>
                    <div className="text-3xl font-bold" style={{ color: spoedAandeel > 30 ? C.rood : C.inkt, fontFamily: DISPLAY }}>{spoedAandeel}%</div>
                    <div className="text-xs" style={{ color: C.grijs }}>van de bonnen is spoed</div>
                  </div>
                  <div className="flex-1 rounded-full overflow-hidden flex" style={{ height: "28px" }}>
                    <div style={{ width: `${spoedAandeel}%`, background: C.rood }} />
                    <div style={{ width: `${100 - spoedAandeel}%`, background: C.blauw }} />
                  </div>
                </div>
                <div className="flex gap-4 text-xs mb-3">
                  <span className="flex items-center gap-1.5" style={{ color: C.grijs }}><span className="w-2.5 h-2.5 rounded-sm" style={{ background: C.rood }} /> Spoed</span>
                  <span className="flex items-center gap-1.5" style={{ color: C.grijs }}><span className="w-2.5 h-2.5 rounded-sm" style={{ background: C.blauw }} /> Gepland</span>
                </div>
                <Hint kleur={spoedAandeel > 30 ? "rood" : "blauw"}>
                  Spoed levert een hoger uurtarief op, maar breekt de planning en kost dubbel zoveel voorbereidingstijd. Een dalend spoedaandeel bij gelijke omzet betekent dat de klant zijn onderhoud beter voorspelt — dat is precies wat de adviesrapportage moet bereiken.
                </Hint>
              </div>
            </div>

            <SectieTitel>Wachttijden en verlies</SectieTitel>
            <div className="grid sm:grid-cols-3 gap-3">
              {[
                { t: "Wagen wacht op afvalstroomnummer", w: "0,4 dag", v: "was 3,5 dag per maand", k: C.groen },
                { t: "Aanvragen met ontbrekende informatie", w: "6%", v: "was 60% — scheelt nabellen", k: C.groen },
                { t: "Geblokkeerde aanvragen nu open", w: `${aanvragen.filter((a) => a.status === "nieuw" && a.blokkades.length > 0).length}`, v: "kunnen niet ingepland worden", k: C.rood },
              ].map((x) => (
                <div key={x.t} className="bg-white rounded-lg border p-4" style={{ borderColor: "#DDE1E4" }}>
                  <div className="text-2xl font-bold" style={{ color: x.k, fontFamily: DISPLAY }}>{x.w}</div>
                  <div className="text-sm font-semibold mt-1" style={{ color: C.inkt }}>{x.t}</div>
                  <div className="text-xs" style={{ color: C.grijs }}>{x.v}</div>
                </div>
              ))}
            </div>
          </div>
        )}

        {tab === "klanten" && (
          <div>
            <SectieTitel>Van uren verkopen naar kennis verkopen</SectieTitel>
            <p className="text-sm mb-4" style={{ color: C.grijs, marginTop: "-0.5rem" }}>
              Zodra werkbonnen digitaal zijn, ontstaat data die op papier verdampt. Deze adviezen komen rechtstreeks uit de werkbonhistorie van TK-101 en zijn de opmaat naar contractvormen met periodieke rapportage.
            </p>
            <div className="flex flex-col gap-3 mb-6">
              {ADVIEZEN.map((adv, i) => (
                <div key={adv.titel} className="bg-white rounded-lg border p-4 border-l-4" style={{ borderColor: "#DDE1E4", borderLeftColor: C.oranje }}>
                  <div className="flex flex-wrap items-center gap-2 mb-1">
                    <span className="text-sm font-bold" style={{ color: C.inkt }}>{adv.titel}</span>
                    <span className="text-xs font-semibold rounded-full px-2 py-0.5" style={{ background: "#FFF0E6", color: C.oranjeDiep }}>{adv.tag}</span>
                    <span className="ml-auto text-xs font-bold" style={{ color: C.grijs, fontFamily: MONO }}>TK-101</span>
                  </div>
                  <p className="text-sm leading-relaxed mb-2" style={{ color: "#3D4650" }}>{adv.tekst}</p>
                  <div className="text-xs font-semibold" style={{ color: i === 2 ? C.groen : C.blauw }}>
                    {i === 0 && "Effect: voorspelbare planning in plaats van spoedwerk"}
                    {i === 1 && "Effect: klant ziet ons als adviseur, niet als uitvoerder"}
                    {i === 2 && "Effect: € 1.400 per jaar besparing voor de klant"}
                  </div>
                </div>
              ))}
            </div>

            <Hint kleur="blauw">
              <b>De tegenintuïtieve keuze:</b> advies 1 en 2 verlagen op korte termijn de omzet op deze tank. Ze verhogen wel de kans op een raamcontract met periodieke rapportage — voorspelbare omzet in plaats van losse spoedjes, en een positie aan tafel bij de chemie in plaats van op de stoep.
            </Hint>

            <SectieTitel>Contractstatus</SectieTitel>
            <div className="flex flex-col gap-2">
              {(klanten || []).map((k) => { const p = paspoortScore(k).pct; return { k: k.naam, c: k.contract || "Geen contract vastgelegd", p, s: p >= 80 ? "groen" : p >= 50 ? "amber" : "rood" }; }).sort((a, b) => b.p - a.p).map((x) => (
                <div key={x.k} className="bg-white rounded-lg border px-4 py-3 flex flex-wrap items-center gap-x-4 gap-y-2" style={{ borderColor: "#DDE1E4" }}>
                  <div className="flex-1" style={{ minWidth: "12rem" }}>
                    <div className="text-sm font-semibold" style={{ color: C.inkt }}>{x.k}</div>
                    <div className="text-xs" style={{ color: C.grijs }}>{x.c}</div>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="rounded-full overflow-hidden inline-block" style={{ width: "90px", height: "6px", background: "#E6E9EB" }}>
                      <span className="block h-full rounded-full" style={{ width: `${x.p}%`, background: x.s === "groen" ? C.groen : x.s === "amber" ? C.amber : C.rood }} />
                    </span>
                    <span className="text-xs font-bold" style={{ color: C.grijs }}>{x.p}% paspoort</span>
                  </div>
                </div>
              ))}
            </div>
            <div className="text-xs mt-3" style={{ color: C.grijs }}>
              Klant met compleet paspoort = snellere respons = klant die niet wegloopt. Het paspoort is het commerciële bindmiddel, niet alleen een formulier.
            </div>
          </div>
        )}

        {tab === "verhuur" && (
          <div>
            <div className="grid grid-cols-2 lg:grid-cols-3 gap-3 mb-5">
              <Kpi icoon={Receipt} label="Verhuuromzet deze maand" waarde={`€ ${verhuurOmzet.toLocaleString("nl-NL")}`} sub="4 units" accent={C.groen} />
              <Kpi icoon={Gauge} label="Bezettingsgraad" waarde={`${verhuurBezet}%`} sub="Van 22 werkbare dagen" accent={verhuurBezet > 60 ? C.groen : C.amber} />
              <Kpi icoon={QrCode} label="Storingsmeldingen via QR" waarde="3" sub="Afgelopen maand" accent={C.blauw} />
            </div>
            <SectieTitel>Rendement per unit</SectieTitel>
            <div className="flex flex-col gap-2">
              {verhuurUnits.map((v) => {
                const dagen2 = v.verhuurdagen || 0;
                const omzet = v.dagtarief * dagen2;
                const graad = Math.round((dagen2 / 22) * 100);
                return (
                  <div key={v.id} className="bg-white rounded-lg border px-4 py-3 flex flex-wrap items-center gap-x-4 gap-y-2" style={{ borderColor: "#DDE1E4" }}>
                    <TagPlaat code={v.id} size="sm" />
                    <div className="flex-1" style={{ minWidth: "11rem" }}>
                      <div className="text-sm font-semibold" style={{ color: C.inkt }}>{v.naam}</div>
                      <div className="text-xs" style={{ color: C.grijs }}>€ {v.dagtarief} per dag · {dagen2} verhuurdagen</div>
                    </div>
                    <span className="rounded-full overflow-hidden inline-block" style={{ width: "80px", height: "6px", background: "#E6E9EB" }}>
                      <span className="block h-full rounded-full" style={{ width: `${graad}%`, background: graad > 60 ? C.groen : C.amber }} />
                    </span>
                    <span className="text-xs font-bold" style={{ color: C.grijs }}>{graad}%</span>
                    <span className="text-sm font-bold" style={{ color: C.inkt, fontFamily: MONO }}>€ {omzet.toLocaleString("nl-NL")}</span>
                  </div>
                );
              })}
            </div>
            <div className="mt-4"><Hint>Het aggregaat draait op 27% — of de prijs is te hoog, of hij staat op de verkeerde plek in de catalogus. Met verhuurdata per unit is dat voor het eerst zichtbaar in plaats van een onderbuikgevoel.</Hint></div>
          </div>
        )}

        {tab === "businesscase" && (
          <div>
            <SectieTitel>Wat het systeem verandert</SectieTitel>
            <div className="bg-white rounded-lg border overflow-x-auto" style={{ borderColor: "#DDE1E4" }}>
              <table className="w-full text-sm">
                <thead>
                  <tr style={{ background: C.beton }}>
                    {["", "Nu (papier/Excel)", "Straks", "Winst zit in"].map((h) => (
                      <th key={h} className="text-left px-4 py-2.5 text-xs font-semibold uppercase tracking-wide" style={{ color: C.grijs }}>{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {VOOR_NA.map((r) => (
                    <tr key={r.wat} className="border-t" style={{ borderColor: "#E6E9EB" }}>
                      <td className="px-4 py-3 font-semibold" style={{ color: C.inkt }}>{r.wat}</td>
                      <td className="px-4 py-3" style={{ color: C.grijs, fontFamily: MONO }}>{r.voor}</td>
                      <td className="px-4 py-3 font-bold" style={{ color: C.groen, fontFamily: MONO }}>{r.na}</td>
                      <td className="px-4 py-3 text-xs" style={{ color: C.grijs }}>{r.winst}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="text-xs mt-2 mb-6" style={{ color: C.grijs }}>
              Streefcijfers op basis van de huidige werkwijze — te toetsen zodra fase 0 draait. Meet vanaf dag één, publiceer pas als de cijfers echt zijn.
            </div>

            <SectieTitel>Waar het geld zit</SectieTitel>
            <div className="grid sm:grid-cols-2 gap-3">
              {[
                { t: "Wagen-uren", d: "Minder wachten op papierwerk en afvalstroomnummers betekent meer declarabele inzet per wagen. Eén wagendag extra per maand is al meer dan de jaarlijkse systeemkosten.", i: Truck },
                { t: "Cashflow", d: "Factuur binnen 24 uur na handtekening in plaats van na weken Excel-werk. Bij gelijke omzet scheelt dat werkkapitaal.", i: Receipt },
                { t: "Minder discussie", d: "Een opleverrapport met foto's vóór en ná plus handtekening voorkomt creditnota's. Elke voorkomen creditnota is pure marge.", i: Camera },
                { t: "Personeel", d: "Ploegen die met een tablet werken in plaats van doordrukvellen — dat scheelt in werving én behoud in een krappe markt.", i: HardHat },
              ].map((x) => (
                <div key={x.t} className="bg-white rounded-lg border p-4" style={{ borderColor: "#DDE1E4" }}>
                  <x.i size={18} style={{ color: C.oranje }} />
                  <div className="text-sm font-bold mt-2 mb-1" style={{ color: C.inkt }}>{x.t}</div>
                  <p className="text-sm" style={{ color: C.grijs }}>{x.d}</p>
                </div>
              ))}
            </div>

            <SectieTitel>Randvoorwaarden — eerlijk gezegd</SectieTitel>
            <div className="flex flex-col gap-2">
              {[
                "De app moet sneller zijn dan papier, anders wint papier. Begin met één ploeg en één klant.",
                "Vul het fabriekspaspoort samen met de klant in bij de eerstvolgende klus — wacht niet tot ze het zelf doen.",
                "Beleg eigenaarschap van data en proces intern. Het systeem is van het bedrijf, niet van de bouwer.",
                "Meet de KPI's vanaf week één, maar publiceer ze pas op de website als ze echt zijn.",
              ].map((t) => (
                <div key={t} className="bg-white rounded-lg border px-4 py-3 flex items-start gap-2.5" style={{ borderColor: "#DDE1E4" }}>
                  <AlertTriangle size={15} className="mt-0.5 shrink-0" style={{ color: C.amber }} />
                  <span className="text-sm" style={{ color: C.inkt }}>{t}</span>
                </div>
              ))}
            </div>
          </div>
        )}
      </main>

      <footer className="max-w-6xl mx-auto px-4 py-5 text-xs" style={{ color: C.grijs }}>
        Cijfers rekenen live mee met de bonnen die u in deze demo doorloopt. Bedragen zijn indicatief.
      </footer>
    </div>
  );
}

/* ================= APP SHELL + KETENSPOOR ================= */

const KETEN = [
  { id: "aanvraag", l: "Aanvraag", rol: "klant" },
  { id: "ingepland", l: "Ingepland", rol: "planning" },
  { id: "uitvoering", l: "In uitvoering", rol: "ploeg" },
  { id: "getekend", l: "Getekend", rol: "ploeg" },
  { id: "gefactureerd", l: "Factuur", rol: "planning" },
];

// Deze fictieve demo-kalender beweegt met de actuele week mee.
// Bewijs- en certificaatdatums worden NIET aangepast (die moeten zichtbaar verlopen).
const DEMO_VERSCHIL = dagenTot("2026-08-03", maandagVan(VANDAAG_ISO));
const demoShift = (iso) => /^\d{4}-\d{2}-\d{2}$/.test(iso||'') ? plusDagen(iso, DEMO_VERSCHIL) : iso;
const demoMetNieuweDatum = (lijst,velden) => lijst.map(x => {
  const nieuw={...x};for(const k of velden)if(nieuw[k])nieuw[k]=demoShift(nieuw[k]);return nieuw;
});
const START_STATE = {
  aanvragen: START_AANVRAGEN, bonnen: START_BONNEN.map(x=>({...x,datum:demoShift(x.datum),dag:x.datum ? labelKort(demoShift(x.datum)) : x.dag})),
  bezetting: Object.fromEntries(Object.entries(START_BEZETTING).map(([k,v])=>[k.replace(/\d{4}-\d{2}-\d{2}/g,x=>demoShift(x)),v])),
  reserveringen: demoMetNieuweDatum(START_RESERVERINGEN,['van','tot']),
  medewerkers: START_MEDEWERKERS.map(x=>({...x,afwezigheden:demoMetNieuweDatum(x.afwezigheden||[],['van','tot'])})),
  materieel: START_MATERIEEL.map(x=>({...x,onderhoud:demoMetNieuweDatum(x.onderhoud||[],['van','tot'])})),
  opdrachten: demoMetNieuweDatum(START_OPDRACHTEN,['van','tot']),
  klanten: KLANTEN_SEED,   // wordt altijd door de server geseed; hier alleen als vorm
};
const MODULES = {
  cockpit: ["Overzicht", Layers], planning: ["Planning", CalendarDays], ploeg: ["Werkbonnen", HardHat],
  compliance: ["Compliance", ShieldCheck], klanten: ["Klanten", Building2], klant: ["Klant & website", Globe], directie: ["Directie", TrendingUp],
};
const TOEGANG = {
  management: ["cockpit", "planning", "ploeg", "compliance", "klanten", "klant", "directie"],
  binnendienst: ["cockpit", "planning", "ploeg", "compliance", "klanten", "klant"],
  werkvoorbereiding: ["cockpit", "planning", "ploeg", "compliance", "klanten", "klant"],
  buitendienst: ["ploeg"],
  klant: ["klant"],
};
const ROLLEN = Object.keys(MODULES);
function rolUitUrl(toegestaan = ROLLEN) {
  const h = (typeof location !== "undefined" ? location.hash : "").replace(/^#\/?/, "").split("/")[0];
  return toegestaan.includes(h) ? h : toegestaan[0];
}

export default function App({ gebruiker, uitloggen }) {
  const sync = useGedeeldeState(START_STATE);
  if (!sync.state) {
    return (
      <div className="cw-splash">
        <img src="/clearwork-symbol.svg" alt="" />
        <span>{sync.fout || "Gegevens laden…"}</span>
      </div>
    );
  }
  return <AppKern sync={sync} gebruiker={gebruiker} uitloggen={uitloggen} />;
}

function GebruikerMenu({ gebruiker, klant, uitloggen, sync, toon }) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  useEffect(() => {
    if (!open) return undefined;
    const weg = (e) => { if (!ref.current?.contains(e.target)) setOpen(false); };
    const esc = (e) => { if (e.key === "Escape") setOpen(false); };
    document.addEventListener("mousedown", weg); document.addEventListener("keydown", esc);
    return () => { document.removeEventListener("mousedown", weg); document.removeEventListener("keydown", esc); };
  }, [open]);
  const sub = gebruiker.rol === "klant" ? (klant?.naam || "Klant") : ROL_NAAM[gebruiker.rol];
  return (
    <div className="cw-user" ref={ref}>
      <button onClick={() => setOpen((x) => !x)} aria-haspopup="menu" aria-expanded={open} aria-label="Gebruikersmenu">
        <span className="cw-avatar">{initialen(gebruiker.naam)}</span>
        <span className="cw-user-tekst"><b>{gebruiker.naam.replace(/\s*\(.*\)/, "")}</b><small>{sub}</small></span>
      </button>
      {open && (
        <div className="cw-user-menu" role="menu">
          <header><b>{gebruiker.naam}</b><small>{gebruiker.email} · {sub}</small></header>
          <a href="/workspace" role="menuitem"><Briefcase size={16} /> Werkruimte (opdrachtdossiers)</a>
          {gebruiker.rol === "management" && <a href="/api/export" role="menuitem"><Download size={16} /> Export JSON-back-up</a>}
          {gebruiker.rol === "management" && (
            <button role="menuitem" onClick={async () => { setOpen(false); if (confirm("Alle demo-gegevens terugzetten? Dit beïnvloedt alle gebruikers.")) { try { await sync.reset(); toon("Demo opnieuw geïnitialiseerd."); } catch (e) { toon("Reset geweigerd: " + e.message); } } }}><RotateCcw size={16} /> Demo resetten</button>
          )}
          <button role="menuitem" className="uit" onClick={uitloggen}><XCircle size={16} /> Uitloggen</button>
        </div>
      )}
    </div>
  );
}

function AppKern({ sync, gebruiker, uitloggen }) {
  const toegestaan = TOEGANG[gebruiker.rol] || ["klant"];
  const isKlant = gebruiker.rol === "klant";
  const [rol, setRolState] = useState(() => rolUitUrl(toegestaan));
  const setRol = (r) => { if (!toegestaan.includes(r)) r = toegestaan[0]; setRolState(r); window.scrollTo({ top: 0 }); if (location.hash !== `#/${r}`) history.replaceState(null, "", `#/${r}`); };
  useEffect(() => {
    if (location.hash !== `#/${rol}`) history.replaceState(null, "", `#/${rol}`);
    const opHash = () => setRolState(rolUitUrl(toegestaan));
    window.addEventListener("hashchange", opHash);
    return () => window.removeEventListener("hashchange", opHash);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const [klantScherm, setKlantScherm] = useState(isKlant ? "portaal" : "website");
  const [wizardMode, setWizardMode] = useState(null);
  const [wizardWerk, setWizardWerk] = useState("");
  const [wizardKlant, setWizardKlant] = useState(null);
  const [sitePagina, setSitePagina] = useState("home");
  const [menuOpen, setMenuOpen] = useState(false);
  const { aanvragen, bonnen, bezetting, reserveringen, medewerkers, materieel, opdrachten } = sync.state;
  const klanten = sync.state.klanten || [];
  KLANTEN_ACTUEEL = klanten;
  const eigenKlant = isKlant ? klanten.find((k) => k.id === gebruiker.klantId) || null : null;
  const [portaalKlantId, setPortaalKlantId] = useState(null);
  const portaalKlant = eigenKlant || klanten.find((k) => k.id === portaalKlantId) || klanten[0] || null;
  const setAanvragen = (u) => sync.zet("aanvragen", u);
  const setBonnen = (u) => sync.zet("bonnen", u);
  const setBezetting = (u) => sync.zet("bezetting", u);
  const setReserveringen = (u) => sync.zet("reserveringen", u);
  const setMedewerkers = (u) => sync.zet("medewerkers", u);
  const setMaterieel = (u) => sync.zet("materieel", u);
  const setOpdrachten = (u) => sync.zet("opdrachten", u);
  const setKlanten = (u) => sync.zet("klanten", u);
  const zetKlant = (k) => { setKlanten((lijst) => lijst.map((x) => (x.id === k.id ? k : x))); meld(`Fabriekspaspoort ${k.naam} bijgewerkt (${paspoortScore(k).pct}% compleet).`); };
  const [melding, setMelding] = useState(null);
  const [volgNr, setVolgNr] = useState(null);
  const meldTimer = useRef(null);

  const toon = (t) => { setMelding(t); clearTimeout(meldTimer.current); meldTimer.current = setTimeout(() => setMelding(null), 6000); };
  const meld = (t) => { toon(t); sync.meld(rol, t); };

  // Meldingen van andere apparaten (bv. ploeg tekent een bon terwijl planning meekijkt)
  const laatsteExtern = sync.info.laatsteExtern;
  useEffect(() => { if (laatsteExtern && !isKlant) toon(`${ROLNAMEN_DEMO[laatsteExtern.rol] || "Elders"} · ${laatsteExtern.tekst}`); }, [laatsteExtern?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const dienIn = (f, wp, extra = {}) => {
    const hoogste = aanvragen.reduce((m, a) => Math.max(m, Number(String(a.nr).match(/(\d+)$/)?.[1] || 0)), Math.max(340, sync.info.hoogsteNr || 0));
    const nr = (f.mode === "spoed" ? `SPOED-${VANDAAG_ISO.slice(0,4)}-` : `AV-${VANDAAG_ISO.slice(0,4)}-`) + String(hoogste+1).padStart(4,'0');
    const bekend = eigenKlant || (f.klantId && klanten.find((k) => k.id === f.klantId)) || zoekKlant(f.fabriek, klanten);
    const nieuw = {
      nr, type: f.mode === "spoed" ? "spoed" : "gepland", klant: bekend ? bekend.naam : f.fabriek.split("—")[0].trim(),
      asset: f.asset || "OVERIG", status: "nieuw", titel: `${wp.werk ? wp.werk.naam : "Werkzaamheden"} ${f.asset || ""}`.trim(),
      binnen: "zojuist", werk: wp.werk ? wp.werk.naam : "Werkzaamheden", product: f.product,
      asn: (() => { const p = productenVoor(f).find((x) => x.naam === f.product); return p?.asnStatus === "geregeld" ? `${p.asn} ✓` : (p?.asn || "Onbekend"); })(),
      crew: wp.crew.map((c) => ({ rol: c.rol, vast: c.vast })),
      middelen: wp.middelen.map((m) => m.naam),
      uren: wp.uren, manuren: wp.manuren,
      blokkades: wp.blokkades.map((b) => b.titel), aandacht: wp.aandacht.map((x) => x.titel),
      contact: f.contact, tel: f.goedkeurderTel || "—", besloten: f.besloten === "ja", atex: f.atex === "ja",
      zichtlijnNee: f.zichtlijn === "nee", paspoort: f.bekendeKlant === "ja",
      locatie: f.afdeling || "Op terrein", goedkeurder: f.goedkeurder, goedkeurderTel: f.goedkeurderTel,
      po: f.po || "", datumWens: f.datum || "", omschrijving: f.omschrijving || "",
      bijlagen: [...(f.msdsBestand ? [f.msdsBestand] : []), ...(f.fotosBijlagen || [])],
      ...(extra.bron ? { viaAi: extra.bron, nogNavragen: extra.ontbreekt || [], origineel: extra.origineel } : {}),
    };
    setAanvragen((o) => [nieuw, ...o]);
    setVolgNr(nr);
    meld(`${nr} staat klaar bij Planning.`);
    return nr;
  };

  const dienVerhuur = (f) => {
    const hoogste = aanvragen.reduce((m,a)=>Math.max(m,Number(String(a.nr).match(/(\d+)$/)?.[1]||0)),Math.max(340,sync.info.hoogsteNr||0));
    const nr=`VH-${VANDAAG_ISO.slice(0,4)}-${String(hoogste+1).padStart(4,'0')}`;
    const nieuw={ nr, type:'gepland', dienst:'verhuur', status:'nieuw', klant:eigenKlant?eigenKlant.naam:f.klant, titel:`Verhuur · ${f.categorie}`, binnen:'zojuist', werk:'Machineverhuur', asset:'VERHUUR', product:'Niet van toepassing', asn:'n.v.t.', crew:[], middelen:[f.categorie], uren:8, manuren:0, blokkades:[], aandacht:['Beschikbaarheid, prijs, voorwaarden en eventueel bedieningscertificaat bevestigen'], contact:f.contact, tel:f.tel||'', email:f.email, locatie:f.opmerking||'Nog vast te stellen', datumWens:f.van, datumTot:f.tot, bediening:f.bediening, transport:f.transport, besloten:false, atex:false, paspoort:false, omschrijving:f.opmerking||''};
    setAanvragen(x=>[nieuw,...x]); meld(`Verhuuraanvraag ${nr} voor ${f.categorie} opgeslagen en zichtbaar in Planning.`);return nr;
  };
  const startAanvraag = (mode='gepland',werksoort='',klant=null) => {
    setWizardMode(mode); setWizardWerk(werksoort||''); setWizardKlant(klant); setKlantScherm('wizard'); setRol('klant');
  };
  const openVerhuur = () => { setSitePagina('verhuur');setKlantScherm('website');setRol('klant'); };

  const planIn = (a, wagen, dagen, mensen) => {
    const toegewezen = (mensen || []).filter(Boolean);
    const man = toegewezen.length || a.crew.length;
    const opdrachtNr = a.nr.replace("AV", "OP").replace("SPOED", "OP");
    const meerdaags = dagen.length > 1;

    // Capaciteit vastleggen per dag
    setBezetting((o) => {
      const kopie = { ...o };
      dagen.forEach((d) => {
        kopie[`${wagen.id}-${d}`] = {
          titel: `${a.asset} ${a.werk.toLowerCase()}`,
          klant: a.klant.split(" ")[0], type: a.type, man,
          mensen: toegewezen.map((m) => m.id).filter(Boolean),
          namen: toegewezen.map((m) => m.naam).filter(Boolean),
        };
      });
      return kopie;
    });

    // Opdracht als overkoepelende laag
    setOpdrachten((o) => [{
      nr: opdrachtNr, aanvraagNr: a.nr, klant: a.klant, asset: a.asset, type: a.type,
      titel: a.titel, van: dagen[0], tot: dagen[dagen.length - 1],
      begrootManuren: a.uren * man * dagen.length,
      begrootBedrag: Math.round((a.uren * man * TARIEF + a.uren * WAGENTARIEF) * dagen.length / 10) * 10,
      contact: a.contact, tel: a.tel, meerwerk: [], weekstaten: [],
    }, ...o]);

    // Eén werkbon per werkdag
    const crewNamen = toegewezen.length
      ? toegewezen.map((m) => `${m.naam} — ${m.rol.toLowerCase()}`)
      : a.crew.map((c, i) => `${["M. de Boer", "K. Venema", "T. Wieringa", "S. Bosma"][i] || "Inzet"} — ${c.rol.toLowerCase()}`);

    const nieuweBonnen = dagen.map((d, i) => ({
      nr: a.nr.replace("AV", "WB") + (meerdaags ? `-${i + 1}` : ""),
      opdrachtNr, aanvraagNr: a.nr, asset: a.asset, klant: a.klant, status: "gepland", titel: a.titel,
      locatie: a.locatie, product: a.product, asn: a.asn, datum: d, dag: labelKort(d), wagen: wagen.naam,
      crew: crewNamen, middelen: a.middelen, besloten: a.besloten, atex: a.atex, zichtlijnNee: a.zichtlijnNee,
      goedkeurder: a.goedkeurder || a.contact, goedkeurderTel: a.goedkeurderTel || a.tel,
      seconden: 0, fotosVoor: 0, fotosNa: 0, materialen: {}, notitie: "", getekendOp: null,
      wagenuren: 0, man, meerdaags,
    }));
    setBonnen((o) => [...nieuweBonnen, ...o]);

    setAanvragen((o) => o.map((x) => (x.nr === a.nr ? { ...x, status: "ingepland" } : x)));
    if (volgNr === a.nr) setVolgNr(nieuweBonnen[0].nr);
    meld(meerdaags
      ? `${a.nr} ingepland als opdracht ${opdrachtNr}: ${dagen.length} werkdagen op ${wagen.naam}, ${labelKort(dagen[0])} t/m ${labelKort(dagen[dagen.length - 1])}.`
      : `${a.nr} ingepland op ${wagen.naam}, ${labelKort(dagen[0])} — ${toegewezen.map((m) => m.naam).join(", ")}.`);
  };

  const zetOpdracht = (o) => {
    setOpdrachten((lijst) => lijst.map((x) => (x.nr === o.nr ? o : x)));
  };

  const rondDagAf = (nr, data) => {
    setBonnen((o) => o.map((b) => (b.nr === nr ? { ...b, status: "afgerond", ...data, wagenuren: urenUit(data.seconden) } : b)));
    meld(`${nr} afgerond — telt mee op de weekstaat.`);
  };

  const tekenWeekstaat = (opdrachtNr, weekStart, data) => {
    const tijd = new Date().toLocaleTimeString("nl-NL", { hour: "2-digit", minute: "2-digit" });
    setOpdrachten((lijst) => lijst.map((o) => (o.nr === opdrachtNr ? {
      ...o,
      weekstaten: [...(o.weekstaten || []), {
        weekStart, getekendOp: `vandaag ${tijd}`, getekendDoor: data.naam,
        handtekening: data.handtekening, bonNrs: data.bonNrs,
      }],
    } : o)));
    setBonnen((lijst) => lijst.map((b) => (data.bonNrs.includes(b.nr)
      ? { ...b, status: "getekend", getekendOp: `vandaag ${tijd}`, getekendDoor: data.naam, handtekening: data.handtekening }
      : b)));
    meld(`Weekstaat week ${weeknummer(weekStart)} getekend door ${data.naam} — ${data.bonNrs.length} werkbonnen afgerond.`);
  };

  const factureerOpdracht = (opdrachtNr) => {
    setBonnen((lijst) => lijst.map((b) => (b.opdrachtNr === opdrachtNr && b.status === "getekend" ? { ...b, status: "gefactureerd" } : b)));
    meld(`Verzamelfactuur voor ${opdrachtNr} als concept geregistreerd (geen boekhoudkoppeling actief).`);
  };

  const behandelAanvraag = (nr, status, notitie) => {
    setAanvragen((o) => o.map((x) => (x.nr === nr ? { ...x, status, notitiePlanning: notitie } : x)));
    meld(status === "afgewezen" ? `${nr} afgewezen in Planning — klant nog persoonlijk informeren.` : `${nr}: vervolgcontact nodig — aanvraag gemarkeerd; geen bericht automatisch verstuurd.`);
  };

  const zetMedewerker = (p) => {
    setMedewerkers((o) => (o.some((x) => x.id === p.id) ? o.map((x) => (x.id === p.id ? p : x)) : [...o, p]));
    meld(`${p.naam} bijgewerkt — wijzigingen werken direct door in de planning.`);
  };

  const zetMaterieel = (w) => {
    setMaterieel((o) => (o.some((x) => x.id === w.id) ? o.map((x) => (x.id === w.id ? w : x)) : [...o, w]));
    meld(`${w.naam} bijgewerkt — keuringen en onderhoud werken direct door in de planning.`);
  };

  const zetReservering = (r) => {
    setReserveringen((o) => (o.some((x) => x.id === r.id) ? o.map((x) => (x.id === r.id ? r : x)) : [...o, r]));
    meld(`${r.titel}: ${r.status === "vast" ? "capaciteit definitief vastgelegd" : "als optie geblokkeerd"} van ${labelDatum(r.van)} tot ${labelDatum(r.tot)}.`);
  };

  const verwijderReservering = (id) => {
    setReserveringen((o) => o.filter((x) => x.id !== id));
    meld("Reservering vrijgegeven — de capaciteit is weer beschikbaar.");
  };

  const geefVrij = (slot) => {
    setBezetting((o) => {
      const kopie = { ...o };
      delete kopie[slot];
      return kopie;
    });
    meld("Dagdeel vrijgegeven — er is weer ruimte voor spoedwerk.");
  };

  const startBon = (nr) => setBonnen((o) => o.map((b) => (b.nr === nr ? { ...b, status: "uitvoering" } : b)));

  const tekenBon = (nr, data) => {
    setBonnen((o) => o.map((b) => (b.nr === nr ? {
      ...b, status: "getekend", ...data, wagenuren: urenUit(data.seconden),
      getekendOp: "vandaag " + new Date().toLocaleTimeString("nl-NL", { hour: "2-digit", minute: "2-digit" }),
      getekendDoor: data.getekendDoor || b.goedkeurder,
    } : b)));
    meld(`${nr} getekend — opleverrapport als PDF beschikbaar in het klantportaal.`);
  };

  const factureer = (nr) => {
    setBonnen((o) => o.map((b) => (b.nr === nr ? { ...b, status: "gefactureerd" } : b)));
    meld(`${nr} als conceptfactuur geregistreerd (geen boekhoudkoppeling actief).`);
  };

  const volgBon = bonnen.find((b) => b.nr === volgNr);
  const volgAanvraag = aanvragen.find((a) => a.nr === volgNr);
  const ketenStap = volgBon
    ? { gepland: 1, uitvoering: 2, getekend: 3, gefactureerd: 4 }[volgBon.status]
    : volgAanvraag ? (volgAanvraag.status === "nieuw" ? 0 : 1) : -1;

  // Navigatie per rol. Een klant ziet alleen het eigen portaal, de aanvraagwizard en de website.
  const navigatie = isKlant
    ? [["portaal", "Mijn portaal", ShieldCheck], ["wizard", "Aanvraag doen", Plus], ["website", "Diensten & verhuur", Globe]]
    : toegestaan.map((id) => [id, ...MODULES[id]]);
  const actief = isKlant ? (klantScherm === "wizard" ? "wizard" : klantScherm) : rol;
  const kies = (id) => {
    setMenuOpen(false);
    if (isKlant) { if (id === "wizard") startAanvraag("gepland", "", null); else { setKlantScherm(id); if (id === "website") setSitePagina("home"); window.scrollTo({ top: 0 }); } return; }
    if (id === "klant") setKlantScherm("website");
    setRol(id);
  };
  const navKnop = ([id, naam, Icon]) => <button key={id} onClick={() => kies(id)} className={"cw-nav-item " + (actief === id ? "active" : "")} aria-current={actief === id ? "page" : undefined}><Icon size={16} />{naam}</button>;
  const tabbar = navigatie.length > 1 ? navigatie.slice(0, 5) : [];
  const syncLabel = { live: sync.info.aanwezig > 1 ? `Live · ${sync.info.aanwezig}` : "Live", opslaan: "Opslaan…", verbinding: "Verbinden…", fout: "Niet opgeslagen", laden: "Laden…" }[sync.status] || "Live";
  const naarPortaal = (k) => { setPortaalKlantId(k.id); setKlantScherm("portaal"); setRol("klant"); };

  return <div className={"cw-app" + (tabbar.length ? " met-tabbar" : "")} style={{ fontFamily: "'Inter',sans-serif" }}>
    <header className="cw-shell"><div className="cw-nav-wrap">
      <button className="cw-brand" onClick={() => kies(navigatie[0][0])} title="Naar start">
        <img className="cw-brand-mark" src="/clearwork-symbol.svg" alt="" />
        <div><div className="cw-brand-name">clearwork<span style={{ color: "#2d885b" }}>.</span></div><div className="cw-brand-tag">INDUSTRIAL OPERATIONS</div></div>
        <div className="cw-brand-split" />
        <img className="cw-brand-company" src="/industrie-service-logo.png" alt="Industrie Service B.V." />
      </button>
      <nav className="cw-nav-items" aria-label="Hoofdnavigatie">{navigatie.map(navKnop)}</nav>
      <div className="cw-nav-right">
        <span className={"cw-sync " + sync.status} title="Verbinding met de server"><i className="cw-sync-dot" />{syncLabel}</span>
        <GebruikerMenu gebruiker={gebruiker} klant={eigenKlant} uitloggen={uitloggen} sync={sync} toon={toon} />
        {navigatie.length > 1 && <button className="cw-icon-btn cw-mobile-menu" onClick={() => setMenuOpen((x) => !x)} aria-label="Open navigatie" aria-expanded={menuOpen}>{menuOpen ? <X size={19} /> : <Menu size={19} />}</button>}
      </div>
    </div>
    {menuOpen && <nav className="cw-mobile-links" aria-label="Mobiele navigatie">{navigatie.map(navKnop)}<a className="cw-nav-item" href="/workspace"><Briefcase size={16} /> Werkruimte</a></nav>}
    </header>
    {sync.fout && <div className="cw-alert-bar" role="alert"><div><AlertTriangle size={16} />{sync.fout}<button onClick={sync.wisFout} aria-label="Melding sluiten"><X size={15} /></button></div></div>}
    {melding && <div className="cw-toast" role="status"><CheckCircle2 size={19} />{melding}<button onClick={() => setMelding(null)} aria-label="Melding sluiten"><X size={15} /></button></div>}
    {rol === "cockpit" && <CommandCenter data={sync.state} info={sync.info} setRol={setRol} startAanvraag={startAanvraag} openVerhuur={openVerhuur} />}
    {rol === "compliance" && <ComplianceCenter medewerkers={medewerkers} materieel={materieel} aanvragen={aanvragen} setRol={setRol} />}
    {rol === "klanten" && <Klantenbestand klanten={klanten} setKlanten={setKlanten} aanvragen={aanvragen} opdrachten={opdrachten} bonnen={bonnen} meld={meld} magBeheren={["management", "binnendienst", "werkvoorbereiding"].includes(gebruiker.rol)} openPortaal={naarPortaal} nieuweAanvraag={(k) => startAanvraag("gepland", "", k)} />}
    {rol === "klant" && klantScherm === "website" && <Website startPagina={sitePagina} naarWizard={(m, w) => startAanvraag(m, w, null)} naarPortaal={() => setKlantScherm("portaal")} dienVerhuur={dienVerhuur} />}
    {rol === "klant" && klantScherm === "wizard" && <Wizard key={`${wizardMode}-${wizardWerk}-${wizardKlant?.id || ""}`} startMode={wizardMode} startWerk={wizardWerk} klanten={klanten} eigenKlant={eigenKlant} startKlant={wizardKlant} terug={() => setKlantScherm(isKlant ? "portaal" : wizardKlant ? "website" : "website")} dienIn={dienIn} />}
    {rol === "klant" && klantScherm === "portaal" && <Portaal klant={portaalKlant} klanten={klanten} kiesKlant={isKlant ? null : setPortaalKlantId} bonnen={bonnen} opdrachten={opdrachten} aanvragen={aanvragen} gebruiker={gebruiker} zetKlant={zetKlant} terug={() => setKlantScherm("website")} nieuweAanvraag={(m) => startAanvraag(m, "", isKlant ? null : portaalKlant)} />}
    {rol === "planning" && <Planbord dienIn={dienIn} aanvragen={aanvragen} bonnen={bonnen} bezetting={bezetting} reserveringen={reserveringen} opdrachten={opdrachten} medewerkers={medewerkers} materieel={materieel} planIn={planIn} factureer={factureer} factureerOpdracht={factureerOpdracht} behandelAanvraag={behandelAanvraag} geefVrij={geefVrij} zetReservering={zetReservering} verwijderReservering={verwijderReservering} zetMedewerker={zetMedewerker} zetMaterieel={zetMaterieel} zetOpdracht={zetOpdracht} />}
    {rol === "ploeg" && <WerkbonApp bonnen={gebruiker.rol === "buitendienst" ? bonnen.filter((b) => !b.crew?.length || b.crew.some((c) => c.startsWith(gebruiker.naam))) : bonnen} opdrachten={opdrachten} startBon={startBon} tekenBon={tekenBon} tekenWeekstaat={tekenWeekstaat} rondDagAf={rondDagAf} gebruiker={gebruiker} syncStatus={sync.status} />}
    {rol === "directie" && <Directie bonnen={bonnen} aanvragen={aanvragen} bezetting={bezetting} materieel={materieel} info={sync.info} klanten={klanten} />}
    {tabbar.length > 0 && <nav className="cw-tabbar" aria-label="Snelle navigatie">{tabbar.map(([id, naam, Icon]) => <button key={id} onClick={() => kies(id)} className={actief === id ? "on" : ""} aria-current={actief === id ? "page" : undefined}><Icon size={19} /><span>{naam}</span></button>)}</nav>}
  </div>;
}
