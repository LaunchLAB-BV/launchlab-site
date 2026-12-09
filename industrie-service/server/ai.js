// AI-functies. Werkt met Claude als ANTHROPIC_API_KEY (of een andere Anthropic-credential) is gezet;
// zonder sleutel valt alles terug op een regelgebaseerde parser, zodat de app altijd bruikbaar blijft.
import Anthropic from "@anthropic-ai/sdk";
import { DIENSTEN } from "../src/services.js";

const MODEL = process.env.AI_MODEL || "claude-opus-5-5";

export const AI_ACTIEF = Boolean(process.env.ANTHROPIC_API_KEY || process.env.ANTHROPIC_AUTH_TOKEN);
const client = AI_ACTIEF ? new Anthropic() : null;

const ASSETS = ["TK-101", "R-301", "P-204", "WB-12", "RIO-N"];
const PRODUCTEN = ["Natronloog 50% (NaOH)", "Koelwaterslib", "Zwavelhoudende slurry", "Proceswater / spoelwater", "Anders / nog onbekend"];
const WERKSOORTEN = DIENSTEN.map((d) => d.id);
const PBM = ["Helm", "Veiligheidsbril", "Gehoorbescherming", "Veiligheidsschoenen S3", "Lange kleding", "Hi-vis hesje", "Haarnet", "Gelaatsscherm", "Zuurpak"];
const GEVAREN = ["O2-tekort", "H2S", "CO", "Explosiegevaar (LEL)", "Restproduct", "Hitte"];

const jaNee = { type: "string", enum: ["ja", "nee", ""] };

// Alle velden verplicht + additionalProperties:false → geldig voor structured outputs.
const INTAKE_SCHEMA = {
  type: "object",
  additionalProperties: false,
  properties: {
    mode: { type: "string", enum: ["spoed", "gepland"] },
    fabriek: { type: "string", description: "Bedrijfsnaam en terrein, bv. 'NoordChem B.V. — Chemie Park Delfzijl'" },
    contact: { type: "string" },
    afdeling: { type: "string", description: "Waar melden: poort, gebouw, afdeling" },
    werktijden: { type: "string" },
    po: { type: "string", description: "Inkoop/P.O.-nummer" },
    datum: { type: "string", description: "Gewenste datum of week in vrije tekst" },
    werksoort: { type: "string", enum: [...WERKSOORTEN, ""] },
    asset: { type: "string", enum: [...ASSETS, "OVERIG", ""] },
    product: { type: "string", enum: [...PRODUCTEN, ""] },
    omschrijving: { type: "string", description: "Korte, zakelijke omschrijving van het werk" },
    zichtlijn: jaNee,
    besloten: jaNee,
    gevaren: { type: "array", items: { type: "string", enum: GEVAREN } },
    atex: jaNee,
    aarding: jaNee,
    afstand: { type: "string", description: "Afstand opstelplaats tot aansluiting in meters, alleen cijfers" },
    pbm: { type: "array", items: { type: "string", enum: PBM } },
    bedrijfswater: { type: "string" },
    lossenExtern: jaNee,
    goedkeurder: { type: "string" },
    goedkeurderTel: { type: "string" },
    zekerheid: { type: "string", enum: ["hoog", "middel", "laag"] },
    ontbreekt: { type: "array", items: { type: "string" }, description: "Wat nog nagevraagd moet worden, korte zinnen" },
    samenvatting: { type: "string", description: "Eén zin voor de planner" },
  },
  required: ["mode", "fabriek", "contact", "afdeling", "werktijden", "po", "datum", "werksoort", "asset", "product", "omschrijving",
    "zichtlijn", "besloten", "gevaren", "atex", "aarding", "afstand", "pbm", "bedrijfswater", "lossenExtern", "goedkeurder",
    "goedkeurderTel", "zekerheid", "ontbreekt", "samenvatting"],
};

const INTAKE_SYSTEEM = `Je bent de intake-assistent van Industrie Service B.V., een allround industrieel dienstverlener in Farmsum. De diensten omvatten industriële reiniging, filtertechniek, vuurvastwerk, montage en demontage, slopen en grondverzet, terreinonderhoud, winterdienst, veegwerk en reinigen van festivalterreinen.
Je leest een mail, telefoonnotitie of specificatie van een klant en zet die om naar het intakeformulier.
Regels:
- Vul alleen in wat uit de tekst blijkt of er ondubbelzinnig uit volgt. Onbekend = lege string of lege lijst. Verzin geen namen, nummers of telefoonnummers.
- mode is "spoed" bij stilstand, lekkage, storing of 'zo snel mogelijk'; anders "gepland".
- Installaties van de vaste klant NoordChem: TK-101 opslagtank natronloog, R-301 reactor (hal 3), P-204 koelwaterpomp, WB-12 warmtewisselaar, RIO-N riool noordterrein. Kies OVERIG als het een andere installatie is.
- werksoort: kies uit ${WERKSOORTEN.join(", ")}; gebruik vacuum voor zuigwerk; hogedruk voor spuiten; combi voor zuigen en spuiten; riool voor riolen/putten; filter voor filterwissels; vuurvast voor hittebestendige bekleding; demontage voor demonteren of monteren; sloop voor slopen/graven/sorteren; terrein voor groen en terreinonderhoud; vegen voor veegmachines; winter voor gladheidsbestrijding; festival voor festivalterreinen.
- Leg materieel en benodigde bevoegdheden niet automatisch vast bij specialistisch werk. Vermeld ontbrekende werkopname, lokale vergunningen en scope in "ontbreekt".
- besloten = ja als er in een tank, reactor, vat of put moet worden binnengegaan of als er een mangat is.
- Zet in 'ontbreekt' wat de planner nog moet navragen (max. 5 punten), in de toon van een collega.
Antwoord uitsluitend in het gevraagde JSON-formaat.`;

/* ---------------- Regelgebaseerde terugval ---------------- */

function zoek(re, t) { const m = t.match(re); return m ? m[1].trim() : ""; }

export function intakeZonderAi(tekst) {
  const t = String(tekst || "");
  const l = t.toLowerCase();
  const heeft = (...w) => w.some((x) => l.includes(x));
  const asset = ASSETS.find((a) => l.includes(a.toLowerCase())) || (heeft("tank", "reactor", "pomp", "riool", "warmtewisselaar") ? "OVERIG" : "");
  const werksoort = heeft("vuurvast", "refractory", "ovenbekleding") ? "vuurvast"
    : heeft("filtertechniek", "filterwissel", "filters vervangen", "filters wisselen") ? "filter"
    : heeft("festival", "evenemententerrein") ? "festival"
    : heeft("winterdienst", "sneeuwruimen", "gladheid", "strooien") ? "winter"
    : heeft("veegmachine", "veegwerk", "vegen", "straatvegen") ? "vegen"
    : heeft("groenvoorziening", "terreinonderhoud", "gras maaien", "onkruid") ? "terrein"
    : heeft("sloopwerk", "slopen", "ontgraven", "grondverzet", "graafwerk", "sorteren") ? "sloop"
    : heeft("demonteren", "demontage", "monteren", "montage") ? "demontage"
    : heeft("combi", "zuigen en spuiten", "zuigen + spuiten") ? "combi"
    : heeft("riool", "put ") ? "riool"
    : heeft("hogedruk", "spuiten", "ontkop") ? "hogedruk"
    : heeft("zuig", "vacu", "slib", "sediment") ? "vacuum" : "";
  const product = heeft("natronloog", "naoh") ? PRODUCTEN[0] : heeft("koelwater") ? PRODUCTEN[1] : heeft("zwavel", "slurry") ? PRODUCTEN[2]
    : heeft("proceswater", "spoelwater") ? PRODUCTEN[3] : "";
  const tel = zoek(/(0\d[\d\s-]{8,12}\d)/, t);
  const naam = zoek(/(?:groet(?:en)?|gr\.|mvg|met vriendelijke groet),?\s*\n+\s*([A-Z][\w.]*(?:[ \t][A-Z][\w.-]*){0,3})/i, t)
    || zoek(/(?:[Ii]k ben|[Mm]ijn naam is|[Bb]el(?:\s+met)?|[Tt]erugbellen naar)\s+([A-Z][\w.]*(?:[ \t](?:van\s|de\s|der\s)?[A-Z][\w.-]*){1,2})/, t)
    || zoek(/\b([A-Z][a-z]+)\s+van\s+[A-Z]/, t);
  const bedrijf = zoek(/([A-Z][\w&.-]*(?:\s[A-Z][\w&.-]*)*\s(?:B\.V\.|BV|N\.V\.|Chemicals|Chemie))/, t);
  const po = zoek(/\b((?:PO|P\.O\.)[\s:#-]*\d[\w-]{3,})/i, t) || zoek(/(?:inkoopnummer|bestelnummer)[\s:#-]*([A-Z0-9-]{4,})/i, t);
  const gevaren = GEVAREN.filter((g) => l.includes(g.toLowerCase().split(" ")[0]));
  const ontbreekt = [];
  const specialistisch = werksoort && !["vacuum","hogedruk","combi","riool"].includes(werksoort);
  if (!asset && !specialistisch) ontbreekt.push("Om welke installatie gaat het precies?");
  if (!product && !specialistisch) ontbreekt.push("Welk product zit erin — is er een MSDS?");
  if (!tel) ontbreekt.push("Telefoonnummer van de contactpersoon op locatie");
  if (!werksoort) ontbreekt.push("Welke industriële dienst of machine is nodig?");
  if (specialistisch) ontbreekt.push("Scope, competenties, werkvergunningen en benodigd materieel ter plaatse bevestigen");
  if (!specialistisch && !heeft("mangat", "besloten", "binnen")) ontbreekt.push("Moet er in de installatie worden binnengegaan (besloten ruimte)?");
  return {
    mode: heeft("spoed", "stil", "lek", "storing", "z.s.m", "zo snel mogelijk", "acuut") ? "spoed" : "gepland",
    fabriek: bedrijf, contact: naam, afdeling: zoek(/((?:poort|gate)\s*\d+[^\n.]*)/i, t), werktijden: zoek(/(\d{1,2}[:.]\d{2}\s*[-–]\s*\d{1,2}[:.]\d{2})/, t),
    po, datum: zoek(/((?:week\s*\d+)|(?:\d{1,2}\s+(?:jan|feb|mrt|maart|apr|mei|jun|jul|aug|sep|okt|nov|dec)\w*))/i, t),
    werksoort, asset, product, omschrijving: t.replace(/\s+/g, " ").slice(0, 240),
    zichtlijn: "", besloten: heeft("mangat", "besloten ruimte", "naar binnen") ? "ja" : "", gevaren,
    atex: heeft("atex", "explosie") ? "ja" : "", aarding: "", afstand: zoek(/(\d{1,3})\s*(?:m\b|meter)/i, t), pbm: [],
    bedrijfswater: "", lossenExtern: "", goedkeurder: naam, goedkeurderTel: tel,
    zekerheid: "laag", ontbreekt: ontbreekt.slice(0, 5),
    samenvatting: `${heeft("spoed", "stil", "lek") ? "Spoed" : "Gepland"}: ${werksoort || "werk"} ${asset || ""}`.trim(),
  };
}

/* ---------------- Claude ---------------- */

function eersteTekst(msg) {
  for (const b of msg.content) if (b.type === "text") return b.text;
  return "";
}

async function vraagJson({ systeem, gebruiker, schema, effort = "low", maxTokens = 4000 }) {
  const msg = await client.beta.messages.create({
    model: MODEL,
    max_tokens: maxTokens,
    betas: ["server-side-fallback-2026-07-01"],
    fallbacks: "default",
    system: systeem,
    output_config: { effort, format: { type: "json_schema", schema } },
    messages: [{ role: "user", content: gebruiker }],
  });
  if (msg.stop_reason === "refusal") throw new Error("AI weigerde dit verzoek");
  if (msg.stop_reason === "max_tokens") throw new Error("AI-antwoord afgekapt");
  return JSON.parse(eersteTekst(msg));
}

export async function intake(tekst) {
  if (!tekst || !String(tekst).trim()) throw Object.assign(new Error("Geen tekst ontvangen"), { status: 400 });
  if (!AI_ACTIEF) return { bron: "regels", velden: intakeZonderAi(tekst) };
  try {
    const velden = await vraagJson({
      systeem: INTAKE_SYSTEEM,
      gebruiker: `Bericht van de klant:\n<bericht>\n${String(tekst).slice(0, 20000)}\n</bericht>`,
      schema: INTAKE_SCHEMA,
    });
    return { bron: "claude", velden };
  } catch (e) {
    console.error("[ai] intake mislukt, terugval op regels:", e.message);
    return { bron: "regels", velden: intakeZonderAi(tekst), waarschuwing: "AI niet bereikbaar — regelgebaseerd uitgelezen." };
  }
}

const RAPPORT_SCHEMA = {
  type: "object",
  additionalProperties: false,
  properties: {
    kop: { type: "string" },
    alinea: { type: "string" },
    acties: { type: "array", items: { type: "object", additionalProperties: false, properties: { titel: { type: "string" }, waarom: { type: "string" }, eigenaar: { type: "string", enum: ["planning", "ploeg", "directie", "facturatie"] } }, required: ["titel", "waarom", "eigenaar"] } },
  },
  required: ["kop", "alinea", "acties"],
};

export function rapportZonderAi(k) {
  const acties = [];
  if (k.teFactureren > 0) acties.push({ titel: `${k.teFactureren} getekende bon(nen) factureren`, waarom: `Er staat € ${Math.round(k.teFacturerenBedrag).toLocaleString("nl-NL")} klaar dat nog niet gefactureerd is.`, eigenaar: "facturatie" });
  if (k.nieuweAanvragen > 0) acties.push({ titel: `${k.nieuweAanvragen} nieuwe aanvraag/aanvragen inplannen`, waarom: "Snelle bevestiging is het belangrijkste verschil met de concurrent.", eigenaar: "planning" });
  if (k.keuringenVerlopen > 0) acties.push({ titel: `${k.keuringenVerlopen} keuring(en) binnen 30 dagen`, waarom: "Verlopen keuring = wagen niet inzetbaar.", eigenaar: "planning" });
  if (k.inUitvoering > 0) acties.push({ titel: `${k.inUitvoering} bon(nen) in uitvoering opvolgen`, waarom: "Laat de ploeg vandaag afronden en laten tekenen.", eigenaar: "ploeg" });
  return {
    kop: k.teFactureren > 0 ? "Er ligt omzet klaar om te factureren" : "De keten loopt",
    alinea: `Deze periode ${k.gefactureerd} bon(nen) gefactureerd (€ ${Math.round(k.gefactureerdBedrag).toLocaleString("nl-NL")}), ${k.getekend} getekend en ${k.gepland} gepland. Bezettingsgraad ploegen ${k.bezettingPct}%.`,
    acties: acties.slice(0, 4),
  };
}

export async function directieRapport(kpis) {
  if (!AI_ACTIEF) return { bron: "regels", rapport: rapportZonderAi(kpis) };
  try {
    const rapport = await vraagJson({
      systeem: "Je bent de bedrijfsanalist van een industrieel reinigingsbedrijf. Je schrijft voor de directeur-eigenaar: zakelijk, concreet, in het Nederlands, zonder jargon. Maximaal 4 acties, elk met bedrag of aantal waar mogelijk. Verzin geen cijfers die niet in de data staan.",
      gebruiker: `Kerncijfers uit het systeem (JSON):\n${JSON.stringify(kpis, null, 2)}\n\nSchrijf een korte kop, één alinea stand van zaken en de acties met de hoogste impact op marge en cashflow.`,
      schema: RAPPORT_SCHEMA,
      effort: "medium",
    });
    return { bron: "claude", rapport };
  } catch (e) {
    console.error("[ai] rapport mislukt, terugval op regels:", e.message);
    return { bron: "regels", rapport: rapportZonderAi(kpis), waarschuwing: "AI niet bereikbaar — standaardanalyse getoond." };
  }
}
