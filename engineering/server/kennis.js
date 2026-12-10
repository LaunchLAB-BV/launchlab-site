// Normenkader: wetgeving, normen, gevarenlijst en technisch-dossierstructuur.
// Alleen nummers, titels, clausule-verwijzingen en eigen samenvattingen; geen overgenomen normtekst.
// Controleer verwijzingen altijd met de actuele (geconsolideerde) tekst en de lijst geharmoniseerde normen
// in het Publicatieblad van de EU. Status van deze bibliotheek: december 2026.

export const KENNIS_PEILDATUM = "2026-12";

/** Datum waarop de Machineverordening (EU) 2023/1230 van toepassing wordt en Richtlijn 2006/42/EG vervalt. */
export const MACHINEVERORDENING_VANAF = "2027-01-20";

export const WETGEVING = [
  { id: "MVO", code: "(EU) 2023/1230", titel: "Machineverordening", soort: "verordening",
    toelichting: "Vervangt de Machinerichtlijn voor machines en aanverwante producten die vanaf 20 januari 2027 in de handel worden gebracht. Essentiële veiligheids- en gezondheidseisen in bijlage III, technische documentatie in bijlage IV, EU-conformiteitsverklaring en verklaring van inbouw in bijlage V. Machines met een hoog risico (bijlage I, deel A) vereisen beoordeling door een aangemelde instantie; nieuw zijn onder meer eisen aan bescherming tegen corruptie (cyber) en aan zelflerende veiligheidscomponenten.",
    verwijzingen: ["Art. 10 Verplichtingen fabrikant", "Art. 25 Conformiteitsbeoordelingsprocedures", "Bijlage I Machines met hoog risico", "Bijlage III Essentiële veiligheids- en gezondheidseisen", "Bijlage III 1.1.9 Bescherming tegen corruptie", "Bijlage III 1.2.1 Veiligheid en betrouwbaarheid besturingssystemen", "Bijlage IV Technische documentatie", "Bijlage V EU-conformiteitsverklaring / verklaring van inbouw", "Bijlage XI Montagehandleiding niet voltooide machine"] },
  { id: "MRL", code: "2006/42/EG", titel: "Machinerichtlijn", soort: "richtlijn",
    toelichting: "Geldt voor machines die tot en met 19 januari 2027 in de handel worden gebracht (in NL via het Warenwetbesluit machines). Essentiële eisen in bijlage I, technisch constructiedossier in bijlage VII, verklaringen in bijlage II, categorieën met hoger risico in bijlage IV.",
    verwijzingen: ["Bijlage I Essentiële veiligheids- en gezondheidseisen", "Bijlage II EG-verklaring van overeenstemming / inbouw", "Bijlage IV Categorieën machines", "Bijlage VI Montagehandleiding", "Bijlage VII Technisch constructiedossier", "Bijlage VIII Interne fabricagecontrole"] },
  { id: "LVD", code: "2014/35/EU", titel: "Laagspanningsrichtlijn", soort: "richtlijn",
    toelichting: "Elektrisch materiaal tussen 50 en 1000 V AC of 75 en 1500 V DC. Voor machines worden de elektrische risico's in principe via de machinewetgeving afgedekt; de LVD is relevant voor losse elektrische componenten.", verwijzingen: ["Bijlage I Veiligheidsdoelstellingen"] },
  { id: "EMC", code: "2014/30/EU", titel: "EMC-richtlijn", soort: "richtlijn",
    toelichting: "Elektromagnetische compatibiliteit: emissie en immuniteit van apparaten en vaste installaties.", verwijzingen: ["Bijlage I Essentiële eisen", "Bijlage II Interne productiecontrole"] },
  { id: "PED", code: "2014/68/EU", titel: "Richtlijn drukapparatuur (PED)", soort: "richtlijn",
    toelichting: "Drukapparatuur en samenstellen met een maximaal toelaatbare druk PS > 0,5 bar. Categorie I-IV volgt uit de tabellen in bijlage II (fluïdumgroep, PS, volume of DN).", verwijzingen: ["Art. 4 lid 3 Goed vakmanschap", "Art. 13 Indeling in categorieën", "Bijlage I Essentiële veiligheidseisen", "Bijlage II Conformiteitsbeoordelingstabellen"] },
  { id: "ATEX", code: "2014/34/EU", titel: "ATEX-productrichtlijn", soort: "richtlijn",
    toelichting: "Apparaten en beveiligingssystemen voor gebruik op plaatsen waar ontploffingsgevaar kan heersen; ook niet-elektrische apparatuur.", verwijzingen: ["Bijlage I Apparatuurgroepen en categorieën", "Bijlage II Essentiële eisen"] },
  { id: "ATEX153", code: "1999/92/EG", titel: "ATEX-werkplekrichtlijn", soort: "richtlijn",
    toelichting: "Verplichtingen van de werkgever/gebruiker: zone-indeling en explosieveiligheidsdocument (in NL via het Arbobesluit).", verwijzingen: ["Art. 7 Zone-indeling", "Art. 8 Explosieveiligheidsdocument"] },
  { id: "RED", code: "2014/53/EU", titel: "Radioapparatuurrichtlijn", soort: "richtlijn",
    toelichting: "Producten met een radiozender of -ontvanger (wifi, bluetooth, draadloze afstandsbediening).", verwijzingen: ["Art. 3 Essentiële eisen"] },
  { id: "CRA", code: "(EU) 2024/2847", titel: "Cyberweerbaarheidsverordening (CRA)", soort: "verordening",
    toelichting: "Producten met digitale elementen. Meldplicht voor actief misbruikte kwetsbaarheden vanaf 11 september 2026; de overige eisen gelden vanaf 11 december 2027.", verwijzingen: ["Bijlage I Essentiële cyberbeveiligingseisen"] },
  { id: "AIA", code: "(EU) 2024/1689", titel: "AI-verordening", soort: "verordening",
    toelichting: "Relevant als een AI-systeem een veiligheidscomponent van een machine is; dan geldt het als AI-systeem met hoog risico.", verwijzingen: ["Art. 6 Classificatie hoog risico", "Bijlage I Harmonisatiewetgeving van de Unie"] },
  { id: "CPR", code: "(EU) 305/2011 / (EU) 2024/3110", titel: "Bouwproductenverordening", soort: "verordening",
    toelichting: "Dragende staal- en aluminiumconstructies die als bouwproduct in de handel komen: CE-markering via EN 1090-1. De nieuwe CPR 2024/3110 wordt gefaseerd van toepassing.", verwijzingen: ["Prestatieverklaring (DoP)"] },
  { id: "ROHS", code: "2011/65/EU", titel: "RoHS-richtlijn", soort: "richtlijn",
    toelichting: "Beperking van gevaarlijke stoffen in elektrische en elektronische apparatuur. Grote vaste industriële installaties zijn uitgezonderd.", verwijzingen: ["Art. 4 Preventie", "Bijlage II Beperkte stoffen"] },
  { id: "ARBO", code: "Arbobesluit", titel: "Arbeidsomstandighedenbesluit (NL)", soort: "nationaal",
    toelichting: "Gebruik van arbeidsmiddelen (hoofdstuk 7) en explosieveiligheid op de werkplek. Relevant voor de gebruiker/opdrachtgever en bij ingrijpende wijziging van bestaande machines.", verwijzingen: ["Hoofdstuk 7 Arbeidsmiddelen", "Art. 3.5a-3.5f Explosieve atmosferen"] },
];

// type: A = basisnorm, B = groepsnorm (B1 aspecten, B2 voorzieningen), C = productnorm, P = proces/kwaliteit
export const NORMEN = [
  { code: "EN ISO 12100:2010", titel: "Veiligheid van machines — Algemene ontwerpbeginselen — Risicobeoordeling en risicoreductie", type: "A", domein: "risico",
    clausules: ["5.3 Bepalen grenzen van de machine", "5.4 Identificatie van gevaren", "5.5 Risicoschatting", "5.6 Risico-evaluatie", "6.2 Inherent veilig ontwerp", "6.3 Afscherming en aanvullende beschermende maatregelen", "6.4 Informatie voor gebruik", "7 Documentatie", "Bijlage B Voorbeelden van gevaren"] },
  { code: "ISO/TR 14121-2:2012", titel: "Risicobeoordeling — Praktische richtlijnen en voorbeelden van methoden", type: "A", domein: "risico", clausules: ["Hybride methode voor risicoschatting", "Risicomatrix en risicograaf"] },
  { code: "EN ISO 13849-1:2023", titel: "Veiligheidsgerelateerde delen van besturingssystemen — Deel 1: Algemene ontwerpbeginselen", type: "B1", domein: "functionele veiligheid",
    clausules: ["4 Ontwerpoverwegingen", "5 Specificatie veiligheidsfuncties", "6 Bepaling vereist Performance Level (PLr)", "Bijlage A Risicograaf voor PLr", "Bijlage C MTTFd-waarden en B10D", "Bijlage E Diagnostische dekking", "Bijlage F Common cause failure", "Categorieën B, 1, 2, 3, 4"] },
  { code: "EN ISO 13849-2:2012", titel: "Veiligheidsgerelateerde delen van besturingssystemen — Deel 2: Validatie", type: "B1", domein: "functionele veiligheid", clausules: ["Validatieplan", "Validatie door analyse en beproeving", "Bijlagen A-D Beproefde principes per techniek"] },
  { code: "EN IEC 62061:2021", titel: "Functionele veiligheid van veiligheidsgerelateerde besturingssystemen (SIL)", type: "B1", domein: "functionele veiligheid", clausules: ["Specificatie veiligheidsfuncties", "SIL-toewijzing (bijlage A)", "Subsysteemarchitecturen"] },
  { code: "EN IEC 60204-1:2018", titel: "Elektrische uitrusting van machines — Algemene eisen", type: "B1", domein: "elektrisch",
    clausules: ["5 Netaansluiting en scheidingsschakelaar", "6 Bescherming tegen elektrische schok", "7 Bescherming van de uitrusting", "9 Besturingsfuncties en stopcategorieën", "10 Bedieningsorganen", "12 Geleiders en kabels", "13 Bedrading", "17 Documentatie", "18 Verificatie"] },
  { code: "EN ISO 13850:2015", titel: "Noodstop — Ontwerpbeginselen", type: "B2", domein: "functionele veiligheid", clausules: ["Stopcategorie 0 of 1", "Bedieningsorgaan en terugstellen"] },
  { code: "EN ISO 13855:2010", titel: "Plaatsing van beveiligingen in verband met naderingssnelheden", type: "B1", domein: "afscherming", clausules: ["Algemene formule S = K·T + C", "Elektrogevoelige beveiligingen", "Tweehandenbediening"], opmerking: "ISO 13855:2024 is gepubliceerd; controleer welke editie geharmoniseerd is." },
  { code: "EN ISO 13857:2019", titel: "Veiligheidsafstanden om gevarenzones niet met boven- en onderste ledematen te bereiken", type: "B1", domein: "afscherming", clausules: ["Reiken over beschermende constructies", "Reiken door openingen"] },
  { code: "EN ISO 13854:2019", titel: "Minimale openingen om het beknellen van lichaamsdelen te voorkomen", type: "B1", domein: "afscherming", clausules: [] },
  { code: "EN ISO 14118:2017", titel: "Voorkomen van onverwacht starten", type: "B1", domein: "functionele veiligheid", clausules: ["Isoleren en energie afvoeren", "Lockout/tagout"] },
  { code: "EN ISO 14119:2013", titel: "Vergrendelingsinrichtingen gekoppeld aan afschermingen", type: "B2", domein: "afscherming", clausules: ["Typen 1-4 vergrendeling", "Maatregelen tegen omzeilen", "Vergrendeling met slot"], opmerking: "ISO 14119:2024 is gepubliceerd; controleer de geharmoniseerde editie." },
  { code: "EN ISO 14120:2015", titel: "Afschermingen — Algemene eisen voor ontwerp en constructie", type: "B2", domein: "afscherming", clausules: [] },
  { code: "EN ISO 14122-1/-2/-3/-4", titel: "Permanente toegangsmiddelen tot machines (trappen, bordessen, leuningen, ladders)", type: "B2", domein: "toegang", clausules: [] },
  { code: "EN ISO 4413:2010", titel: "Hydraulische systemen — Algemene regels en veiligheidseisen", type: "B1", domein: "fluïdtechniek", clausules: [] },
  { code: "EN ISO 4414:2010", titel: "Pneumatische systemen — Algemene regels en veiligheidseisen", type: "B1", domein: "fluïdtechniek", clausules: [] },
  { code: "EN ISO 20607:2019", titel: "Gebruikershandleiding — Algemene opstelregels", type: "B1", domein: "documentatie", clausules: [] },
  { code: "EN IEC/IEEE 82079-1:2020", titel: "Opstellen van gebruiksinformatie voor producten", type: "B1", domein: "documentatie", clausules: [] },
  { code: "EN ISO 7010", titel: "Grafische symbolen — Veiligheidskleuren en veiligheidstekens", type: "B1", domein: "documentatie", clausules: [] },
  { code: "EN ISO 11161:2007", titel: "Geïntegreerde fabricagesystemen", type: "B1", domein: "risico", clausules: [] },
  { code: "EN ISO 10218-1:2025 / -2:2025", titel: "Robotica — Veiligheidseisen voor industriële robots en robottoepassingen", type: "C", domein: "robotica", clausules: ["Samenwerkende toepassingen (voorheen ISO/TS 15066)"] },
  { code: "EN 619 / EN 620", titel: "Continue transportsystemen (stukgoed / bandtransporteurs voor bulk)", type: "C", domein: "transport", clausules: [] },
  { code: "EN IEC 61439-1/-2", titel: "Laagspanningsschakel- en verdeelinrichtingen", type: "C", domein: "elektrisch", clausules: ["Ontwerpverificatie", "Routineverificatie"] },
  { code: "EN IEC 61000-6-2 / -6-4", titel: "EMC — Immuniteit en emissie voor industriële omgevingen", type: "B1", domein: "elektrisch", clausules: [] },
  { code: "EN 60529", titel: "Beschermingsgraden van omhulsels (IP-code)", type: "B1", domein: "elektrisch", clausules: [] },
  { code: "EN 13445", titel: "Onverhitte drukvaten", type: "C", domein: "druk", clausules: ["Deel 3 Ontwerp", "Deel 5 Inspectie en beproeving"] },
  { code: "EN 13480", titel: "Metalen industriële leidingsystemen", type: "C", domein: "druk", clausules: [] },
  { code: "EN 1127-1:2019", titel: "Explosieve atmosferen — Explosiepreventie en -bescherming — Basisbegrippen", type: "A", domein: "explosie", clausules: ["Identificatie ontstekingsbronnen"] },
  { code: "EN ISO 80079-36/-37", titel: "Niet-elektrische apparatuur voor explosieve atmosferen", type: "B1", domein: "explosie", clausules: ["Ontstekingsgevarenbeoordeling"] },
  { code: "EN IEC 60079-serie", titel: "Explosieve atmosferen (elektrisch materieel, zone-indeling deel 10-1)", type: "B1", domein: "explosie", clausules: [] },
  { code: "EN 1090-1/-2", titel: "Vervaardiging van staal- en aluminiumconstructies (CE, uitvoeringsklassen EXC1-EXC4)", type: "C", domein: "constructie", clausules: ["Deel 2 Bijlage B Keuze uitvoeringsklasse", "Factory production control (FPC)"] },
  { code: "EN 1990 / EN 1993-1-1", titel: "Eurocode 0 Grondslagen / Eurocode 3 Staalconstructies", type: "C", domein: "constructie", clausules: ["Partiële factoren γM0, γM1", "Uiterste en bruikbaarheidsgrenstoestand"] },
  { code: "EN IEC 62443-serie", titel: "Beveiliging van industriële automatiserings- en besturingssystemen", type: "B1", domein: "cyber", clausules: ["3-3 Systeemeisen en security levels", "4-1 Secure product development"] },
  { code: "EN IEC 61508", titel: "Functionele veiligheid van E/E/PE-systemen", type: "A", domein: "functionele veiligheid", clausules: [] },
  { code: "EN ISO 3744", titel: "Akoestiek — Bepaling geluidvermogensniveau", type: "B1", domein: "geluid", clausules: [] },
  { code: "EN 614-1", titel: "Ergonomische ontwerpbeginselen", type: "B1", domein: "ergonomie", clausules: [] },
  { code: "NEN 1010", titel: "Elektrische installaties voor laagspanning (NL)", type: "N", domein: "elektrisch", clausules: [] },
  { code: "NEN 3140", titel: "Bedrijfsvoering van elektrische installaties — Laagspanning (NL)", type: "N", domein: "elektrisch", clausules: [] },
  { code: "ISO 9001:2015", titel: "Kwaliteitsmanagementsystemen", type: "P", domein: "kwaliteit", clausules: ["8.3 Ontwerp en ontwikkeling", "8.5.6 Beheersing van wijzigingen"] },
];

/** Kenmerken die de toepasselijkheid van wetgeving en normen bepalen (wizard bij een project). */
export const KENMERKEN = [
  { id: "bewegendeDelen", vraag: "Heeft de machine aangedreven bewegende delen?" },
  { id: "elektrisch", vraag: "Elektrische uitrusting (net- of stuurstroom > 50 V AC / 75 V DC)?" },
  { id: "pneumatisch", vraag: "Pneumatiek?" },
  { id: "hydraulisch", vraag: "Hydrauliek?" },
  { id: "drukapparatuur", vraag: "Drukapparatuur met PS > 0,5 bar (vaten, leidingen, appendages)?" },
  { id: "atex", vraag: "Toepassing in of met een explosieve atmosfeer (ATEX-zone)?" },
  { id: "robot", vraag: "Industriële robot of robotcel?" },
  { id: "transport", vraag: "Transportband / continu transport?" },
  { id: "draadloos", vraag: "Draadloze communicatie of afstandsbediening?" },
  { id: "netwerk", vraag: "Netwerkverbinding, software-updates of remote access?" },
  { id: "aiVeiligheid", vraag: "Zelflerend gedrag / AI in een veiligheidsfunctie?" },
  { id: "staalconstructie", vraag: "Dragende staalconstructie (bordes, frame, steiger) als onderdeel van de levering?" },
  { id: "toegang", vraag: "Bordessen, trappen of ladders voor bediening of onderhoud?" },
  { id: "geluid", vraag: "Geluidsniveau mogelijk > 70 dB(A) op de werkplek?" },
  { id: "hoogRisico", vraag: "Valt de machine onder de categorieën met hoog risico (bijlage I deel A MVO / bijlage IV MRL)?" },
  { id: "nietVoltooid", vraag: "Is het een niet voltooide machine (wordt ingebouwd door een ander)?" },
  { id: "bestaandeMachine", vraag: "Gaat het om ombouw van een bestaande machine (mogelijk ingrijpende wijziging)?" },
];

/** Bepaalt het regime op basis van de datum van in de handel brengen / ingebruikname. */
export function regime(datum) {
  if (!datum) return "MVO";
  return String(datum) >= MACHINEVERORDENING_VANAF ? "MVO" : "MRL";
}

/** Regelgebaseerde toepasselijkheid. Basis voor elk project; AI kan dit aanvullen, nooit stil vervangen. */
export function toepasselijkheid(kenmerken = {}, datum) {
  const k = kenmerken || {};
  const r = regime(datum);
  const wet = [{ id: r, reden: r === "MVO" ? "In de handel brengen vanaf 20-01-2027" : "In de handel brengen vóór 20-01-2027" }];
  const normen = [
    { code: "EN ISO 12100:2010", reden: "Risicobeoordeling is altijd verplicht" },
    { code: "EN ISO 20607:2019", reden: "Gebruikershandleiding" },
    { code: "EN ISO 7010", reden: "Veiligheidstekens" },
  ];
  const n = (code, reden) => normen.push({ code, reden });
  if (k.bewegendeDelen) {
    n("EN ISO 13849-1:2023", "Veiligheidsfuncties in de besturing"); n("EN ISO 13849-2:2012", "Validatie veiligheidsfuncties");
    n("EN ISO 13850:2015", "Noodstop"); n("EN ISO 14118:2017", "Onverwacht starten"); n("EN ISO 14120:2015", "Afschermingen");
    n("EN ISO 14119:2013", "Vergrendelde afschermingen"); n("EN ISO 13857:2019", "Veiligheidsafstanden"); n("EN ISO 13855:2010", "Plaatsing beveiligingen");
    n("EN ISO 13854:2019", "Minimale openingen");
  }
  if (k.elektrisch) {
    n("EN IEC 60204-1:2018", "Elektrische uitrusting"); n("EN IEC 61000-6-2 / -6-4", "EMC industriële omgeving"); n("EN IEC 61439-1/-2", "Schakelkast"); n("EN 60529", "IP-graad");
    wet.push({ id: "EMC", reden: "Elektrische/elektronische uitrusting" });
  }
  if (k.pneumatisch) n("EN ISO 4414:2010", "Pneumatiek");
  if (k.hydraulisch) n("EN ISO 4413:2010", "Hydrauliek");
  if (k.drukapparatuur) { wet.push({ id: "PED", reden: "PS > 0,5 bar: categorie bepalen (bijlage II)" }); n("EN 13445", "Drukvaten"); n("EN 13480", "Leidingwerk"); }
  if (k.atex) { wet.push({ id: "ATEX", reden: "Apparatuur voor explosieve atmosfeer" }); n("EN 1127-1:2019", "Explosiepreventie"); n("EN ISO 80079-36/-37", "Niet-elektrische Ex-apparatuur"); if (k.elektrisch) n("EN IEC 60079-serie", "Elektrisch Ex-materieel"); }
  if (k.robot) { n("EN ISO 10218-1:2025 / -2:2025", "Robottoepassing"); n("EN ISO 11161:2007", "Geïntegreerd systeem"); }
  if (k.transport) n("EN 619 / EN 620", "Transportsystemen");
  if (k.draadloos) wet.push({ id: "RED", reden: "Radiozender/-ontvanger" });
  if (k.netwerk) { wet.push({ id: "CRA", reden: "Product met digitale elementen (eisen vanaf 11-12-2027)" }); n("EN IEC 62443-serie", "Industriële cybersecurity"); }
  if (k.aiVeiligheid) wet.push({ id: "AIA", reden: "AI in veiligheidscomponent: hoog-risico AI-systeem" });
  if (k.staalconstructie) { wet.push({ id: "CPR", reden: "Dragende constructie als bouwproduct (indien los geleverd)" }); n("EN 1090-1/-2", "Uitvoeringsklasse en FPC"); n("EN 1990 / EN 1993-1-1", "Constructieve berekening"); }
  if (k.toegang) n("EN ISO 14122-1/-2/-3/-4", "Toegangsmiddelen");
  if (k.geluid) n("EN ISO 3744", "Geluidsemissie opgeven in handleiding");
  if (k.bestaandeMachine) wet.push({ id: "ARBO", reden: "Ombouw bestaande machine: beoordelen op ingrijpende wijziging" });
  const notities = [];
  if (k.hoogRisico) notities.push(r === "MVO"
    ? "Hoog-risicomachine (bijlage I deel A): conformiteitsbeoordeling met een aangemelde instantie is vereist; zelfbeoordeling volstaat niet."
    : "Machine uit bijlage IV: interne controle alleen toegestaan bij volledige toepassing van geharmoniseerde normen; anders aangemelde instantie.");
  if (k.nietVoltooid) notities.push("Niet voltooide machine: verklaring van inbouw en montagehandleiding in plaats van CE-markering.");
  if (r === "MRL") notities.push("Let op: vanaf 20 januari 2027 geldt de Machineverordening. Machines die daarna in de handel komen moeten aan de verordening voldoen.");
  if (k.netwerk && r === "MVO") notities.push("Machineverordening bijlage III 1.1.9 en 1.2.1: bescherming tegen corruptie en betrouwbaarheid van besturing aantonen.");
  return { regime: r, wetgeving: wet, normen, notities };
}

/** Gevarengroepen volgens EN ISO 12100 bijlage B (eigen formulering). */
export const GEVARENGROEPEN = [
  { id: "mechanisch", naam: "Mechanisch", voorbeelden: ["Beknelling", "Snijden", "Grijpen/intrekken", "Stoten", "Uitstoten van delen", "Instabiliteit/omvallen"] },
  { id: "elektrisch", naam: "Elektrisch", voorbeelden: ["Direct aanraken", "Indirect aanraken", "Vlamboog", "Statische elektriciteit"] },
  { id: "thermisch", naam: "Thermisch", voorbeelden: ["Hete oppervlakken", "Koude oppervlakken", "Vlammen", "Straling van warmtebronnen"] },
  { id: "geluid", naam: "Geluid", voorbeelden: ["Gehoorschade", "Maskeren van signalen"] },
  { id: "trilling", naam: "Trillingen", voorbeelden: ["Hand-armtrillingen", "Lichaamstrillingen"] },
  { id: "straling", naam: "Straling", voorbeelden: ["Laser", "UV/IR", "Elektromagnetische velden"] },
  { id: "materialen", naam: "Materialen en stoffen", voorbeelden: ["Stof", "Dampen", "Explosieve atmosfeer", "Biologische agentia"] },
  { id: "ergonomisch", naam: "Ergonomisch", voorbeelden: ["Houding", "Tillen", "Verlichting", "Bedieningsfouten"] },
  { id: "omgeving", naam: "Gebruiksomgeving", voorbeelden: ["Vocht", "Temperatuur", "Wind", "Uitval energie"] },
  { id: "combinatie", naam: "Combinatie / besturing", voorbeelden: ["Onverwacht starten", "Falen besturing", "Cyberaanval op besturing", "Software-fout"] },
];

export const LEVENSFASEN = ["Transport", "Montage en installatie", "Inbedrijfstelling", "Normaal bedrijf", "Instellen / omstellen", "Storing zoeken", "Reinigen", "Onderhoud", "Ontmanteling"];

/** Drie-stappenmethode risicoreductie (EN ISO 12100 §6.1). */
export const MAATREGELSTAPPEN = [
  { id: "ontwerp", naam: "1. Inherent veilig ontwerp", ref: "EN ISO 12100 §6.2" },
  { id: "afscherming", naam: "2. Afscherming / beveiliging", ref: "EN ISO 12100 §6.3" },
  { id: "veiligheidsfunctie", naam: "2b. Veiligheidsfunctie in besturing", ref: "EN ISO 13849-1 / EN IEC 62061" },
  { id: "informatie", naam: "3. Informatie voor gebruik", ref: "EN ISO 12100 §6.4" },
];

/** Technisch dossier per regime. `bron` = automatisch gegenereerd uit een module van de app. */
export function dossierStructuur(r = "MVO", { nietVoltooid = false } = {}) {
  const ref = r === "MVO" ? "MVO bijlage IV" : "MRL bijlage VII";
  const lijst = [
    { id: "beschrijving", titel: "Algemene beschrijving van de machine en beoogd gebruik", ref },
    { id: "tekeningen", titel: "Overzichtstekening en detailtekeningen", ref },
    { id: "schemas", titel: "Schema's besturing (elektrisch, pneumatisch, hydraulisch) met werkingsbeschrijving", ref },
    { id: "risicobeoordeling", titel: "Risicobeoordeling (EN ISO 12100) en toegepaste maatregelen", ref, bron: "risico" },
    { id: "eisenlijst", titel: "Toegepaste essentiële eisen en geharmoniseerde normen", ref, bron: "normen" },
    { id: "veiligheidsfuncties", titel: "Specificatie en validatie van veiligheidsfuncties (PLr/PL)", ref: "EN ISO 13849-1/-2", bron: "veiligheid" },
    { id: "berekeningen", titel: "Berekeningen en beproevingsrapporten", ref, bron: "berekeningen" },
    { id: "verificatie", titel: "Verificatie- en validatieresultaten (FAT/SAT)", ref, bron: "verificatie" },
    { id: "handleiding", titel: nietVoltooid ? "Montagehandleiding" : "Gebruikershandleiding", ref: nietVoltooid ? (r === "MVO" ? "MVO bijlage XI" : "MRL bijlage VI") : "EN ISO 20607" },
    { id: "verklaring", titel: nietVoltooid ? "Verklaring van inbouw" : (r === "MVO" ? "EU-conformiteitsverklaring" : "EG-verklaring van overeenstemming"), ref: r === "MVO" ? "MVO bijlage V" : "MRL bijlage II", bron: "verklaring" },
    { id: "productie", titel: "Maatregelen om overeenstemming bij (serie)productie te borgen", ref },
  ];
  if (r === "MVO") lijst.splice(6, 0, { id: "cyber", titel: "Bescherming tegen corruptie en softwaregerelateerde veiligheidsaspecten", ref: "MVO bijlage III 1.1.9 / 1.2.1" });
  return lijst;
}

/** Engineeringproces: fasen met gates. Criteria worden in workflow.js automatisch geëvalueerd. */
export const FASEN = [
  { id: "intake", naam: "Opdracht en scope", doel: "Beoogd gebruik, redelijkerwijs voorzienbaar misbruik en grenzen van de machine vastleggen.", ref: "EN ISO 12100 §5.3",
    checklist: ["Klantspecificatie / URS ontvangen en beoordeeld", "Leveringsgrenzen (scope en interfaces) afgesproken", "Projectteam en verantwoordelijkheden bekend"] },
  { id: "eisen", naam: "Eisen en regelgeving", doel: "Toepasselijke wetgeving en normen bepalen; eisen meetbaar formuleren met verificatiemethode.", ref: "ISO 9001 §8.3.3",
    checklist: ["Toepasselijke wetgeving bevestigd door verantwoordelijke engineer", "Klanteisen en wettelijke eisen zijn traceerbaar vastgelegd"] },
  { id: "concept", naam: "Concept en ontwerp", doel: "Conceptkeuze met inherent veilig ontwerp als eerste stap.", ref: "EN ISO 12100 §6.2",
    checklist: ["Conceptontwerp beoordeeld (designreview 1)", "Alternatieven en ontwerpkeuzes vastgelegd"] },
  { id: "risico", naam: "Risicobeoordeling", doel: "Gevaren identificeren per levensfase, risico schatten en evalueren, maatregelen volgens de drie-stappenmethode.", ref: "EN ISO 12100 §5-6",
    checklist: ["Risicobeoordeling in een multidisciplinair team uitgevoerd", "Restrisico's zijn doorvertaald naar de handleiding"] },
  { id: "veiligheid", naam: "Functionele veiligheid", doel: "Veiligheidsfuncties specificeren, PLr bepalen en ontwerpen op PL ≥ PLr.", ref: "EN ISO 13849-1",
    checklist: ["Veiligheidsplan / validatieplan opgesteld", "SISTEMA- of gelijkwaardige berekening bijgevoegd"] },
  { id: "detail", naam: "Detailengineering en berekeningen", doel: "Uitwerking, dimensionering en berekeningen met vier-ogencontrole.", ref: "ISO 9001 §8.3.4",
    checklist: ["Designreview 2 (detail) uitgevoerd", "Inkoopspecificaties kritische componenten vrijgegeven"] },
  { id: "verificatie", naam: "Verificatie en validatie", doel: "Elke eis aantoonbaar geverifieerd; veiligheidsfuncties gevalideerd; FAT/SAT.", ref: "EN ISO 13849-2, EN IEC 60204-1 §18",
    checklist: ["FAT uitgevoerd en getekend", "Elektrische verificatie (doorgaande beschermingsleiding, isolatie, spanningstest) uitgevoerd"] },
  { id: "dossier", naam: "Technisch dossier en conformiteit", doel: "Technisch dossier compleet, handleiding en verklaring opgesteld.", ref: "MVO bijlage IV / MRL bijlage VII",
    checklist: ["Handleiding in de taal van het land van gebruik", "Typeplaat en markering gecontroleerd"] },
  { id: "vrijgave", naam: "Vrijgave en CE-markering", doel: "Formele vrijgave, ondertekende verklaring, CE-markering, archivering (10 jaar).", ref: "MVO art. 10",
    checklist: ["Verklaring ondertekend door gemachtigde", "Dossier gearchiveerd (bewaartermijn 10 jaar)"] },
];

export const ROLLEN = {
  beheerder: "Beheerder",
  engineer: "Engineer",
  reviewer: "Reviewer / goedkeurder",
  lezer: "Alleen lezen",
};
