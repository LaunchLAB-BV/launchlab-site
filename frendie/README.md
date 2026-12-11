# Frendie · v0.3.0

**Leuke plannen. Nieuwe vrienden.** Een webapp om kleine activiteiten te organiseren, mee te doen en na een fijne ontmoeting opnieuw af te spreken. Gericht op vriendschap. Pilotgebied: Groningen, startend vanuit Blauwestad.

Next.js 16 · React 19 · TypeScript · Tailwind CSS 4 · PostgreSQL 16 met Row Level Security · realtime chat via SSE en PostgreSQL LISTEN/NOTIFY.

Deze release bevat de volledige Dockerinstallatie: webapp, database, automatische initialisatie, migraties en achtergrondtaken. De broncode, productiebuild en databasecontroles zijn uitgevoerd. De Compose-configuraties zijn met de officiële CLI gecontroleerd; **containerimages bouwen en de volledige stack starten zijn in de bouwomgeving niet uitgevoerd**, omdat daar geen Dockerdaemon beschikbaar was. Zie [FUNCTIONELE-CONTROLE.md](FUNCTIONELE-CONTROLE.md) voor de precieze testdekking.

## Snel starten met Docker

Pak het pakket uit en open een terminal in de map `frendie`, naast `docker-compose.yml`. Installeer en start Docker Desktop met **Linux-containers**, of Docker Engine met **Compose v2.24 of nieuwer**. Voor deze route hoef je Node.js of PostgreSQL niet afzonderlijk te installeren.

### Windows · PowerShell

```powershell
powershell -ExecutionPolicy Bypass -File scripts/docker-start.ps1 -Demo
```

### Linux of macOS

```bash
bash scripts/docker-start.sh --demo
```

Open daarna <http://localhost:3000>. De eerste start bouwt de images en kan enkele minuten duren.

| Demo-inlog | Waarde |
| --- | --- |
| E-mailadres | `chantal@demo.frendie.eu` |
| Wachtwoord | `frendie-demo-2026` |

De setup maakt `.env` met drie verschillende willekeurige databasewachtwoorden en bewaart een bestaande configuratie. De database krijgt een blijvend volume. Rollen, database en nog ontbrekende migraties worden automatisch ingericht voordat web en achtergrondtaken starten.

**Zonder voorbeeldgegevens:** laat `-Demo` of `--demo` weg. Registreer vervolgens zelf een account. Lokale verificatie- en herstellinks staan op <http://localhost:3000/dev/postvak>; er wordt lokaal geen echte e-mail verstuurd. Dit postvak toont alle ontwikkelmails en is alleen voor de eigen testcomputer bedoeld.

**Een volgende normale start:** `docker compose up -d --wait`. Gebruik de demo-optie alleen wanneer je de voorbeeldgegevens opnieuw wilt vullen: die seed vervangt de bestaande demo-inhoud en bijbehorende interacties. Een gewone start wist geen gegevens.

```bash
docker compose ps -a
docker compose logs --tail=80 web jobs
docker compose stop
docker compose up -d --wait
```

Voor een andere poort, productie met HTTPS, back-ups, updates en probleemoplossing: **[docs/DOCKER.md](docs/DOCKER.md)**. Dat is de leidende Dockerhandleiding. De productievariant is een zelfstandig Compose-bestand en wordt niet met de lokale variant gecombineerd.

## Wat de MVP bevat

De app biedt accounts, onboarding, ontdekken met filters, profiel/beschikbaarheid, plannen maken en beheren, deelname, wachtlijsten, planchat, agenda-export, bevestigingen, privékringen en datumprikkers. Verder zijn er meldingsvoorkeuren, stille uren, optionele e-mail/push, moderatie, herbeoordeling, gegevensbeheer en een dispatcher voor achtergrondtaken.

Planhulp begrijpt Nederlandse wensen met taalregels en toont passende plannen uit de database. Een optionele AI-provider kan helpen de vraag te interpreteren; een voorgesteld plan wordt eerst door de gebruiker bewerkt en gecontroleerd. De externe AI-, mail- en pushproviders zijn niet als productie-integratie getest.

Het ontwerp gebruikt violette en koraalkleurige accenten, Figtree, een eigen glimlachlogo en lokale sfeerfoto’s. De fotoverantwoording staat in `public/images/SOURCES.json`; beelden verbeelden activiteiten, geen echte deelnemers of specifieke ontmoetingsplekken.

### Verbeteringen in v0.3.0

- **Volledige Dockerstart:** automatische bootstrap, migraties, blijvende databaseopslag, healthchecks, logrotatie, afzonderlijke beheercommando’s en optionele Caddy HTTPS-proxy.
- **Betere foutafhandeling:** formulieren blijven niet onbeperkt wachten. Een onbekende opslaguitkomst wordt herkenbaar gemeld; bij een nieuw plan controleert de gebruiker eerst of het al is aangemaakt.
- **Herstellende chat:** ontbrekende berichten worden na terugkeer naar de app of herstel van de verbinding opgehaald. Tijdens zichtbaar gebruik vindt ook periodieke synchronisatie plaats.
- **Veiligere configuratie:** exacte app-origin, passende sessiecookies voor lokaal HTTP of publiek HTTPS, validatie van instellingen en readinesscontrole van migraties, databaserol en relevante RLS-tabellen.
- **Betrouwbaarder beheer:** migratiechecksums en database-locks, beperkte resetmogelijkheden, dispatcher-lock en een nette stop bij `SIGTERM`/`SIGINT`.

## Zonder Docker ontwikkelen

Deze alternatieve route vereist **Node 22+ en PostgreSQL 16** op de computer. Voor de Dockerroute hierboven zijn deze native installatiestappen niet nodig.

### Windows

```powershell
npm ci
npm run setup:windows
npm run dev
```

Het bestaande PowerShell-script zoekt PostgreSQL, maakt ontwikkelrollen/databases aan en vult de demodata. Het is niet op Windows uitgevoerd in deze bouwomgeving. Het gebruikt bekende ontwikkelwachtwoorden en is niet bedoeld als productie-installatie.

### Linux of macOS

```bash
npm ci
cp .env.example .env.local
```

Controleer de databaseverbindingen in `.env.local`. Maak met een lokale databasebeheerder de ontwikkelrollen en databases uit `db/setup-local.sql` aan. Op een gebruikelijke Linux-installatie kan dat met:

```bash
sudo -u postgres psql -v ON_ERROR_STOP=1 -f db/setup-local.sql
npm run db:migrate
npm run dev
```

Op macOS gebruik je dezelfde SQL met de beheerverbinding van jouw PostgreSQL-installatie. Wil je fictieve voorbeelden, zet dan `DEMO_MODE=true` in `.env.local` en voer afzonderlijk `npm run db:seed` uit. Open de app op <http://localhost:3000>.

Start voor wachtlijsten, herinneringen en bezorgpogingen in een tweede terminal `npm run jobs:watch`. De lokale npm-beheercommando’s laden `.env.local` wanneer dat bestand bestaat. Productie gebruikt afzonderlijke configuratie voor web en beheer; zie [docs/OPERATIE.md](docs/OPERATIE.md).

Tijdens `npm run dev`, met `DEMO_MODE=true`, biedt `/inloggen` ook directe demo-instap als Chantal. In de Docker-productiebuild blijft die directe route gesloten: gebruik daar de gewone demo-inlog. Met `MAIL_TRANSPORT=dev-outbox` worden mails alleen in het lokale postvak getoond.

## Belangrijkste ontwikkel- en beheercommando’s

| Commando | Doel |
| --- | --- |
| `npm run dev` | Ontwikkelserver. |
| `npm run build` / `npm start` | Productiebuild / native productieserver. |
| `npm run typecheck` / `npm run lint` | Route-types en TypeScript / ESLint. |
| `npm run test:unit` | Unit-tests zonder volledige databasetestreset. |
| `npm test` | Unit- en database-integratietests; reset de aparte testdatabase uit `.env.test`. |
| `npm run verify` | Lint, typecheck, volledige tests en productiebuild; vereist een ingerichte testdatabase. |
| `npm run test:e2e` | Browserreis; vereist bash, Python Playwright en Chrome/Chromium. |
| `npm run db:migrate` | Ontbrekende genummerde migraties uitvoeren en bekende checksums controleren. |
| `npm run db:seed` | Fictieve demo-inhoud opnieuw vullen, uitsluitend met `DEMO_MODE=true`. |
| `npm run db:reset` | Schema wissen; uitsluitend buiten productie en bij een doelnaam die eindigt op `_test`. |
| `npm run jobs:dispatch` / `npm run jobs:watch` | Eén dispatcherronde / doorlopende dispatcher. |
| `npm run jobs:cleanup` | Alleen opruiming; de dispatcher voert dit al uit. |
| `npm run db:backup` / `npm run db:restore-check` | Back-up / herstelcontrole met expliciete beheerconfiguratie. |
| `npm run admin:grant -- e-mail moderator` | Een bestaand account server-side moderatorrechten geven. |

`db:reset` weigert de gewone database `frendie`, ook in ontwikkeling. Gebruik `npm test` met de afzonderlijke testdatabase voor een herhaalbare schone testsuite.

## Gecontroleerde status van deze release

De volledige standalone-browserreis is op 2 december **24/24 geslaagd**. Zie het controleverslag voor de afzonderlijke scenario’s.

Op 2 december 2026 zijn **127/127 tests in 11 testbestanden** geslaagd tegen een echte geïsoleerde PostgreSQL 16.16-server. Typecheck en productiebuild slagen; de build genereert 66/66 pagina’s. ESLint eindigt zonder fouten, met 15 waarschuwingen. Native bootstrap en migraties zijn herhaald zonder verlies van bestaande testgegevens. De lokale en productie-Compose-configuraties, inclusief profielen, zijn geparseerd met de officiële Compose CLI v5.8.1.

De actuele browserdekking, uitvoerbestanden en beperkingen staan in [FUNCTIONELE-CONTROLE.md](FUNCTIONELE-CONTROLE.md). [STATUS.md](STATUS.md) houdt het onderscheid tussen gebouwde functies, huidige tests, historische controles en resterende ingebruikname bij. Resultaten van 1 december gelden als historie en worden niet bij de huidige suite opgeteld.

Een volledige Docker-start, publieke HTTPS-uitrol, echte SMTP/push/AI-bezorging, native Windowsinstallatie en tests op echte telefoons zijn hiermee niet bevestigd.

## Bijwerken en beheren

Volg de updateprocedure in [docs/DOCKER.md](docs/DOCKER.md): behoud configuratie en datavolume, maak eerst een back-up, bouw de nieuwe release en laat bootstrap/migraties vóór web en jobs afronden. Deze release bevat migraties tot en met **`005_operational_safety.sql`**. De runner serialiseert migraties met een database-lock en weigert gewijzigde bekende migraties of een release waarin eerder toegepaste migraties ontbreken.

Het webproces gebruikt uitsluitend de beperkte rol `frendie_app`. Eigenaarsrechten horen bij afzonderlijke migratie-, dispatcher- en back-upprocessen. Geef het webproces geen compleet beheerconfiguratiebestand. De Dockerconfiguratie bouwt de interne verbindings-URI’s uit `POSTGRES_ADMIN_PASSWORD`, `POSTGRES_OWNER_PASSWORD` en `POSTGRES_APP_PASSWORD`; oude handmatig ingevulde `DATABASE_URL`/`MIGRATION_DATABASE_URL` in het Compose-configuratiebestand worden niet gebruikt. Native installaties gebruiken die URI-variabelen wel.

De oude lokale Dockerconfiguratie startte alleen PostgreSQL. De nieuwe lokale projectnaam `frendie-local` gebruikt een eigen volume; bestaande gegevens uit een oudere opstelling worden niet automatisch overgezet. De overgang staat uitgewerkt in de Dockerhandleiding.

## Eerdere klikdemo

[Open de eerdere klikdemo](https://frendie-design-tommy.werkruimte-v-8392.chatgpt.site/). Dit is een afzonderlijke statische demonstratie met fictieve gegevens en lokale browseropslag. De Dockerrelease in dit pakket gebruikt de echte PostgreSQL-backend; de klikdemo toont niet automatisch de nieuwste bronwijzigingen.

## Projectstructuur

| Pad | Inhoud |
| --- | --- |
| `src/app/` | Schermen en API-routes. |
| `src/components/` | Interface, chat en ontmoetingsfuncties. |
| `src/server/` | Databasecontext, sessies, services, readiness, realtime en jobs. |
| `src/lib/` en `src/config/` | Voorkeuren, tijdzones, planinterpretatie, plaatsen en categorieën. |
| `db/migrations/` | Schema, RLS, rechten en versiehistorie. |
| `docker/` | HTTPS-proxyconfiguratie. |
| `scripts/` | Docker-/native setup, migratie, demodata, beheer, dispatcher en back-up/herstel. |
| `tests/` | Unit-/integratiecode, browserreis en bewaarde validatierecords. |
| `docs/DOCKER.md` | Dockerstart, productie, updates en probleemoplossing. |
| `docs/OPERATIE.md` | Rechten, native hosting, providers, back-ups en monitoring. |
