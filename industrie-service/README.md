# Clearwork × Industrie Service 6.0

Eén platform voor Industrie Service B.V.: aanvragen en AI-intake, klantenbestand met
fabriekspaspoorten, capaciteitsplanning, werkbon-app, compliance, klantportaal en directie.
Alles achter **één inlog** met rechten per rol, in het nieuwe Clearwork-design en volledig
bruikbaar op mobiel.

## Wat is nieuw in 6.0

- **Eén inlogscherm** (`/`) voor medewerkers en klanten. Na het inloggen kom je direct op je eigen scherm:

  | Rol | Start in | Ziet |
  |---|---|---|
  | Management | Overzicht | alles, inclusief directie, export en demo-reset |
  | Binnendienst / werkvoorbereiding | Overzicht | planning, werkbonnen, compliance, klantenbestand, website |
  | Buitendienst | Werkbon-app | alleen de werkbonnen |
  | Klant | Klantportaal | alleen het **eigen bedrijf**: aanvragen, opdrachten, werkbonnen, facturen, fabriekspaspoort |

  De server dwingt dit af. Elke `/api/*`-route (behalve `/api/health`) vereist een sessie
  (HttpOnly-cookie `cw_sessie` of een Bearer-token). Een klant krijgt uit `/api/state` en via
  live-updates alleen de eigen records. Een klant mag alleen eigen aanvragen toevoegen (de server
  kent het nummer toe en laat de planningsstatus ongemoeid) en het eigen paspoort bijwerken.
  De buitendienst mag alleen werkbonnen en opdrachten schrijven. Export, reset en het AI-directierapport
  zijn alleen voor management.
- **Klantenbestand met fabriekspaspoorten** (module *Klanten*). Per bedrijf staan vastgelegd:
  - toegang: poort, meldpunt, werktijden, veiligheidsfilm en parkeren;
  - veiligheid: PBM, ATEX, aarding, vrijgave en gasmeting;
  - lossen en afvoer, en de contactpersonen en goedkeurders;
  - installaties, producten met afvalstroomnummers en huisregels.

  Elk paspoort krijgt een volledigheidsscore met de lijst van wat ontbreekt. Je kunt klanten zoeken,
  filteren, toevoegen, bewerken en verwijderen. Een aanvraag kun je namens een klant starten, en je kunt
  het klantportaal bekijken zoals die klant het ziet.
- **Het paspoort vult het werk.** De aanvraagwizard vult de velden voor uit het paspoort van het
  ingelogde bedrijf. Een medewerker kiest het bedrijf uit het klantenbestand. Installaties en producten
  komen uit dat paspoort. AI-intake herkent bedrijven aan hun naam en hun andere schrijfwijzen.
  Directie toont de contract- en paspoortstatus van alle klanten.
- **Demo-klantenbestand**: 8 **fictieve** industriële bedrijven in de regio Delfzijl, Farmsum,
  Eemshaven en Foxhol (chemie, coatings, haven, energie, zout, voeding, recycling en een datacenter).
  Elk bedrijf heeft een eigen klant-demo-account. Personen, telefoonnummers en installaties zijn
  verzonnen. Echte klanten voeg je toe via *Klanten → Nieuwe klant*.
- **Offline-functie verwijderd.** Er is geen lokale wachtrij, localStorage-cache of service worker meer;
  de server is de enige bron van waarheid. Mislukt opslaan, dan zie je een foutbalk en wordt de serverstand
  opnieuw geladen. Een eerder geïnstalleerde service worker ruimt zichzelf op.
- **Nieuw design en mobiel.** Alle modules hebben de Clearwork-shell met gebruikersmenu. Planbord en directie
  hebben lichte Clearwork-kopteksten met tabbladen die je kunt scrollen. Het klantportaal heeft een
  zijbalk, op mobiel een pillnavigatie. De werkbon-app staat in een telefoonframe. Op mobiel is er een
  onderbalk. Getest op 390 px en 1440 px breed.
- **Werkruimte** (`/workspace`, opdrachtdossiers met LMRA, statusflow, bestanden en audit) gebruikt
  dezelfde login. Klanttabel en klantenbestand worden gesynchroniseerd.

## Starten met Docker (poort 8090)

```bash
cp .env.example .env          # DEMO_ACCOUNTS=1 voor de lokale demo
docker compose up -d --build
```

Windows: `powershell -ExecutionPolicy Bypass -File .\scripts\start-workspace-demo.ps1`

Open `http://localhost:8090`. Klik bij *Demo-accounts* op een rol of bedrijf; het wachtwoord is
`ClearworkDemo2026!`, tenzij je `DEMO_PASSWORD` hebt gezet.

| Demo-account | Rol |
|---|---|
| `management@demo.clearwork.local` | Management |
| `binnendienst@demo.clearwork.local` | Binnendienst |
| `werkvoorbereiding@demo.clearwork.local` | Werkvoorbereiding |
| `buitendienst@demo.clearwork.local` | Buitendienst (M. de Boer) |
| `klant@demo.clearwork.local` | Klant NoordChem B.V. |
| `klant.<klantcode>@demo.clearwork.local` | Klant van elk ander demo-bedrijf, bv. `klant.delta-coatings@…` |

Bestaande Docker-volumes blijven werken. Bij de eerste start van 6.0 wordt het klantenbestand toegevoegd
en worden ontbrekende demo-accounts aangemaakt.

## Huisstijl (Clearwork merkpakket 2.0)

De app volgt het Clearwork-merkpakket van december 2026:
- **Kleuren** staan als tokens in `src/brand.css`: Deep `#10312D`, Signal `#FFDA43`, Paper `#F4F7F2`, Mint `#DEF2E6`, Steel `#657975`, Line `#D8E3DD`.
  Geel alleen als accent of primaire actie met donkere tekst. Statuskleuren (rood/oranje/blauw) blijven functioneel.
- **Lettertype:** Inter Regular en Bold, lokaal meegeleverd in `public/fonts/` (SIL OFL). Geen externe fonts.
- **Logo's:** officiële contour-SVG's in `public/brand/`: primary op licht, reversed op donker. Hoofdlogo minimaal 180 px breed. Iconen en favicon staan in `public/`.
- **Klantlogo:** Industrie Service staat los van het Clearwork-logo, gescheiden door een lijn. De logo's worden niet samengevoegd.

## Ontwikkelen

Node.js 22.13+:

```bash
npm ci
npm test          # 29 API-/rechten-/domeintests
npm run build
npm run dev       # API op 8080 + Vite
```

- Frontend: React 19 + Vite 8 + Tailwind 4. Belangrijkste bestanden:
  - `src/main.jsx`: sessie en routing;
  - `src/Login.jsx`;
  - `src/App.jsx`: modules;
  - `src/Paspoort.jsx`: paspoort en klantenbestand;
  - `src/klanten.js`: demo-klanten en hulpfuncties, gedeeld met de server.
- API: Express 5 met `node:sqlite`. Bestanden:
  - `server/index.js`: gedeelde state, autorisatie, SSE;
  - `server/workspace.js`: login, sessies, opdrachtdossiers.

  Gegevens staan in het Docker-volume `industrie-data`.
- AI-intake werkt zonder sleutel op regels. Met `ANTHROPIC_API_KEY` wordt Claude gebruikt.

## Productie

**Installeren op een VPS (ook naast andere apps zoals VCE en LaunchLab):** zie
[`deploy/INSTALLEREN-VPS.md`](deploy/INSTALLEREN-VPS.md). Kort gezegd:
`sudo DOMEIN=industrie.jouwdomein.nl bash deploy/install.sh`.

Zie `.env.production.example`:

- `DEMO_ACCOUNTS=0`, `RESET_UIT=1` en een sterk `WORKSPACE_ADMIN_PASSWORD`;
- een HTTPS-reverse proxy, zodat het sessiecookie als `Secure` wordt gezet.

Maak daarna accounts aan via *Werkruimte → Gebruikersbeheer*. Voor een klantaccount moet de klantcode in
het klantenbestand staan.

Dit is een demonstratieplatform. Gebruik het niet met echte persoons- of bedrijfsgegevens zonder:
- een securityreview,
- back-ups,
- SSO/MFA,
- AVG-afspraken.

Er is geen formele veiligheidsvrijgave. LMRA en vergunningen blijven de verantwoordelijkheid van de mensen op locatie.
