# Frendie — projectstatus v0.3.0

_Bijgewerkt: 2 december 2026_

De bestaande Next.js/PostgreSQL-MVP is verder verbeterd en voorzien van een complete Dockerinstallatie. De release bevat automatische database-initialisatie, migraties, webapp en achtergrondtaken. De code en databaseprocessen zijn lokaal gecontroleerd; een volledige containerstart op een Docker-host moet nog worden uitgevoerd.

| Onderdeel | Status |
| --- | --- |
| Volledige app | Next.js/PostgreSQL-app met echte accounts, autorisatie, chat en achtergrondtaken. |
| Dockerrelease | Complete lokale en productieconfiguratie, setup/start-scripts, automatische bootstrap/migratie, beheercommando’s en optionele HTTPS-proxy. |
| [Eerdere klikdemo](https://frendie-design-tommy.werkruimte-v-8392.chatgpt.site/) | Afzonderlijke statische demonstratie; fictieve gegevens en lokale browseropslag. Volgt de Dockerrelease niet automatisch. |
| Publieke productieomgeving | Niet in deze werkronde ingericht of als volledige online app gevalideerd. |

## Gebouwd in de app

- **Van kennismaking naar een afspraak:** registreren, verificatie, profiel/onboarding, ontdekken, filters, plannen maken en wijzigen, deelnemen, uitschrijven en planchat. Exacte ontmoetingsdetails en chat zijn afgeschermd voor onbevoegden. Een concept mag zonder ontmoetingsplek worden bewaard; publicatie vereist een ingevulde plek.
- **Passende plannen:** privébeschikbaarheid, tempo, groepsgrootte, budgetgrenzen, eerste-keerplannen met een expliciete ontvangstbelofte en bladeren door resultaten.
- **Betrouwbare deelname:** wachtlijst met tijdelijke plaatsaanbiedingen die de gebruiker zelf accepteert, aanwezigheidsbevestiging en agenda-export in ICS-formaat.
- **Opnieuw afspreken:** privéantwoord na afloop, een kring na wederzijdse expliciete toestemming, privévervolgplannen en datumprikkers.
- **Planhulp:** Nederlandse taalregels zoeken bestaande plannen en maken een bewerkbaar voorstel. Optionele AI ondersteunt de interpretatie; publicatie blijft een bewuste gebruikersactie.
- **Meldingen en beheer:** voorkeuren, stille uren, opt-in e-mail/push, duurzame bezorgwachtrij, herinneringen, moderatie, herbeoordeling, gegevensbeheer en bewaartermijnen.

## Nieuw in v0.3.0

| Verbetering | Resultaat |
| --- | --- |
| Volledige Dockerstart | `db` → `bootstrap` → `migrate` → `web`/`jobs`; afhankelijke services wachten op een geslaagde migratie. |
| Configuratie en opslag | Unieke gegenereerde databasewachtwoorden, blijvend PostgreSQL-volume, afzonderlijke lokale/productieprojecten en geen publiek gepubliceerde databasepoort. |
| Runtime | Standalone-webimage, beperkte webrol, non-root web/operations, alleen-lezen rootbestandssysteem, tijdelijke schrijfmappen en logrotatie. |
| Healthchecks | Configuratie, verbinding, migraties, app-rol, relevante rechten en RLS worden gecontroleerd; jobs vereisen een recente succesvolle ronde. |
| Migraties | Migratie `005_operational_safety.sql`, checksums, een database-lock en weigering van ontbrekende eerder toegepaste migraties. Reset uitsluitend buiten productie op `*_test`. |
| Dispatcher | Lock tegen gelijktijdige rondes; nette stop bij `SIGTERM`/`SIGINT`, sluiten van verbindingen en hervatten via de supervisor. |
| Formulieren | Begrensde wachttijd en begrijpelijke netwerk/proxyfouten. Bij onzekere planopslag eerst controleren of het plan al bestaat. |
| Chat en pagina’s | Chat haalt na terugkeer of verbindingsherstel ontbrekende berichten op; de foutpagina vraagt bij opnieuw proberen werkelijk serverdata op. |
| Formulierstate | Lokale wijzigingen worden gescheiden van opgehaalde data; eerdere leesaanvragen overschrijven geen zojuist opgeslagen resource. |

## Actuele verificatie · 2 december

| Controle | Vastgelegd resultaat |
| --- | --- |
| Volledige unit- en PostgreSQL-integratiesuite | **127/127 geslaagd**, 11 testbestanden, echte geïsoleerde PostgreSQL 16.16-server. |
| ESLint | **0 fouten, 15 waarschuwingen**. |
| TypeScript en gegenereerde route-types | **Geslaagd**. |
| Productiebuild | **Geslaagd**, Next.js 16.4.6; 66/66 pagina’s gegenereerd. |
| Browserreis tegen de standalone-app | **24/24 geslaagd**, inclusief echte realtimechat, toegangscontrole, chatfocusherstel, bewaarde instellingen en onzekere planopslag. |
| Native bootstrap, migraties en herhaling | **Geslaagd**, bestaande testgegevens bleven behouden. |
| Compose-configuratie | Lokale en productievariant met profielen geparseerd door de officiële **Compose CLI v5.8.1**. |
| Dockerimages bouwen / containers starten | **Niet uitgevoerd:** geen Dockerdaemon in de bouwomgeving. |

Een geldige Compose-configuratie, native databasecontrole en productiebuild bewijzen niet dat de volledige stack op een Windows-pc of VPS gestart is. Die stap hoort bij de ingebruikname volgens [docs/DOCKER.md](docs/DOCKER.md).

### Historie · afzonderlijke controles van 1 december

De vorige release had **84/84 geslaagde tests**. Daarnaast waren native back-up/herstelcontroles (**10/10**), herhaalde demoinitialisatie en een begrensde browsercontrole vastgelegd. De afzonderlijke statische demobron had **20/20 tests** en eigen browsercontroles. Deze resultaten blijven historische onderbouwing: ze zijn geen nieuwe controles van v0.3.0 en worden niet bij de actuele 127 tests opgeteld. De details blijven in [het historische controleverslag](FUNCTIONELE-CONTROLE-2026-12-01.md) en de bewaarde testuitvoer staan.

## Installatie en update

**[docs/DOCKER.md](docs/DOCKER.md)** is de leidende handleiding voor lokaal starten, VPS/HTTPS, een beheerder toekennen, back-ups en updates. **[docs/OPERATIE.md](docs/OPERATIE.md)** beschrijft rechten, native installatie, providers en beheer nader.

De huidige migratiereeks eindigt bij `005_operational_safety.sql`. De automatische bootstrap en migraties behouden bestaande gegevens. De **expliciete demoseed** vervangt daarentegen de fictieve voorbeeldinhoud en bijbehorende interacties; gebruik hem niet als gewone herstart.

Bij een update blijven de configuratie en het datavolume behouden. Maak eerst een back-up. De nieuwe lokale projectnaam is `frendie-local`; een oudere database-only Dockeropstelling wordt niet automatisch daarin overgezet. Voor een bestaande productiecluster moeten admincredentials bij het bestaande volume blijven passen. Compose bouwt de app-/owner-URI’s voortaan uit afzonderlijke rolwachtwoorden.

## Nog nodig voor gebruik met echte deelnemers

1. De release daadwerkelijk bouwen/starten op de gekozen Docker-host, inclusief healthchecks, persistentie na herstart en een herstelcontrole van de eigen back-up.
2. Het eigen domein, HTTPS en de productieproxy inrichten en de gedeployde gebruikersreis met twee testaccounts controleren.
3. Verificatie, wachtwoordherstel en een opt-in update via echte SMTP laten aankomen. Push en AI zijn optioneel en vragen bij inschakelen afzonderlijke providercontroles.
4. Op echte telefoons PWA-installatie, push en de gebruikersreis controleren. Een browserframe is geen toesteltest.
5. Definitieve contactgegevens, privacytekst, communityregels en praktische moderatieafspraken invullen. De naam blijft Frendie zolang geen andere naam is gekozen.

Native Windowsinstallatie, echte SMTP/push/AI-bezorging, PWA op echte toestellen en NVDA/VoiceOver zijn niet end-to-end geverifieerd. Een echte uitrol met meerdere webinstanties vraagt ook een eigen controle van proxy, databaseconnecties en belasting. Er is geen volledige penetratietest of juridische conformiteitsverklaring uitgevoerd.
