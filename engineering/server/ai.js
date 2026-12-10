// AI-ondersteuning voor de engineer. Werkt met Claude als ANTHROPIC_API_KEY (of ANTHROPIC_AUTH_TOKEN) gezet is.
// Zonder sleutel valt elke functie terug op een regelgebaseerde variant, zodat de app altijd bruikbaar is.
// AI doet voorstellen; niets wordt zonder bevestiging van de engineer in het project opgenomen.
import Anthropic from "@anthropic-ai/sdk";
import { GEVARENGROEPEN, LEVENSFASEN, MAATREGELSTAPPEN, FASEN, NORMEN, WETGEVING, dossierStructuur, toepasselijkheid } from "./kennis.js";
import { analyse, criteria } from "./workflow.js";
import { risico } from "./calc.js";

export const MODEL = process.env.AI_MODEL || "claude-opus-5-5";
export const AI_ACTIEF = Boolean(process.env.ANTHROPIC_API_KEY || process.env.ANTHROPIC_AUTH_TOKEN);
const WEBZOEKEN = process.env.AI_WEBSEARCH === "1";
const client = AI_ACTIEF ? new Anthropic() : null;
const FALLBACK = { betas: ["server-side-fallback-2026-07-01"], fallbacks: "default" };

const SYSTEEM = `Je bent de engineering-copilot van Clearwork Engineering: een ervaren machine- en installatie-engineer en CE-specialist die Nederlandse industriële bedrijven ondersteunt.
Werkwijze:
- Schrijf in zakelijk Nederlands. Wees concreet en technisch onderbouwd.
- Verwijs naar wetgeving en normen met nummer, editie en clausule of bijlage (bijv. "EN ISO 12100:2010 §6.2", "Machineverordening (EU) 2023/1230 bijlage III 1.1.9"). Geef nooit letterlijke normtekst weer; vat in eigen woorden samen.
- De Machineverordening (EU) 2023/1230 geldt voor machines die vanaf 20 januari 2027 in de handel worden gebracht; daarvóór geldt Machinerichtlijn 2006/42/EG. Houd rekening met het regime van het project.
- Pas de drie-stappenmethode toe: eerst inherent veilig ontwerp, dan afscherming/beveiliging en veiligheidsfuncties, pas als laatste informatie voor gebruik.
- Als iets onzeker is of afhangt van de actuele lijst geharmoniseerde normen, zeg dat expliciet. Verzin geen normnummers, clausules, waarden of klantgegevens.
- De engineer blijft eindverantwoordelijk. Jij doet voorstellen die hij of zij beoordeelt.`;

function eersteTekst(msg) { for (const b of msg.content) if (b.type === "text") return b.text; return ""; }

async function vraagJson({ opdracht, context, schema, effort = "medium", maxTokens = 32000 }) {
  // Gestreamd (finalMessage) zodat lange antwoorden bij hoge effort geen HTTP-timeout raken.
  const msg = await client.beta.messages.stream({
    model: MODEL, max_tokens: maxTokens, ...FALLBACK,
    system: SYSTEEM,
    output_config: { effort, format: { type: "json_schema", schema } },
    messages: [{ role: "user", content: `<project>\n${context}\n</project>\n\n${opdracht}` }],
  }).finalMessage();
  if (msg.stop_reason === "refusal") throw new Error("AI weigerde dit verzoek");
  if (msg.stop_reason === "max_tokens") throw new Error("AI-antwoord afgekapt");
  return JSON.parse(eersteTekst(msg));
}

async function metTerugval(naam, ai, regels) {
  if (!AI_ACTIEF) return { bron: "regels", ...regels() };
  try { return { bron: "claude", ...(await ai()) }; }
  catch (e) {
    console.error(`[ai] ${naam} mislukt, terugval op regels:`, e.message);
    return { bron: "regels", ...regels(), waarschuwing: "AI niet bereikbaar; regelgebaseerd voorstel getoond." };
  }
}

/** Compacte projectcontext voor de AI (geen interne id's die niets betekenen). */
export function projectContext(project, items) {
  const t = toepasselijkheid(project.kenmerken, project.datumInHandel);
  const kort = (i) => {
    const { id: _id, created_at: _c, updated_at: _u, versie: _v, ...rest } = i; return rest;
  };
  return JSON.stringify({
    project: { code: project.code, naam: project.naam, klant: project.klant, machinetype: project.machinetype, omschrijving: project.omschrijving,
      beoogdGebruik: project.beoogdGebruik, misbruik: project.misbruik, grenzen: project.grenzen, concept: project.conceptOmschrijving,
      datumInHandel: project.datumInHandel, kenmerken: project.kenmerken, huidigeFase: project.fase },
    regelgeving: { regime: t.regime, wetgeving: t.wetgeving.map((w) => `${WETGEVING.find((x) => x.id === w.id)?.code} ${WETGEVING.find((x) => x.id === w.id)?.titel}`), normen: t.normen.map((n) => n.code), notities: t.notities },
    stand: analyse(project, items),
    items: items.map(kort),
  }, null, 1).slice(0, 180000);
}

/* ---------------- Eisen ---------------- */
const EISEN_SCHEMA = { type: "object", additionalProperties: false, required: ["eisen"], properties: {
  eisen: { type: "array", items: { type: "object", additionalProperties: false, required: ["tekst", "categorie", "bron", "verificatie", "prioriteit"], properties: {
    tekst: { type: "string", description: "Eén meetbare eis (moet/mag niet), toetsbaar" },
    categorie: { type: "string", enum: ["functioneel", "veiligheid", "elektrisch", "mechanisch", "besturing", "documentatie", "omgeving", "cyber", "kwaliteit"] },
    bron: { type: "string", description: "Wet- of normverwijzing met clausule, of 'klant'" },
    verificatie: { type: "string", enum: ["inspectie", "analyse", "berekening", "beproeving", "FAT", "SAT", "review"] },
    prioriteit: { type: "string", enum: ["must", "should", "could"] },
  } } } } };

export function eisenZonderAi(project, items) {
  const t = toepasselijkheid(project.kenmerken, project.datumInHandel);
  const bestaand = new Set(items.filter((i) => i.soort === "eis").map((e) => e.bron));
  const sjabloon = {
    "EN ISO 12100:2010": ["Er is een gedocumenteerde risicobeoordeling volgens de drie-stappenmethode.", "veiligheid", "review"],
    "EN ISO 13849-1:2023": ["Elke veiligheidsfunctie haalt minimaal het vereiste PLr.", "besturing", "analyse"],
    "EN ISO 13850:2015": ["De machine heeft een noodstopfunctie (stopcategorie 0 of 1) die vanaf elke bedienplaats bereikbaar is.", "veiligheid", "beproeving"],
    "EN ISO 14118:2017": ["Alle energiebronnen zijn af te schakelen en te vergrendelen tegen onverwacht starten.", "veiligheid", "inspectie"],
    "EN ISO 14120:2015": ["Vaste afschermingen kunnen alleen met gereedschap worden verwijderd.", "mechanisch", "inspectie"],
    "EN ISO 13857:2019": ["Veiligheidsafstanden tot gevarenzones voldoen aan de tabellen voor reiken over en door openingen.", "mechanisch", "inspectie"],
    "EN IEC 60204-1:2018": ["De elektrische uitrusting heeft een vergrendelbare netscheider en is geverifieerd volgens §18.", "elektrisch", "beproeving"],
    "EN IEC 61000-6-2 / -6-4": ["De machine voldoet aan immuniteit en emissie voor industriële omgevingen.", "elektrisch", "beproeving"],
    "EN ISO 4414:2010": ["Pneumatiek valt bij energieverlies in een veilige toestand en kan drukloos worden gemaakt.", "mechanisch", "beproeving"],
    "EN ISO 4413:2010": ["Hydrauliek is beveiligd tegen overdruk en kan drukloos worden gemaakt.", "mechanisch", "beproeving"],
    "EN ISO 20607:2019": ["De gebruikershandleiding bevat restrisico's, onderhoud en noodprocedures in de taal van het land van gebruik.", "documentatie", "review"],
    "EN IEC 62443-serie": ["Remote toegang is beveiligd met authenticatie en logging; veiligheidsfuncties zijn niet via het netwerk te wijzigen.", "cyber", "analyse"],
    "EN ISO 10218-1:2025 / -2:2025": ["De robotcel is beveiligd volgens de risicobeoordeling van de robottoepassing.", "veiligheid", "beproeving"],
    "EN 1090-1/-2": ["De staalconstructie is vervaardigd in de bepaalde uitvoeringsklasse (EXC) onder FPC.", "kwaliteit", "inspectie"],
  };
  const eisen = t.normen.filter((n) => sjabloon[n.code] && !bestaand.has(n.code))
    .map((n) => ({ tekst: sjabloon[n.code][0], categorie: sjabloon[n.code][1], bron: n.code, verificatie: sjabloon[n.code][2], prioriteit: "must" }));
  return { eisen };
}

export const eisenVoorstel = (project, items) => metTerugval("eisen",
  () => vraagJson({
    context: projectContext(project, items), schema: EISEN_SCHEMA,
    opdracht: "Stel een aanvullende, complete set eisen op (maximaal 25) voor dit project: klanteisen uit de omschrijving en wettelijke/normatieve eisen uit de toepasselijke regelgeving. Neem geen eisen op die al in de items staan. Elke eis toetsbaar, met bron en verificatiemethode.",
  }),
  () => eisenZonderAi(project, items));

/* ---------------- Gevaren ---------------- */
const SCHATTING = { type: "object", additionalProperties: false, required: ["Se", "Fr", "Pr", "Av"], properties: {
  Se: { type: "integer", enum: [1, 2, 3, 4] }, Fr: { type: "integer", enum: [1, 2, 3, 4, 5] }, Pr: { type: "integer", enum: [1, 2, 3, 4, 5] }, Av: { type: "integer", enum: [1, 3, 5] } } };
const GEVAREN_SCHEMA = { type: "object", additionalProperties: false, required: ["gevaren"], properties: {
  gevaren: { type: "array", items: { type: "object", additionalProperties: false, required: ["omschrijving", "groep", "levensfase", "zone", "gevolg", "risicoVoor", "maatregelen", "risicoNa"], properties: {
    omschrijving: { type: "string", description: "Gevaarlijke situatie: wie, wat, wanneer" },
    groep: { type: "string", enum: GEVARENGROEPEN.map((g) => g.id) },
    levensfase: { type: "string", enum: LEVENSFASEN },
    zone: { type: "string", description: "Gevarenzone / machinedeel" },
    gevolg: { type: "string", description: "Mogelijk letsel" },
    risicoVoor: SCHATTING,
    maatregelen: { type: "array", items: { type: "object", additionalProperties: false, required: ["stap", "omschrijving", "ref"], properties: {
      stap: { type: "string", enum: MAATREGELSTAPPEN.map((m) => m.id) }, omschrijving: { type: "string" }, ref: { type: "string", description: "Normverwijzing" } } } },
    risicoNa: SCHATTING,
  } } } } };

export function gevarenZonderAi(project, items) {
  const k = project.kenmerken || {};
  const bestaand = new Set(items.filter((i) => i.soort === "gevaar").map((g) => g.groep + g.levensfase));
  const g = (groep, levensfase, omschrijving, zone, gevolg, Se, maatregelen) => ({ omschrijving, groep, levensfase, zone, gevolg,
    risicoVoor: { Se, Fr: 4, Pr: 3, Av: 3 }, maatregelen, risicoNa: { Se, Fr: 2, Pr: 1, Av: 3 } });
  const lijst = [];
  if (k.bewegendeDelen) {
    lijst.push(g("mechanisch", "Normaal bedrijf", "Bediener kan tijdens bedrijf in bewegende delen reiken (beknelling, intrekken).", "Aandrijving / werkgebied", "Kneuzing, amputatie", 4,
      [{ stap: "afscherming", omschrijving: "Vaste of vergrendelde afscherming rond het werkgebied", ref: "EN ISO 14120, EN ISO 14119" }, { stap: "veiligheidsfunctie", omschrijving: "Vergrendelde deur stopt gevaarlijke beweging (STO)", ref: "EN ISO 13849-1" }]));
    lijst.push(g("combinatie", "Onderhoud", "Onverwacht starten tijdens onderhoud of storing zoeken.", "Gehele machine", "Ernstig letsel", 4,
      [{ stap: "ontwerp", omschrijving: "Vergrendelbare energiescheiding per energiebron", ref: "EN ISO 14118" }, { stap: "informatie", omschrijving: "LOTO-procedure in handleiding", ref: "EN ISO 20607" }]));
  }
  if (k.elektrisch) lijst.push(g("elektrisch", "Onderhoud", "Aanraken van spanningvoerende delen in de schakelkast.", "Schakelkast", "Elektrocutie", 4,
    [{ stap: "ontwerp", omschrijving: "IP2X/IPXXB-afscherming van spanningvoerende delen; netscheider met deurkoppeling", ref: "EN IEC 60204-1 §6" }, { stap: "informatie", omschrijving: "Waarschuwingsbord en werken volgens NEN 3140", ref: "EN ISO 7010" }]));
  if (k.pneumatisch || k.hydraulisch) lijst.push(g("combinatie", "Onderhoud", "Opgeslagen energie (druk) na uitschakelen.", "Pneumatiek/hydrauliek", "Stoten, injectieletsel", 3,
    [{ stap: "ontwerp", omschrijving: "Automatische ontluchting/drukafbouw en drukindicatie", ref: "EN ISO 4414 / EN ISO 4413" }]));
  if (k.atex) lijst.push(g("materialen", "Normaal bedrijf", "Ontsteking van explosieve atmosfeer door hete oppervlakken of vonken.", "Ex-zone", "Brand/explosie", 4,
    [{ stap: "ontwerp", omschrijving: "Apparatuurcategorie passend bij zone; ontstekingsgevarenbeoordeling", ref: "EN ISO 80079-36, EN 1127-1" }]));
  if (k.toegang) lijst.push(g("mechanisch", "Onderhoud", "Vallen van hoogte bij bordes of ladder.", "Bordes", "Ernstig letsel", 3,
    [{ stap: "ontwerp", omschrijving: "Leuning met knie- en voetregel", ref: "EN ISO 14122-3" }]));
  if (k.geluid) lijst.push(g("geluid", "Normaal bedrijf", "Langdurige blootstelling aan geluid boven 80 dB(A).", "Bedienplaats", "Gehoorschade", 2,
    [{ stap: "ontwerp", omschrijving: "Geluidsbronnen dempen of omkasten", ref: "EN ISO 12100 §6.2.2.2" }, { stap: "informatie", omschrijving: "Geluidsemissie en gehoorbescherming in handleiding", ref: "EN ISO 3744" }]));
  if (k.netwerk) lijst.push(g("combinatie", "Normaal bedrijf", "Onbevoegde wijziging van besturing via netwerk of remote access.", "Besturing / netwerk", "Onverwacht gedrag, ernstig letsel", 4,
    [{ stap: "ontwerp", omschrijving: "Veiligheidsbesturing gescheiden van het netwerk; toegang met authenticatie en logging", ref: "MVO bijlage III 1.1.9, EN IEC 62443" }]));
  return { gevaren: lijst.filter((x) => !bestaand.has(x.groep + x.levensfase)) };
}

export const gevarenVoorstel = (project, items) => metTerugval("gevaren",
  () => vraagJson({
    context: projectContext(project, items), schema: GEVAREN_SCHEMA, effort: "high",
    opdracht: `Identificeer systematisch de gevaren volgens EN ISO 12100 §5.4 (gevarengroepen bijlage B) over alle levensfasen (${LEVENSFASEN.join(", ")}). Geef alleen gevaren die nog niet in de items staan (maximaal 20, belangrijkste eerst). Schat het risico met de hybride methode: Se 1-4, Fr 1-5, Pr 1-5, Av 1/3/5. Stel maatregelen voor in de volgorde van de drie-stappenmethode en schat het restrisico.`,
  }),
  () => gevarenZonderAi(project, items));

/* ---------------- Normenadvies ---------------- */
const NORMEN_SCHEMA = { type: "object", additionalProperties: false, required: ["aanvullingen", "aandachtspunten"], properties: {
  aanvullingen: { type: "array", items: { type: "object", additionalProperties: false, required: ["code", "titel", "reden"], properties: { code: { type: "string" }, titel: { type: "string" }, reden: { type: "string" } } } },
  aandachtspunten: { type: "array", items: { type: "string" } } } };

export const normenAdvies = (project, items) => metTerugval("normen",
  () => vraagJson({
    context: projectContext(project, items), schema: NORMEN_SCHEMA,
    opdracht: `De regelgebaseerde analyse staat onder "regelgeving". Beoordeel of er C-normen (productnormen) of andere wetgeving/normen ontbreken voor dit specifieke machinetype, en welke aandachtspunten er zijn (bijv. regime-overgang naar de Machineverordening, aangemelde instantie, ingrijpende wijziging). Bekende normen in de bibliotheek: ${NORMEN.map((n) => n.code).join("; ")}. Noem alleen normen waarvan je zeker bent dat ze bestaan.`,
  }),
  () => ({ aanvullingen: [], aandachtspunten: toepasselijkheid(project.kenmerken, project.datumInHandel).notities }));

/* ---------------- Gate-review ---------------- */
const REVIEW_SCHEMA = { type: "object", additionalProperties: false, required: ["oordeel", "samenvatting", "bevindingen"], properties: {
  oordeel: { type: "string", enum: ["gereed", "bijna gereed", "niet gereed"] },
  samenvatting: { type: "string" },
  bevindingen: { type: "array", items: { type: "object", additionalProperties: false, required: ["ernst", "tekst", "actie", "ref"], properties: {
    ernst: { type: "string", enum: ["kritiek", "major", "minor", "suggestie"] }, tekst: { type: "string" }, actie: { type: "string" }, ref: { type: "string" } } } } } };

export function reviewZonderAi(project, items, fase) {
  const cr = criteria(project, items)[fase] || [];
  const open = cr.filter((x) => !x.ok);
  return { oordeel: open.length ? "niet gereed" : "gereed", samenvatting: open.length ? `${open.length} automatische criteria zijn niet gehaald.` : "Alle automatische criteria zijn gehaald; inhoudelijke review blijft nodig.",
    bevindingen: open.map((x) => ({ ernst: "major", tekst: x.tekst + (x.aantal ? ` (${x.aantal})` : ""), actie: "Aanvullen voordat de gate wordt aangevraagd", ref: FASEN.find((f) => f.id === fase)?.ref || "" })) };
}

export const gateReview = (project, items, fase) => metTerugval("review",
  () => vraagJson({
    context: projectContext(project, items), schema: REVIEW_SCHEMA, effort: "high",
    opdracht: `Voer als onafhankelijke reviewer een inhoudelijke gate-review uit voor fase "${FASEN.find((f) => f.id === fase)?.naam}" (doel: ${FASEN.find((f) => f.id === fase)?.doel}). Automatische criteria: ${JSON.stringify(criteria(project, items)[fase])}. Kijk verder dan de criteria: volledigheid, consistentie tussen eisen/gevaren/veiligheidsfuncties/berekeningen, onrealistische risicoschattingen, ontbrekende levensfasen, normatieve gaten. Maximaal 12 bevindingen, belangrijkste eerst.`,
  }),
  () => reviewZonderAi(project, items, fase));

/* ---------------- Wijzigingsimpact ---------------- */
const IMPACT_SCHEMA = { type: "object", additionalProperties: false, required: ["samenvatting", "vroegsteFase", "geraakt", "acties", "ingrijpend", "toelichting"], properties: {
  samenvatting: { type: "string" },
  vroegsteFase: { type: "string", enum: FASEN.map((f) => f.id) },
  geraakt: { type: "array", items: { type: "string", description: "Nummer van een geraakt item, bv. HAZ-003" } },
  acties: { type: "array", items: { type: "string" } },
  ingrijpend: { type: "boolean", description: "Mogelijk een ingrijpende wijziging (nieuwe conformiteitsbeoordeling nodig)" },
  toelichting: { type: "string" } } };

export function impactZonderAi(project, items, w) {
  const tekst = `${w.titel} ${w.omschrijving}`.toLowerCase();
  const woorden = tekst.split(/[^a-z0-9à-ÿ]+/).filter((x) => x.length > 4);
  const geraakt = items.filter((i) => i.soort !== "wijziging" && woorden.some((wd) => JSON.stringify(i).toLowerCase().includes(wd))).map((i) => i.nummer).slice(0, 20);
  const veiligheid = /veilig|beveilig|afscherm|noodstop|sensor|plc|snelheid|kracht|druk|vermogen/.test(tekst);
  return { samenvatting: `${geraakt.length} items bevatten trefwoorden uit de wijziging.`, vroegsteFase: veiligheid ? "risico" : "detail", geraakt,
    acties: [veiligheid ? "Risicobeoordeling herzien voor de gewijzigde onderdelen" : "Detailengineering bijwerken", "Geraakte documenten en tekeningen herzien", "Verificatie herhalen voor geraakte eisen"],
    ingrijpend: veiligheid, toelichting: veiligheid ? "Wijziging raakt mogelijk veiligheid; beoordeel of nieuwe gevaren of hogere risico's ontstaan." : "Geen directe veiligheidsimpact herkend (trefwoordanalyse)." };
}

export const wijzigingImpact = (project, items, w) => metTerugval("impact",
  () => vraagJson({
    context: projectContext(project, items), schema: IMPACT_SCHEMA, effort: "high",
    opdracht: `Analyseer de impact van dit wijzigingsverzoek:\n<wijziging>\n${JSON.stringify({ titel: w.titel, omschrijving: w.omschrijving, reden: w.reden })}\n</wijziging>\nBepaal welke items (eisen, gevaren, veiligheidsfuncties, berekeningen, documenten) geraakt worden, vanaf welke fase het proces opnieuw doorlopen moet worden, welke acties nodig zijn, en of het mogelijk een ingrijpende wijziging is die een nieuwe conformiteitsbeoordeling vraagt.`,
  }),
  () => impactZonderAi(project, items, w));

/* ---------------- Documentconcepten ---------------- */
const DOC_SCHEMA = { type: "object", additionalProperties: false, required: ["titel", "inhoud"], properties: { titel: { type: "string" }, inhoud: { type: "string", description: "Markdown" } } };

export function documentZonderAi(project, items, dossierId) {
  const onderdeel = dossierStructuur(project.regime, { nietVoltooid: project.kenmerken?.nietVoltooid }).find((d) => d.id === dossierId);
  const gevaren = items.filter((i) => i.soort === "gevaar");
  const rest = gevaren.filter((g) => (g.maatregelen || []).some((m) => m.stap === "informatie"));
  const sjablonen = {
    beschrijving: `# Algemene beschrijving\n\n**Machine:** ${project.naam}\n**Type:** ${project.machinetype || ""}\n\n## Beoogd gebruik\n${project.beoogdGebruik || "…"}\n\n## Redelijkerwijs voorzienbaar misbruik\n${project.misbruik || "…"}\n\n## Grenzen van de machine\n${project.grenzen || "…"}\n`,
    handleiding: `# Gebruikershandleiding — ${project.naam}\n\n## 1. Veiligheid\n### Restrisico's\n${rest.map((g) => `- ${g.omschrijving} → ${(g.maatregelen || []).filter((m) => m.stap === "informatie").map((m) => m.omschrijving).join("; ")}`).join("\n") || "- …"}\n\n## 2. Beoogd gebruik\n${project.beoogdGebruik || "…"}\n\n## 3. Transport en installatie\n…\n\n## 4. Bediening\n…\n\n## 5. Onderhoud en LOTO\n…\n\n## 6. Storingen\n…\n`,
    productie: "# Borging overeenstemming bij productie\n\n- Vrijgegeven tekeningenpakket onder revisiebeheer\n- Inkoopspecificaties voor veiligheidscomponenten\n- Eindcontrole en functionele test per machine (checklist)\n- Wijzigingen via het wijzigingsproces in deze app\n",
    cyber: "# Bescherming tegen corruptie\n\n- Overzicht van netwerkinterfaces en remote toegang\n- Scheiding tussen veiligheidsbesturing en overige netwerken\n- Toegangsbeheer, logging en updateproces\n- Verwijzing naar EN IEC 62443-3-3 security level\n",
  };
  return { titel: onderdeel?.titel || "Document", inhoud: sjablonen[dossierId] || `# ${onderdeel?.titel || "Document"}\n\n…` };
}

export const documentConcept = (project, items, dossierId) => metTerugval("document",
  () => {
    const onderdeel = dossierStructuur(project.regime, { nietVoltooid: project.kenmerken?.nietVoltooid }).find((d) => d.id === dossierId);
    return vraagJson({
      context: projectContext(project, items), schema: DOC_SCHEMA, maxTokens: 64000,
      opdracht: `Schrijf een concept in Markdown voor het dossieronderdeel "${onderdeel?.titel}" (${onderdeel?.ref}). Gebruik alleen projectgegevens; markeer ontbrekende informatie als [AANVULLEN: …]. Voor een handleiding: neem de restrisico's en informatiemaatregelen uit de risicobeoordeling op.`,
    });
  },
  () => documentZonderAi(project, items, dossierId));

/* ---------------- Copilot (chat, gestreamd) ---------------- */
export function copilotZonderAi(project, items) {
  const cr = criteria(project, items);
  const open = Object.entries(cr).flatMap(([f, l]) => l.filter((x) => !x.ok).map((x) => `- ${FASEN.find((y) => y.id === f).naam}: ${x.tekst}`));
  return `AI staat uit (geen ANTHROPIC_API_KEY ingesteld). Wat ik regelgebaseerd zie:\n\n**Open punten in het proces**\n${open.slice(0, 12).join("\n") || "- Geen"}\n\nZet een API-sleutel in .env om de volledige copilot te gebruiken.`;
}

/** Streamt het antwoord via onTekst; retourneert de volledige tekst. */
export async function copilot(project, items, historie, vraag, onTekst) {
  if (!AI_ACTIEF) { const t = copilotZonderAi(project, items); onTekst(t); return t; }
  const messages = [];
  for (const h of historie.slice(-20)) messages.push({ role: h.rol === "gebruiker" ? "user" : "assistant", content: h.tekst });
  messages.push({ role: "user", content: `<project>\n${projectContext(project, items)}\n</project>\n\n${vraag}` });
  const stream = client.beta.messages.stream({
    model: MODEL, max_tokens: 32000, ...FALLBACK,
    system: SYSTEEM + "\nJe antwoordt in Markdown. Als je wijzigingen in het project voorstelt, formuleer ze zo dat de engineer ze direct kan overnemen (nummer, veld, nieuwe waarde).",
    output_config: { effort: "medium" },
    ...(WEBZOEKEN ? { tools: [{ type: "web_search_20260318", name: "web_search", max_uses: 5 }] } : {}),
    messages,
  });
  let tekst = "";
  stream.on("text", (d) => { tekst += d; onTekst(d); });
  const msg = await stream.finalMessage();
  if (msg.stop_reason === "refusal") { const t = "\n\n_De AI kon deze vraag niet beantwoorden._"; tekst += t; onTekst(t); }
  return tekst;
}

/** Risiconiveaus toevoegen aan AI- of regelvoorstellen voor weergave. */
export const verrijkGevaar = (g) => ({ ...g, niveauVoor: risico(g.risicoVoor)?.niveau, niveauNa: risico(g.risicoNa)?.niveau });
