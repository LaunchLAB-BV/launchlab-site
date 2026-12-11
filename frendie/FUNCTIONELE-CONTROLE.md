# Frendie v0.3.0 — functionele en Dockercontrole

**Datum: 2 december 2026.** De controles betreffen de volledige Next.js/PostgreSQL-app in dit pakket. Het werk is uitgevoerd met fictieve accounts en activiteiten; er zijn geen deelnemers benaderd en er is geen externe e-mail, push of AI-aanroep als bezorgtest uitgevoerd.

## Uitgevoerde releasecontroles

| Controle | Resultaat | Onderbouwing |
| --- | --- | --- |
| Volledige unit- en database-integratiesuite | **127/127 geslaagd**, 11 bestanden, Node 22.23.5 en PostgreSQL 16.16. | [Testuitvoer](tests/release-validation-2026-12-02.txt) |
| Productiebuild zonder database-/providercredentials | **Geslaagd**, Next.js 16.4.6 op Node 22.23.5, 66/66 pagina's en standalone-uitvoer. | [Builduitvoer](tests/build-validation-2026-12-02.txt) |
| TypeScript en gegenereerde route-types | **Geslaagd**. | [Typecheck](tests/typecheck-validation-2026-12-02.txt) |
| ESLint | **0 fouten, 15 waarschuwingen**. De negen bestaande UI-fouten en één bestaande testfout zijn hersteld. Resterende waarschuwingen betreffen onder meer bestaande img-tags, ongebruikte imports en overbodige eslint-commentaren. | [Lintuitvoer](tests/lint-validation-2026-12-02.txt) |
| Lokale en productie-Compose, alle profielen | **Geldig** met officiële Compose CLI v5.8.1. Startvoorwaarden, afgeschermde credentials en ontbrekende database-hostpoort gecontroleerd. | [Composecontrole](tests/compose-validation-2026-12-02.txt) |
| Browserreis tegen de standalone-app | **24/24 geslaagd**, met afzonderlijke gebruikerssessies, mobiele en desktopweergaven. | [Browseruitvoer](tests/browser-validation-2026-12-02.txt) en [resultaten per scenario](tests/e2e/last-run.json) |
| Native uitvoering van Dockerbootstrap en migraties | **Geslaagd** op PostgreSQL 16.16: rollen, database en migraties 001–005. Opnieuw bootstrap uitvoeren bewaart bestaande gegevens. | [Operationscontrole](tests/docker-native-operations-2026-12-02.txt) |
| Demoseed herhalen | **Geslaagd**: beide seedruns eindigen met 11 demoaccounts, 17 demoplannen en één kring. | [Operationscontrole](tests/docker-native-operations-2026-12-02.txt) |
| Dispatcher, overlap en nette stop | **Geslaagd**: ronde geregistreerd, tweede ronde bij vastgehouden lock overgeslagen, idle SIGTERM stopt met exitcode 0. In deze controle duurde afsluiten ongeveer 15 ms. | [Operationscontrole](tests/docker-native-operations-2026-12-02.txt) |

De unit-/integratiesuite is ook met de aanwezige Node 24-runtime geslaagd; de vastgelegde release-uitvoer hierboven is opnieuw met Node 22 gedraaid, passend bij de gekozen Docker-image. De tests voeren gebruikersacties uit met de beperkte `frendie_app`-rol. De eigenaarsrol verzorgt uitsluitend fixtures, migraties en inspectie.

**Geen uitgevoerde Dockercontainerstart:** er was geen Dockerdaemon beschikbaar. De officiële Compose-parser, echte Node-productiebuild, PostgreSQL-database en standalone-runtime zijn afzonderlijk gebruikt. Dit bewijst geen geslaagde imagebouw, volume-/netwerkmount of `docker compose up` op Windows, macOS of een VPS. De PowerShell-startscripts zijn nagekeken, maar niet op Windows uitgevoerd.

## Browsercontrole van de standalone-app

De volledige browserreis is **24/24 geslaagd**. De uitvoer staat in [browser-validation-2026-12-02.txt](tests/browser-validation-2026-12-02.txt), met de afzonderlijke resultaten in [last-run.json](tests/e2e/last-run.json). De suite gebruikte de standalone-server van de productiebuild, met `public` en `.next/static`, Node 22.23.5, een echte PostgreSQL 16.16-database en afzonderlijke browsersessies. Chromium draaide lokaal; mobiele afmetingen zijn emulatie, geen echte telefoon.

Gecontroleerd zijn registratie, onboarding en e-mailverificatie via het lokale postvak; plan aanmaken, vinden en deelnemen; gelijktijdige/dubbele deelname; echte realtimechat tussen twee accounts; behoud van gegevens na opnieuw inloggen; afgeschermde chat, exacte ontmoetingsplek en deelnemers; intrekken van chattoegang op een open verbinding; een vrijgekomen plek; gewijzigde tijden; verlopen sessies; annuleren; meldingen en moderatorrechten; geweigerde locatiepermissie; veldvalidatie en toetsenbordfocus.

De nieuwe herstelcontroles zijn ook daadwerkelijk doorlopen:

| Scenario | Waargenomen resultaat |
| --- | --- |
| Gemist realtime-signaal in de chat | Een apart testtabblad kreeg geen SSE-signaal. Een echt bericht van een tweede account werd bij vensterfocus via de berichten-API opgehaald, zonder paginaherlading. |
| Beschikbaarheid bewaren | Vrijdag 18:00–20:00 opgeslagen en na volledige herlading teruggelezen. |
| Meldingsvoorkeuren bewaren | Herinneringen uitgezet en stille uren 21:15–07:45 ingesteld; beide bleven na herladen behouden. |
| HTTP 502 tijdens planopslag | Eén geïnjecteerde mislukte POST; alle invoer bleef behouden. Publiceren en concept opslaan bleven geblokkeerd totdat de gebruiker bevestigde dat het plan nog ontbreekt. Er werd niet automatisch opnieuw verstuurd. |
| Responsieve weergaven | 24 pagina-weergaven op mobiel (390 pixels) en desktop (1280 pixels) zonder horizontale overflow. |

De verouderde testselecties uit de eerdere ontwerpversie zijn bijgewerkt naar de huidige interface, waaronder de persoonlijke startpagina `/voor-jou` en ingeklapte interesses. De productwerking is daarbij niet aangepast om oude testteksten te behouden. Screenshots zijn intern bekeken en zijn geen onderdeel van het bronpakket.

## Nieuwe regressies in de 127 tests

- **Runtimeconfiguratie en herkomst:** foutieve URL's, onveilige publieke HTTP, expliciet lokaal ontwikkelpostvak, booleans, termijnen, SMTP en gedeeltelijke providerconfiguratie. Vervalste forwarded-host en afwijkende protocol/origin worden geweigerd.
- **Readiness met echte databaserollen:** de beperkte appverbinding slaagt; de eigenaar als webverbinding, uitgeschakelde RLS en onbedoeld toegekende schrijfrechten worden geweigerd. De app kan de migratiehistorie niet aanpassen of verwijderen.
- **Migraties:** twee gelijktijdige runners passen SQL één keer toe; wijzigingen en ontbrekende toegepaste bestanden worden gedetecteerd; historische migraties zonder checksum krijgen eenmaal een controlewaarde; CRLF-checkouts wijzigen de checksum niet; de webrol en een onveilige reset worden geweigerd.
- **Clientherstel:** netwerk-/timeoutfouten, HTML-proxyantwoorden, afgebroken verzoeken, headers en bestaande veldvalidatie. Onzekere schrijfacties worden niet automatisch opnieuw verstuurd.

De bestaande suites blijven accounts, verificatie, herstel, onboarding, plannen, concurrente deelname, privacy, chat, wachtlijsten, kringen, beschikbaarheid, meldingsvoorkeuren, moderatie, gegevensbeheer, tijdzones, Planhulp en gedeelde databasevoorzieningen controleren. SMTP-/push-/AI-antwoorden in deze suites zijn testdoubles.

## Configuratie en gegevensbehoud

De bootstrap maakt ontbrekende rollen/database en controleert bestaande database-eigendom en rolmemberships vóór credentialwijzigingen. Ze reset geen schema en verwijdert geen deelnemers of plannen. Normale containerstarts voeren uitsluitend ontbrekende migraties uit. Een handmatig gekozen demoseed vervangt wel de fictieve voorbeeldgegevens en bijbehorende interacties.

De migratierunner gebruikt een database-lock en één transactie per nieuw SQL-bestand. Checksums beschermen reeds vastgelegde migratiebestanden tegen ongemerkte wijzigingen. Oude releases hadden alleen bestandsnamen; bij hun eerste update wordt de huidige bron één keer als checksum-basis vastgelegd. Dat kan geen wijzigingen aantonen die al vóór die eerste vastlegging zijn gedaan.

De publieke healthresponse geeft uitsluitend `ok` of `unavailable`. De onderliggende controle vereist geldige runtimeconfiguratie, de juiste beperkte webrol, migraties 001–005 en actieve RLS op relevante tabellen. Providerconfiguratie is geen bewijs van bereikbaarheid of bezorging.

## Zelf reproduceren

Voor de native suite: installeer de lockfile met `npm ci`, richt een afzonderlijke database met naam eindigend op `_test` en de twee rollen in, en configureer `.env.test`. Voer uit:

```bash
npm run lint
npm run typecheck
npm test
npm run build
```

`npm test` reset uitsluitend die testdatabase, buiten `NODE_ENV=production`. Gebruik geen echte deelnemersgegevens in tests. De testdatabase staat los van de blijvende lokale Dockerdatabase.

Voor de browserreis zijn daarnaast Bash, Python Playwright en een werkende Chromium-installatie nodig:

```bash
CHROME_PATH=/pad/naar/chromium npm run test:e2e
```

Het script bouwt de app, start de standalone-server op poort 3100 en voert `tests/e2e/journey.py` uit. Het gebruikt `pg` uit het project voor database-inspecties; een apart lokaal `psql`-programma is daarvoor niet nodig. `DATABASE_URL` en `MIGRATION_DATABASE_URL` kunnen via de procesomgeving naar de afzonderlijke testcluster worden gestuurd. Geef bij een afwijkende poort ook `APP_URL` en `PORT` overeenkomstig op.

Voor de Dockerstart en controle op de echte host: [docs/DOCKER.md](docs/DOCKER.md). Gebruik `docker compose config --quiet` voor controle zonder de ingevulde wachtwoorden af te drukken.

## Grenzen en historische resultaten

- Echte Docker-imagebouw/-start, Windows PowerShell, publieke DNS/certificaten en VPS-proxygedrag zijn niet als geslaagd uitgevoerd.
- SMTP-aflevering, telefoonpush en externe AI moeten op de eigen installatie worden geconfigureerd en getest.
- Er is geen nieuwe native back-up-/herstelrun van v0.3.0 uitgevoerd. De bestaande scripts zijn behouden; de eerdere 10/10 native controles van 1 december staan in het historische rapport en tellen niet mee bij de huidige suite.
- Geen loadtest, volledige penetratietest, schermlezertest of echte telefooncontrole is uitgevoerd. Het pakket is een MVP voor een pilot.

Het volledige vorige rapport blijft beschikbaar als [FUNCTIONELE-CONTROLE-2026-12-01.md](FUNCTIONELE-CONTROLE-2026-12-01.md). Daarin genoemde klikdemo- en oude browserresultaten zijn historische afzonderlijke controles en zijn niet bij de huidige totalen opgeteld.
