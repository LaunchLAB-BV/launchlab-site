# Frendie — functionele controle

**Versie: 1 december 2026**

Dit rapport scheidt de lokaal geteste volledige Next.js/PostgreSQL-app van de statische klikdemo. De klikdemo gebruikt fictieve gegevens en lokale browseropslag; haar gedrag bewijst geen werking van accounts, databasebeveiliging, gedeelde chat of externe berichtbezorging.

## Vastgelegde controles van 1 december

| Onderdeel | Resultaat | Bewijs |
| --- | --- | --- |
| Laatste volledige unit- en integratiesuite | **84/84 geslaagd**, 7 bestanden, Vitest 5.1.2; echte geïsoleerde PostgreSQL 16 | [release-validation-2026-12-01.txt](tests/release-validation-2026-12-01.txt) |
| TypeScript en gegenereerde route-types | **Geslaagd** na de laatste bronwijzigingen, `npm run typecheck`, exitcode 0 | [typecheck-validation-2026-12-01.txt](tests/typecheck-validation-2026-12-01.txt) |
| Productiebuild | **Geslaagd**, Next.js 16.4.6; 66/66 pagina’s gegenereerd, exitcode 0 | [build-validation-2026-12-01.txt](tests/build-validation-2026-12-01.txt) |
| Migratie, seed en dispatcher | Alle opdrachten exitcode 0; PostgreSQL 16.16 | [seed-dispatch-validation-2026-12-01.json](tests/seed-dispatch-validation-2026-12-01.json) |
| Native back-up/herstel | **10/10 controles geslaagd** met echte `pg_dump` en `pg_restore` 16.16 | [backup-restore-validation-2026-12-01.txt](tests/backup-restore-validation-2026-12-01.txt) |
| Actuele backend-browsercontrole | Onderstaande concrete flows en vijf mobiele schermen gecontroleerd | Sectie “Browsercontrole van 1 december” |

De laatste volledige run omvat de eerder afzonderlijk gecontroleerde budgetregressie en de reparatie voor concepten zonder ontmoetingsplek. Alle vier migraties, tot en met `004_draft_meeting_point.sql`, zijn daarbij toegepast. De eerdere 82/82-run en de gerichte 1/1-run blijven bewaard in `tests/nextlevel-validation-2026-12-01.txt` en `tests/budget-regression-validation-2026-12-01.txt`; ze worden niet bij het laatste totaal opgeteld. De back-up-/herstelcontrole is een afzonderlijke controle buiten Vitest.

De integratietests voeren gebruikersacties uit met de beperkte `frendie_app`-rol. De eigenaarsrol verzorgt testopzet en inspectie. Afgeschermde gegevens worden ook met rechtstreekse SQL onder de app-rol gecontroleerd, met Row Level Security ingeschakeld. Er zijn geen externe SMTP-, push- of AI-verzoeken nodig voor deze tests. De productiebuild compileert de app; dit is geen uitroltest van een productiehost. De tijdelijke mobiele QA-pagina is verwijderd en `npm run dev` gebruikt weer de overdraagbare opdracht `next dev`.

## Wat de tests dekken

| Gebied | Gecontroleerd gedrag |
| --- | --- |
| Accounts en herstel | Gebruikersreis met twee accounts, gegevens na opnieuw inloggen, verificatiegrenzen, gelijktijdige registratie, intrekken van sessies en oude herstellinks. |
| Plannen en deelname | Aanmaken, wijzigen, annuleren, filters, geen nieuwe deelname aan gesloten plannen, laatste plaatsen bij gelijktijdige aanvragen en geen dubbele deelname bij retries. Concepten zonder ontmoetingsplek blijven privé en bewaren praktische notities; publiceren vereist de plek, ook bij een gemanipuleerde publicatievlag. |
| Chat en privacy | Geen toegang voor buitenstaanders, ingetrokken toegang na vertrek, idempotente berichten en paginering van meer dan honderd gemiste berichten. |
| Veiligheid en gegevens | Blokkades, meldingen, moderatorrechten, beheerlog, eigen export, accountverwijdering en bewaartermijnen. |
| Wachtlijst | Volgorde, tijdelijke reservering, expliciete acceptatie, verlopen aanbod, opnieuw controleren van blokkades en capaciteit bij gelijktijdige acceptatie. |
| Beschikbaarheid en ontdekken | Privérooster, tijdvakmatching, tempo, harde budgetgrenzen, eerste-keerplannen en bladeren voorbij het 300e passende plan. |
| Kringen en vervolg | Twee expliciete toestemmingen na aanwezigheid, privéweigeringen, intrekken van toestemming, toegang tot privéplannen en datumprikkers, export en overdracht bij accountverwijdering. |
| Meldingen | Standaard geen externe opt-in, intrekken van toestemming vóór verzending, stille uren, claims over twee workers, begrensde retries, verlopen pushabonnement en idempotente herinneringen. Externe bezorgers zijn testdoubles. |
| Gedeelde voorzieningen | Atomaire SQL-rate-limiting zonder ruwe adressen in de limiter-tabel, realtime-ontvangst vanaf een andere PostgreSQL-verbinding en signalen pas na commit. |
| Moderatie en meting | Toewijzen/vrijgeven van meldingen, privéherbeoordeling met bevoegdheidscontrole, log van opgeheven beperking en uitsluitend opt-in productmeting. |
| Planhulp en agenda | Nederlandse datum-/budgetinterpretatie, uitsluitend bestaande passende plannen, bewerkbaar concept zonder publicatie, afwijzen van ongeldige AI-output met nagebootste antwoorden, ICS-escaping en tijdzones. |

De testcode staat in `tests/unit/` en `tests/integration/`. Tests met nagebootste SMTP-, push- of AI-antwoorden controleren applicatielogica; ze bewijzen geen bereikbaarheid of aflevering bij een echte provider.

## Demodata en dispatcher

Deze eerdere afzonderlijke seedcontrole liep vóór de laatste conceptreparatie. In een nieuwe geïsoleerde database zijn de toen aanwezige drie migraties uitgevoerd: `001_init.sql`, `002_nextlevel.sql` en `003_operations.sql`. Daarna is tweemaal geseed, met twee tussentijds gemaakte democoncepten. Beide seedruns eindigden met dezelfde aantallen: 11 demoaccounts, 17 demoplannen waarvan 15 gepubliceerd en 2 afgerond, en één kring met drie leden.

Er waren geen kringleden zonder expliciete toestemming en geen kringen uit onafgeronde plannen. Een volledige dispatcherronde eindigde met `success`. Er waren geen externe kanaalopt-ins of pushapparaten en er ontstonden geen bezorgjobs of ontwikkelmails. Dit controleert de veilige demoinitialisatie en lege dispatcherronde; de wachtrijscenario’s staan daarnaast in de integratiesuite.

## Native back-up en herstel

De afzonderlijke controle gebruikte fictieve fixturedata en een lege hersteldatabase. Gecontroleerd zijn een echt custom-format-archief, metadata met SHA-256 en bestandsmodus `0600`, weigeren van overschrijven, vereiste expliciete doelverbinding en weigeren van de brondatabase, een niet-lege doelomgeving of een onjuiste checksum.

De herstelstroom herstelde migraties, fixturedata en vijf relevante RLS-tabellen in één transactie. De bron bleef intact; later toegevoegde brondata stond niet in de eerdere snapshot. Een tweede herstel naar de inmiddels gevulde database werd geweigerd. Een gesimuleerde clientfout ruimde het onvolledige archief op en publiceerde geen ruwe, mogelijk gevoelige clientdiagnostiek.

Deze native controle is uitgevoerd vóór de laatste conceptmigratie. Het is geen Docker-test en geen hersteltest van een echte productieback-up. De uitvoerinstructies en grenzen staan in [docs/OPERATIE.md](docs/OPERATIE.md).

## Browsercontrole van 1 december

De hoofdagent heeft de onderstaande handelingen rechtstreeks in de ontwikkelversie van de volledige backend-app met PostgreSQL gecontroleerd. De laatste conceptcontrole vond plaats nadat migratie `004_draft_meeting_point.sql` met de normale migratierunner was toegepast. Dit was geen nieuwe uitvoering van de volledige oorspronkelijke Playwright-suite.

| Handeling | Waargenomen resultaat |
| --- | --- |
| Persoonlijke startpagina op desktop | De pagina “Voor jou” en persoonlijke onderdelen waren zichtbaar. |
| Planhulp: “Morgen koffie drinken in Blauwestad met maximaal 4 mensen” | De parser vond een bestaand passend koffieplan en gaf aan dat 14:00 een aanpasbare standaardtijd voor het concept was. |
| Voorstel uit Planhulp openen | Het planformulier was overeenkomstig de ingevoerde wens ingevuld. Er werd geen plan automatisch gepubliceerd. |
| Concept met ontmoetingsplek opslaan | Het benoemde QA-concept werd bewaard. |
| Concept zonder ontmoetingsplek opslaan en herladen | Het plan bleef een concept en toonde “Nog te bepalen. Vul een openbare plek in voordat je dit plan publiceert.” |
| Datzelfde concept met lege ontmoetingsplek publiceren | Publiceren werd geweigerd met een melding dat de ontmoetingsplek verplicht is. |
| Beschikbaarheid wijzigen | Het eerste wekelijkse tijdvak op 09:30 gezet en opgeslagen; na weg- en terugnavigeren bleef de waarde staan. |
| Meldingsinstellingen opslaan | Een succesmelding bevestigde de opslag. Dit is geen bewijs van externe bezorging. |
| Mobiel: Voor jou, Beschikbaarheid, Planhulp, Kringen en Instellingen | In een testframe van 390 × 844 pixels met binnenviewport 375 pixels was op alle vijf schermen de inhoudsbreedte én scrollbreedte 375 pixels. |

Tijdens deze controle zijn twee concrete problemen opgelost: een concept vereiste onterecht al een ontmoetingsplek, en “Voor jou” had vier pixels horizontale overflow. Beide zijn na de reparatie opnieuw gecontroleerd. De integratiesuite controleert bovendien dat een gepubliceerde activiteit haar verplichte ontmoetingsplek niet kan verliezen via een gemanipuleerde publicatievlag.

In de bekeken console-uitvoer waren alleen browserextensiefouten zichtbaar. Dit is geen uitspraak over alle routes of alle browsers. Chat, wachtlijstacceptatie, echte toestellen en externe providers zijn in deze nieuwe browserronde niet doorlopen; hun servicecontroles en eventuele oudere browserresultaten blijven afzonderlijk beschreven.

## Afzonderlijke controle van de statische klikdemo

De statische demobron slaagt op 1 december met **20/20 tests** (`npm test`) en een geslaagde build (`npm run build`). Deze tests staan los van de 84 backendtests. De onderstaande browsercontrole betreft de lokale demopreview; publicatie van de vernieuwde versie wordt afzonderlijk bevestigd.

| Handeling | Waargenomen resultaat met fictieve demodata |
| --- | --- |
| Wachtlijst en plaatsaanbod | Aansluiten gaf positie 1. De expliciete demoactie om een plek vrij te maken gaf een gereserveerd aanbod, zonder automatisch mee te doen. |
| Aanbod accepteren, herladen en bevestigen | Na accepteren stond de teller op 3/3 en waren ontmoetingsdetails zichtbaar. Deelname bleef na herladen behouden; de aanwezigheidsknop toonde daarna bevestigd. |
| Terugblik en toestemming | Na “aanwezig” en “nog eens afspreken” verscheen een afzonderlijke, vooraf uitgevinkte toestemming voor een kring. Aanvinken en bewaren maakte een fictieve kring van drie personen. |
| Kring, datumprikker en vervolgconcept | Een datumprikker met twee standaardopties aangemaakt en bewaard, op de eerste optie gestemd en die omgezet naar een privé, ongepubliceerd en bewerkbaar concept. Opslaan zonder ontmoetingsplek werkte. |
| Zeven mobiele schermen | Voor jou, Beschikbaarheid, Planhulp, Wachtlijst, Terugblik, Kringen en Instellingen hadden alle een inhouds- en scrollbreedte van 375 pixels in een frame van 390 × 844 pixels met binnenviewport 375 pixels. |

Deze handelingen veranderen uitsluitend lokale browsergegevens. Er zijn geen echte deelnemers benaderd, berichten bezorgd of externe providers gebruikt. De fictieve kring en het plaatsaanbod demonstreren de gebruikersreis; ze bewijzen geen communicatie tussen verschillende gebruikers of apparaten.

## Historische controle van 30 november

De ontwerpvernieuwing van 30 november had een volledige basissuite van 36/36, daarna 7/7 gerichte demotests, een geslaagde typecheck en productiebuild. De beschreven browsercontrole gebruikte echte PostgreSQL-data in ontwikkelmodus: demo-inloggen, ontdekken en filters, deelnemen, chat versturen en herladen, een concept bewaren, uitschrijven en een meldingsdialoog openen/sluiten.

Ontdekken en Profiel zijn toen in een mobiel testframe van 390 × 844 pixels met een binnenviewport van 375 pixels gecontroleerd, zonder horizontale overflow. Dat was geen echte telefoon. De terminalregistratie staat in [functionele-controle-2026-11-30.txt](tests/functionele-controle-2026-11-30.txt). De oorspronkelijke `tests/e2e/last-run.json` en screenshots zijn historische bestanden. Deze resultaten gelden niet als nieuwe browsercontrole van alle uitbreidingen van 1 december.

De eerdere reparaties aan kalenderdatums, verplichte kostenbedragen, registratieconflicten, herstelgeldigheid, profiel-ID’s, terugkeer-URL’s en chatpaginering zijn opgenomen in de actuele testcode. De nieuwe functies vereisen nu wel de extra migraties; de oude mededeling dat schemawijzigingen niet nodig zijn, geldt alleen voor de ontwerpvernieuwing van 30 november.

## Reproduceren

Het normale projectcommando is `npm test`. Dit reset de aangewezen testdatabase en voert de suite uit. Gebruik uitsluitend een afzonderlijke testdatabase, nooit de productie- of persoonlijke ontwikkeldata.

De vastgelegde geïsoleerde runs gebruikten de migratierunner via native Node en daarna dezelfde Vitest-suite:

```bash
node --env-file=.env.test --import tsx scripts/migrate.ts --reset --quiet
node node_modules/vitest/vitest.mjs run
```

Daarmee werd een beperking van de `tsx`-CLI rond lokale IPC vermeden; schema, RLS en testasserties bleven actief. De database-instellingen moeten naar de daarvoor gestarte testcluster wijzen.

## Nog niet geverifieerd

- **Productiehosting:** volledige gedeployde gebruikersreis, HTTPS/proxy, bewaakte processen, productieback-ups en een echte uitrol met meerdere webinstanties.
- **Providers:** daadwerkelijke SMTP-verificatie/herstel/updates, VAPID-push en OpenAI-aanroepen. Planhulp werkt ook met taalregels zonder externe AI.
- **Toestellen en toegankelijkheid:** PWA-installatie en push op echte telefoons, NVDA/VoiceOver en de volledige gebruikersreis met een schermlezer.
- **Platformen:** containerimages en Compose niet gestart; Windows-installatiescript niet op Windows uitgevoerd.
- **Browserdekking:** foto-upload en wachtwoordherstel zijn niet als nieuwe volledige browserreis bevestigd. Oude browserresultaten vervangen geen nieuwe controle.
- **Schaal en pilot:** geen belasting- of volledige penetratietest, en geen juridische conformiteitsverklaring. Contactgegevens, privacytekst, communityregels en moderatieafspraken vragen afronding vóór een publieke pilot.

Realtime en rate limits zijn inmiddels gedeeld via PostgreSQL; de oude beperking tot één proces is verwijderd. De ontvangsttest vanaf een andere databaseverbinding bewijst nog geen volledige uitrol van meerdere webinstanties. PostgreSQL-notificaties zijn signalen; de opgeslagen databasegegevens blijven leidend bij synchronisatie.
