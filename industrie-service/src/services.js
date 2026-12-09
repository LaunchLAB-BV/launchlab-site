// Website-based product vocabulary, verified against www.industrie-service.nl on 2026-12-04.
// Machine stock and detailed compliance requirements are NOT inferred from the website.
export const DIENSTEN = [
  { id: 'vacuum', naam: 'Vacuümzuigen', groep: 'Industriële reiniging', icoon: 'truck', duur: 8, omschrijving: 'Tanks, putten, silo’s en droge of natte reststoffen veilig leegmaken.', materieel: 'Vacuümwagen + slangenset', soort: 'reiniging' },
  { id: 'hogedruk', naam: 'Hogedrukreiniging', groep: 'Industriële reiniging', icoon: 'droplets', duur: 6, omschrijving: 'Reiniging van installaties, oppervlakken, leidingen en machineonderdelen.', materieel: 'Hogedrukunit + passende slangenset', soort: 'reiniging' },
  { id: 'combi', naam: 'Combi zuigen + reinigen', groep: 'Industriële reiniging', icoon: 'wrench', duur: 12, omschrijving: 'Vervuiling verwijderen en aansluitend het systeem reinigen.', materieel: 'Combiwagen + reinigingsset', soort: 'reiniging' },
  { id: 'riool', naam: 'Riool- en putreiniging', groep: 'Industriële reiniging', icoon: 'waves', duur: 5, omschrijving: 'Putten, riolen en procesafvoer reinigen en vrijmaken.', materieel: 'Vacuüm-/reinigingswagen', soort: 'reiniging' },
  { id: 'filter', naam: 'Filtertechniek', groep: 'Technische diensten', icoon: 'wind', duur: 8, omschrijving: 'Filters in industriële installaties inspecteren en handmatig wisselen.', materieel: 'Filterwisselset, volgens scope te bepalen', soort: 'specialistisch' },
  { id: 'vuurvast', naam: 'Vuurvastwerkzaamheden', groep: 'Technische diensten', icoon: 'flame', duur: 8, omschrijving: 'Assistentie bij verwijderen en herstellen van vuurvaste bekleding.', materieel: 'Specifiek gereedschap na werkopname', soort: 'specialistisch' },
  { id: 'demontage', naam: '(De)montage', groep: 'Technische diensten', icoon: 'blocks', duur: 8, omschrijving: 'Ondersteuning bij op- en afbouw van installaties en bouwwerken.', materieel: 'Hef- en montagemiddelen volgens werkplan', soort: 'specialistisch' },
  { id: 'sloop', naam: 'Slopen, graven en sorteren', groep: 'Grond- & terreinwerk', icoon: 'hammer', duur: 8, omschrijving: 'Slopen, ontgraven, grondverzet en materiaalstromen sorteren.', materieel: 'Graafmachine / grondverzetmaterieel', soort: 'specialistisch' },
  { id: 'terrein', naam: 'Terreinonderhoud en groen', groep: 'Grond- & terreinwerk', icoon: 'trees', duur: 8, omschrijving: 'Groenvoorziening en onderhoud op industrie- en bedrijfsterreinen.', materieel: 'Terreinmaterieel volgens opdracht', soort: 'specialistisch' },
  { id: 'vegen', naam: 'Veegmachines', groep: 'Grond- & terreinwerk', icoon: 'route', duur: 6, omschrijving: 'Mechanische reiniging van verhardingen en grote oppervlakten.', materieel: 'Veegmachine', soort: 'specialistisch' },
  { id: 'winter', naam: 'Winterdienst', groep: 'Grond- & terreinwerk', icoon: 'snowflake', duur: 6, omschrijving: 'Gladheidbestrijding en bereikbaar houden van bedrijfslocaties.', materieel: 'Winterdienstmaterieel', soort: 'specialistisch' },
  { id: 'festival', naam: 'Festivalterreinen reinigen', groep: 'Grond- & terreinwerk', icoon: 'sparkles', duur: 8, omschrijving: 'Terreinen schoonmaken, afval verwijderen en schoon opleveren.', materieel: 'Reinigingsmaterieel op maat', soort: 'specialistisch' },
];
export const VERHUUR_CATEGORIEEN = [
  { id: 'minikraan', naam: 'Minikraan', omschrijving: 'Compacte kraan voor grondwerk en beperkte werkruimte.' },
  { id: 'grondverzet', naam: 'Grondverzetmachine', omschrijving: 'Materieel voor graven, verplaatsen en sorteren.' },
  { id: 'veegmachine', naam: 'Veegmachine', omschrijving: 'Reiniging van verhardingen en bedrijfsterreinen.' },
  { id: 'overig', naam: 'Overige machine', omschrijving: 'Vraag naar ander materieel; aanbod per opdracht bevestigen.' },
];
