// Klantenbestand met fabriekspaspoorten.
// Gedeeld door server (seed + autorisatie) en frontend (portaal, intake, beheer).
// LET OP: alle bedrijven, personen, telefoonnummers en installaties hieronder zijn
// FICTIEF en uitsluitend bedoeld als demonstratie. Echte klanten voert u in via Klantenbestand.

export const PBM_LIJST = ["Helm", "Veiligheidsbril", "Gehoorbescherming", "Veiligheidsschoenen S3", "Lange kleding", "Hi-vis hesje", "Haarnet", "Gelaatsscherm", "Zuurpak", "Gasdetector", "Valbeveiliging", "Adembescherming"];

export const SECTOREN = ["Chemie", "Coatings & verf", "Havenlogistiek & opslag", "Energie", "Zout & mineralen", "Voedingsmiddelen", "Recycling", "Datacenter", "Overig"];

const nu = "2026-11-24";

export const KLANTEN_SEED = [
  {
    id: "noordchem", naam: "NoordChem B.V.", aliassen: ["NoordChem", "NoordChem B.V.", "Chemie Park Delfzijl"],
    sector: "Chemie", status: "raamcontract", contract: "Raamcontract t/m dec 2027 · spoed 24/7",
    locatie: "Chemie Park Delfzijl", adres: "Parkweg 12 (fictief)", plaats: "Delfzijl", afstand: 25,
    kleur: "#1d7b4f",
    contacten: [
      { naam: "J. Veldkamp", rol: "Maintenance planner", tel: "06 12 34 56 78", email: "j.veldkamp@noordchem.example", goedkeurder: true },
      { naam: "A. Mulder", rol: "Utilities supervisor", tel: "06 23 45 67 89", email: "a.mulder@noordchem.example", goedkeurder: true },
      { naam: "Wachtgebouw Poort 3", rol: "Meldpunt 24/7", tel: "0596 00 11 22", email: "", goedkeurder: false },
    ],
    toegang: { poort: "Poort 3", melden: "Melden bij wachtgebouw Poort 3, afdeling Utilities", werktijden: "07:00–16:00, spoed 24/7", veiligheidsfilm: "ja", instructie: "Veiligheidsfilm verplicht, 1 jaar geldig. Badge ophalen met ID-bewijs.", parkeren: "Wagenpark P2, materieel tot aan werkplek na vrijgave" },
    veiligheid: { pbm: ["Helm", "Veiligheidsbril", "Gehoorbescherming", "Veiligheidsschoenen S3", "Lange kleding", "Hi-vis hesje"], extraPbm: "Bij NaOH: gelaatsscherm + zuurpak", atex: "nee", atexToelichting: "ATEX zone 2 rond R-301; overig terrein geen zone", aarding: "ja", vrijgave: "Vrijgavemeting en werkvergunning door NoordChem operations", gasmeting: "Bij besloten ruimte altijd vooraf, door klant" },
    installaties: [
      { id: "TK-101", naam: "Opslagtank natronloog 50%", type: "Opslagtank 120 m³", locatie: "Tankput Noord", status: "aandacht", laatste: "30 jun 2026", volgende: "11 aug 2026" },
      { id: "R-301", naam: "Reactor batchproces", type: "Reactor 45 m³", locatie: "Hal 3", status: "gepland", laatste: "14 feb 2026", volgende: "Stop 4–8 aug" },
      { id: "P-204", naam: "Koelwaterpomp", type: "Centrifugaalpomp", locatie: "Pompkelder", status: "ok", laatste: "22 jul 2026", volgende: "okt 2026" },
      { id: "WB-12", naam: "Warmtewisselaar koelcircuit", type: "Platenwisselaar", locatie: "Hal 2", status: "ok", laatste: "18 jul 2026", volgende: "jan 2027" },
      { id: "RIO-N", naam: "Rioolstelsel noordterrein", type: "Bedrijfsriolering", locatie: "Noordterrein", status: "ok", laatste: "9 jul 2026", volgende: "sep 2026" },
      { id: "L-118", naam: "Procesleiding natronloog", type: "Leiding DN80 met tracing", locatie: "Pijpenbrug Noord", status: "aandacht", laatste: "19 feb 2026", volgende: "Na controle tracing" },
    ],
    producten: [
      { naam: "Natronloog 50% (NaOH)", asn: "ASN 0854-NL-26", status: "geregeld", msds: true, agressief: true },
      { naam: "Koelwaterslib", asn: "ASN 0712-NL-26", status: "geregeld", msds: true, agressief: false },
      { naam: "Zwavelhoudende slurry", asn: "Analyse loopt — verwacht 5 aug", status: "loopt", msds: true, agressief: false },
      { naam: "Proceswater / spoelwater", asn: "ASN 0341-NL-26", status: "geregeld", msds: true, agressief: false },
    ],
    afvoer: { bedrijfswater: "Put 14B, noordzijde", lossenIntern: "ja", lossenExtern: "Via erkend verwerker Farmsum", verwerker: "Erkend verwerker (ASN per stroom)" },
    regels: ["Geen werk zonder getekende werkvergunning", "Mangat alleen open met mangatwacht en gasmeting", "Roken alleen in rookhokje bij P2", "Mobiele telefoon niet in ATEX-zone"],
    bijgewerkt: nu,
  },
  {
    id: "delta-coatings", naam: "Delta Coatings B.V.", aliassen: ["Delta Coatings", "Delta Coatings B.V."],
    sector: "Coatings & verf", status: "actief", contract: "Losse opdrachten · jaarstop sept",
    locatie: "Industrieterrein Farmsum", adres: "Verfstraat 4 (fictief)", plaats: "Farmsum", afstand: 4,
    kleur: "#437b98",
    contacten: [
      { naam: "R. de Wit", rol: "Productieleider", tel: "06 31 22 44 10", email: "r.dewit@deltacoatings.example", goedkeurder: true },
      { naam: "S. Kramer", rol: "Inkoop", tel: "0596 22 33 44", email: "inkoop@deltacoatings.example", goedkeurder: false },
    ],
    toegang: { poort: "Hoofdingang", melden: "Receptie, bezoekersregistratie", werktijden: "06:00–22:00 (2 ploegen)", veiligheidsfilm: "nee", instructie: "Toolboxinstructie bij receptie (15 min)", parkeren: "Laad- en losdock Hal A" },
    veiligheid: { pbm: ["Helm", "Veiligheidsbril", "Veiligheidsschoenen S3", "Lange kleding", "Adembescherming"], extraPbm: "Oplosmiddeldampen: adembescherming A2", atex: "ja", atexToelichting: "ATEX zone 1 in mengruimte, zone 2 in Hal A", aarding: "ja", vrijgave: "Werkvergunning door productieleider", gasmeting: "" },
    installaties: [
      { id: "MENG-04", naam: "Mengvat 4", type: "Mengvat 8 m³ RVS", locatie: "Hal A", status: "aandacht", laatste: "2 mei 2026", volgende: "Na productiewissel" },
      { id: "FLT-02", naam: "Afzuigfilter spuitcabine", type: "Cassettefilter", locatie: "Hal B", status: "ok", laatste: "10 sep 2026", volgende: "mrt 2027" },
    ],
    producten: [
      { naam: "Watergedragen verfresten", asn: "", status: "geen", msds: true, agressief: false },
      { naam: "Oplosmiddelhoudend spoelwater", asn: "", status: "geen", msds: false, agressief: true },
    ],
    afvoer: { bedrijfswater: "", lossenIntern: "nee", lossenExtern: "Extern afvoeren, verwerker nog bepalen", verwerker: "" },
    regels: ["Geen vonkend gereedschap in mengruimte", "Werken in Hal A alleen buiten productietijd"],
    bijgewerkt: "2026-09-02",
  },
  {
    id: "eemsport", naam: "Eemsport Chemicals", aliassen: ["Eemsport", "Eemsport Chemicals", "Eemsport Chemicals B.V."],
    sector: "Havenlogistiek & opslag", status: "actief", contract: "Losse opdrachten",
    locatie: "Eemshaven, kade Oost", adres: "Kadeweg 30 (fictief)", plaats: "Eemshaven", afstand: 38,
    kleur: "#c38a17",
    contacten: [
      { naam: "P. Hendriks", rol: "Terreinbeheer", tel: "06 41 22 87 90", email: "p.hendriks@eemsport.example", goedkeurder: true },
    ],
    toegang: { poort: "Poort Kade Oost", melden: "Portiersloge, ISPS-havenpas verplicht", werktijden: "07:00–17:00", veiligheidsfilm: "ja", instructie: "ISPS-pas 48 uur vooraf aanvragen met namen + kentekens", parkeren: "" },
    veiligheid: { pbm: ["Helm", "Veiligheidsschoenen S3", "Hi-vis hesje"], extraPbm: "Reddingsvest binnen 2 m van de kade", atex: "nee", atexToelichting: "", aarding: "", vrijgave: "", gasmeting: "" },
    installaties: [
      { id: "RIO-N", naam: "Rioolstelsel noordterrein", type: "Bedrijfsriolering, putten 1–12", locatie: "Noordterrein", status: "aandacht", laatste: "mrt 2026", volgende: "z.s.m." },
    ],
    producten: [
      { naam: "Slib uit rioolputten", asn: "", status: "geen", msds: false, agressief: false },
    ],
    afvoer: { bedrijfswater: "", lossenIntern: "nee", lossenExtern: "Extern afvoeren", verwerker: "" },
    regels: ["ISPS-procedure haventerrein", "Kade alleen met reddingsvest"],
    bijgewerkt: "2026-06-11",
  },
  {
    id: "noorderlicht-energie", naam: "Noorderlicht Energie B.V.", aliassen: ["Noorderlicht Energie", "Noorderlicht"],
    sector: "Energie", status: "raamcontract", contract: "Raamcontract revisies 2026–2028",
    locatie: "Centrale Eemshaven", adres: "Energieweg 1 (fictief)", plaats: "Eemshaven", afstand: 40,
    kleur: "#2d6a8f",
    contacten: [
      { naam: "M. Bakker", rol: "Revisiecoördinator", tel: "06 55 10 20 30", email: "m.bakker@noorderlicht.example", goedkeurder: true },
      { naam: "Controlekamer", rol: "Meldpunt 24/7", tel: "0596 77 88 99", email: "", goedkeurder: false },
    ],
    toegang: { poort: "Hoofdpoort", melden: "Contractorsbalie, sleutelplan via controlekamer", werktijden: "07:00–16:00, revisie 24/7 in ploegen", veiligheidsfilm: "ja", instructie: "Site-instructie + VCA VOL verplicht. LOTO via controlekamer.", parkeren: "Contractorsterrein C" },
    veiligheid: { pbm: ["Helm", "Veiligheidsbril", "Gehoorbescherming", "Veiligheidsschoenen S3", "Lange kleding", "Hi-vis hesje", "Valbeveiliging"], extraPbm: "Vlamvertragende kleding bij ketelhuis", atex: "ja", atexToelichting: "ATEX zone 2 rond gasontvangststation", aarding: "ja", vrijgave: "LOTO + werkvergunning controlekamer", gasmeting: "Bij ketelinspectie door klant" },
    installaties: [
      { id: "KET-1", naam: "Stoomketel unit 1", type: "Ketel 620 MW", locatie: "Ketelhuis", status: "gepland", laatste: "apr 2025", volgende: "Revisie voorjaar 2027" },
      { id: "KT-A", naam: "Koeltoren A", type: "Natte koeltoren", locatie: "Oostzijde", status: "ok", laatste: "jun 2026", volgende: "jun 2027" },
      { id: "AS-SILO", naam: "Vliegassilo", type: "Silo 2.500 m³", locatie: "Asafvoer", status: "ok", laatste: "aug 2026", volgende: "feb 2027" },
    ],
    producten: [
      { naam: "Vliegas", asn: "ASN 1102-NL-26", status: "geregeld", msds: true, agressief: false },
      { naam: "Ketelsteen / slakken", asn: "ASN 1103-NL-26", status: "geregeld", msds: true, agressief: false },
      { naam: "Koeltorenslib", asn: "ASN 1104-NL-26", status: "geregeld", msds: true, agressief: false },
    ],
    afvoer: { bedrijfswater: "Opvangbassin west", lossenIntern: "ja", lossenExtern: "Via asafvoer klant", verwerker: "Via klant" },
    regels: ["LOTO verplicht vóór elke ingreep", "Hoogwerkerwerk alleen met tweede persoon", "Ketelhuis: hitte-instructie"],
    bijgewerkt: "2026-10-30",
  },
  {
    id: "zoutkust", naam: "Zoutkust Minerals B.V.", aliassen: ["Zoutkust", "Zoutkust Minerals"],
    sector: "Zout & mineralen", status: "actief", contract: "Onderhoudscontract filters",
    locatie: "Industrieterrein Oosterhorn", adres: "Pekelweg 9 (fictief)", plaats: "Farmsum", afstand: 6,
    kleur: "#6b6f9a",
    contacten: [
      { naam: "L. Smit", rol: "Technische dienst", tel: "06 70 80 90 11", email: "l.smit@zoutkust.example", goedkeurder: true },
    ],
    toegang: { poort: "Poort Oost", melden: "Technische dienst, gebouw 2", werktijden: "07:30–16:30", veiligheidsfilm: "ja", instructie: "Introductie bij eerste bezoek (20 min)", parkeren: "Bij gebouw 2" },
    veiligheid: { pbm: ["Helm", "Veiligheidsbril", "Gehoorbescherming", "Veiligheidsschoenen S3", "Lange kleding", "Adembescherming"], extraPbm: "Stofmasker FFP2 bij filterwissel", atex: "nee", atexToelichting: "", aarding: "ja", vrijgave: "Werkvergunning technische dienst", gasmeting: "" },
    installaties: [
      { id: "FLT-11", naam: "Doekenfilter droger", type: "Doekenfilter 240 slangen", locatie: "Droogtoren", status: "gepland", laatste: "mei 2026", volgende: "nov 2026" },
      { id: "VD-3", naam: "Verdamper 3", type: "Verdamper", locatie: "Hal Kristallisatie", status: "ok", laatste: "feb 2026", volgende: "feb 2027" },
    ],
    producten: [
      { naam: "Zoutstof / filterkoek", asn: "ASN 0920-NL-26", status: "geregeld", msds: true, agressief: false },
      { naam: "Pekelresten", asn: "ASN 0921-NL-26", status: "geregeld", msds: true, agressief: true },
    ],
    afvoer: { bedrijfswater: "Put P-7", lossenIntern: "ja", lossenExtern: "", verwerker: "" },
    regels: ["Zout is corrosief voor materieel: na afloop spoelen", "Droogtoren alleen bij stilstand betreden"],
    bijgewerkt: "2026-10-01",
  },
  {
    id: "hunzedal", naam: "Hunzedal Zetmeel B.V.", aliassen: ["Hunzedal", "Hunzedal Zetmeel"],
    sector: "Voedingsmiddelen", status: "actief", contract: "Campagne sep–mrt · losse opdrachten",
    locatie: "Fabriek Foxhol", adres: "Zetmeelkade 2 (fictief)", plaats: "Foxhol", afstand: 32,
    kleur: "#8a6d1f",
    contacten: [
      { naam: "H. Jansen", rol: "Hygiëne & onderhoud", tel: "06 12 98 76 54", email: "h.jansen@hunzedal.example", goedkeurder: true },
    ],
    toegang: { poort: "Expeditiepoort", melden: "Kantine expeditie, HACCP-registratie", werktijden: "24/7 tijdens campagne", veiligheidsfilm: "nee", instructie: "Hygiëne-instructie (HACCP) verplicht; geen sieraden", parkeren: "Expeditieterrein" },
    veiligheid: { pbm: ["Helm", "Veiligheidsschoenen S3", "Hi-vis hesje", "Haarnet"], extraPbm: "Wegwerpoverall in productieruimte", atex: "ja", atexToelichting: "ATEX zone 22 (stof) rond zetmeeldrogers", aarding: "ja", vrijgave: "Werkvergunning + hygiënevrijgave", gasmeting: "" },
    installaties: [
      { id: "DR-1", naam: "Zetmeeldroger 1", type: "Flashdroger", locatie: "Droogafdeling", status: "ok", laatste: "mrt 2026", volgende: "Na campagne" },
      { id: "BEZ-2", naam: "Bezinkbassin", type: "Waterzuivering", locatie: "Buitenterrein", status: "aandacht", laatste: "okt 2025", volgende: "Voor campagne" },
    ],
    producten: [
      { naam: "Aardappelpulp / zetmeelslib", asn: "", status: "loopt", msds: false, agressief: false },
    ],
    afvoer: { bedrijfswater: "Bassin west", lossenIntern: "ja", lossenExtern: "", verwerker: "" },
    regels: ["Voedselveiligheid: geen glas in productieruimte", "Na stofwerk ruimte vrijgeven via hygiëne"],
    bijgewerkt: "2026-08-15",
  },
  {
    id: "oosterhorn-recycling", naam: "Oosterhorn Recycling B.V.", aliassen: ["Oosterhorn Recycling"],
    sector: "Recycling", status: "prospect", contract: "Offertefase",
    locatie: "Oosterhorn", adres: "Recyclingweg 7 (fictief)", plaats: "Farmsum", afstand: 5,
    kleur: "#5b7f3a",
    contacten: [
      { naam: "B. Oosting", rol: "Bedrijfsleider", tel: "06 44 55 66 77", email: "b.oosting@oosterhorn-recycling.example", goedkeurder: false },
    ],
    toegang: { poort: "", melden: "", werktijden: "07:00–17:00", veiligheidsfilm: "", instructie: "", parkeren: "" },
    veiligheid: { pbm: ["Helm", "Veiligheidsschoenen S3", "Hi-vis hesje"], extraPbm: "", atex: "", atexToelichting: "", aarding: "", vrijgave: "", gasmeting: "" },
    installaties: [],
    producten: [],
    afvoer: { bedrijfswater: "", lossenIntern: "", lossenExtern: "", verwerker: "" },
    regels: [],
    bijgewerkt: "2026-11-10",
  },
  {
    id: "kweldercloud", naam: "Kweldercloud Datacenter B.V.", aliassen: ["Kweldercloud", "Kweldercloud Datacenter"],
    sector: "Datacenter", status: "actief", contract: "Terreinonderhoud + winterdienst",
    locatie: "Datacampus Eemshaven", adres: "Serverlaan 3 (fictief)", plaats: "Eemshaven", afstand: 41,
    kleur: "#3a7d7a",
    contacten: [
      { naam: "D. Visser", rol: "Facility manager", tel: "06 88 77 66 55", email: "facility@kweldercloud.example", goedkeurder: true },
      { naam: "Security desk", rol: "Meldpunt 24/7", tel: "0596 44 55 66", email: "", goedkeurder: false },
    ],
    toegang: { poort: "Security gate 1", melden: "Security desk, vooraanmelding 24 uur", werktijden: "24/7 (buitenterrein)", veiligheidsfilm: "nee", instructie: "Geen toegang tot datahallen; alleen buitenterrein", parkeren: "Contractorsparkeerplaats" },
    veiligheid: { pbm: ["Veiligheidsschoenen S3", "Hi-vis hesje"], extraPbm: "", atex: "nee", atexToelichting: "", aarding: "nee", vrijgave: "Aanmelding security", gasmeting: "" },
    installaties: [
      { id: "TERR", naam: "Buitenterrein en wegen", type: "Verharding 4 ha", locatie: "Campus", status: "ok", laatste: "okt 2026", volgende: "Winterdienst actief" },
      { id: "KOEL-W", naam: "Koelwaterbuffer", type: "Bassin", locatie: "Noordzijde", status: "ok", laatste: "jul 2026", volgende: "jul 2027" },
    ],
    producten: [
      { naam: "Strooizout", asn: "n.v.t.", status: "geregeld", msds: true, agressief: false },
    ],
    afvoer: { bedrijfswater: "", lossenIntern: "nee", lossenExtern: "", verwerker: "" },
    regels: ["Geen drones", "Fotograferen niet toegestaan", "Rijroute volgens campusplattegrond"],
    bijgewerkt: "2026-11-20",
  },
];

/* ---------- Hulpfuncties ---------- */

export const normNaam = (v) => String(v || "").toLowerCase().replace(/\b(b\.?v\.?|n\.?v\.?)\b/g, "").replace(/[^a-z0-9]+/g, " ").trim();

/** Hoort een vrije klantnaam (bv. "NoordChem" of "Delta Coatings — Hal A") bij deze klant? */
export function klantMatch(naam, klant) {
  if (!klant) return false;
  const n = normNaam(naam);
  if (!n) return false;
  return [klant.naam, ...(klant.aliassen || [])].map(normNaam).filter(Boolean).some((a) => n === a || n.startsWith(a + " ") || a.startsWith(n + " "));
}

export function zoekKlant(naam, klanten = []) {
  return klanten.find((k) => klantMatch(naam, k)) || null;
}

/** Volledigheid van het fabriekspaspoort in procenten + ontbrekende onderdelen. */
export function paspoortScore(k) {
  if (!k) return { pct: 0, ontbreekt: [] };
  const checks = [
    ["Meldpunt / poort", k.toegang?.melden],
    ["Werktijden", k.toegang?.werktijden],
    ["Toegangsinstructie", k.toegang?.instructie],
    ["Goedkeurder met telefoon", (k.contacten || []).some((c) => c.goedkeurder && c.tel)],
    ["PBM-eisen", (k.veiligheid?.pbm || []).length >= 3],
    ["ATEX vastgelegd", k.veiligheid?.atex],
    ["Aarding vastgelegd", k.veiligheid?.aarding],
    ["Vrijgaveprocedure", k.veiligheid?.vrijgave],
    ["Installaties", (k.installaties || []).length > 0],
    ["Producten", (k.producten || []).length > 0],
    ["Afvalstroomnummers geregeld", (k.producten || []).length > 0 && (k.producten || []).every((p) => p.status === "geregeld")],
    ["Loslocatie bedrijfswater", k.afvoer?.bedrijfswater],
    ["Huisregels", (k.regels || []).length > 0],
  ];
  const ok = checks.filter(([, v]) => Boolean(v));
  return { pct: Math.round((ok.length / checks.length) * 100), ontbreekt: checks.filter(([, v]) => !v).map(([n]) => n) };
}

/** Vertaal een fabriekspaspoort naar voorgevulde velden van de aanvraagwizard. */
export function paspoortVoorvul(k) {
  if (!k) return {};
  const g = (k.contacten || []).find((c) => c.goedkeurder) || (k.contacten || [])[0] || {};
  const uit = {
    bekendeKlant: "ja", klantId: k.id,
    fabriek: `${k.naam}${k.locatie ? " — " + k.locatie : ""}`,
    contact: g.naam || "",
    afdeling: [k.toegang?.poort, k.toegang?.melden].filter(Boolean).join(", "),
    werktijden: k.toegang?.werktijden || "",
    afstand: k.afstand ? String(k.afstand) : "",
    aarding: k.veiligheid?.aarding || "",
    atex: k.veiligheid?.atex || "",
    pbm: k.veiligheid?.pbm || [],
    veiligheidsfilm: k.toegang?.veiligheidsfilm || "",
    bedrijfswater: k.afvoer?.bedrijfswater || "",
    lossenIntern: k.afvoer?.lossenIntern || "",
    goedkeurder: g.goedkeurder ? g.naam : "",
    goedkeurderTel: g.goedkeurder ? g.tel : "",
  };
  return Object.fromEntries(Object.entries(uit).filter(([, v]) => (Array.isArray(v) ? v.length : v !== "")));
}

export function nieuweKlant(naam = "") {
  const id = normNaam(naam).replace(/ /g, "-").slice(0, 40) || `klant-${Date.now().toString(36)}`;
  return {
    id, naam, aliassen: naam ? [naam] : [], sector: "Overig", status: "prospect", contract: "",
    locatie: "", adres: "", plaats: "", afstand: 0, kleur: "#1d7b4f",
    contacten: [], toegang: { poort: "", melden: "", werktijden: "", veiligheidsfilm: "", instructie: "", parkeren: "" },
    veiligheid: { pbm: ["Helm", "Veiligheidsschoenen S3", "Hi-vis hesje"], extraPbm: "", atex: "", atexToelichting: "", aarding: "", vrijgave: "", gasmeting: "" },
    installaties: [], producten: [], afvoer: { bedrijfswater: "", lossenIntern: "", lossenExtern: "", verwerker: "" }, regels: [],
    bijgewerkt: new Date().toISOString().slice(0, 10),
  };
}
