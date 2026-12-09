# Clearwork × Industrie Service V5.0.1 — Docker-startfout verholpen

## Hotfix 5.0.1 — server startte niet in Docker

De vorige V5.0.0 bevatte `src/services.js` wel, maar kopieerde dit bestand **niet**
naar de uiteindelijke Docker runtime-image. `server/ai.js` importeert dit bestand,
waardoor Node bij de containerstart stopte met `ERR_MODULE_NOT_FOUND`.

**Opgelost in 5.0.1:** de Docker runtime-stage neemt `src/services.js` nu mee.
Er is ook een **runtime-importcontrole tijdens `docker build`** toegevoegd.
Dit type fout moet daardoor al bij het bouwen zichtbaar worden, voordat de
container kan starten. Er zijn geen V4- of V5-functionaliteiten verwijderd.

### Bestaande Docker-installatie bijwerken (poort 8090)

1. Maak voor de zekerheid een back-up van de huidige data en `.env` als die voor je belangrijk zijn.
2. Pak deze volledige ZIP uit, open PowerShell in de **map `industrie-service`**
   (waar `docker-compose.yml` staat) en voer uit:

   ```powershell
   powershell -ExecutionPolicy Bypass -File .\scripts\start-workspace-demo.ps1
   ```

   Dit bouwt de gewijzigde image en **forceert het vervangen van de oude container**.
   Het bestaande Docker-volume en de bestaande `.env` worden **niet gewist**.
   De eerste herstelstart kan eventueel met `-NoCache` uitgevoerd worden als Docker
   toch een oude build blijft gebruiken.
3. Test `http://localhost:8090/api/health`: verwacht JSON met `"versie":"5.0.1"`.
   Open `http://localhost:8090/#/cockpit` of `http://localhost:8090/workspace`.
4. Gaat er iets fout? Bekijk in dezelfde map:

   ```powershell
   docker compose ps
   docker compose logs --tail 100 industrie-service
   ```

**Gebruik geen `docker compose down -v`** bij deze update; die opdracht verwijdert het databasevolume.
De demo-startscripts zijn uitsluitend voor lokale demonstratie bedoeld en zetten de
oude, niet rolbeveiligde API aan. Zet deze installatie niet publiek toegankelijk.

---

# Clearwork × Industrie Service V5 — complete V4-functies terug + doorontwikkelde werkruimte

Deze code bouwt aantoonbaar verder op de **door de gebruiker aangeleverde `clearwork-industrieservice-v4(1).zip`**. De oorspronkelijke ruim 5.800 regels React-app in `src/App.jsx` zijn **behouden**: cockpit, meerdaags planbord, aanvragen, medewerkers, materieel, reserveringen, compliance, intake, klantportaal, LMRA, foto's, uren, weekstaten, handtekeningen, PDF-facturen en managementdashboard. Er is geen vervangende statische mock-up gemaakt.

## Waarom functies in V4 verdwenen leken

Het oude script `scripts/start-workspace-demo.ps1` zette `WORKSPACE_ONLY=1`. Daardoor werden vrijwel alle oude V4-endpoints (`/api/state`, `/api/fotos`, `/api/bijlagen` etc.) door de server geweigerd. `/workspace` toonde ook maar een eenvoudige, losstaande opdrachtapp. V5 herstelt de **complete demo** door beide applicaties tegelijk beschikbaar te maken. De lokale startscript-instellingen overrulen `WORKSPACE_ONLY=1` opzettelijk *uitsluitend in een localhost-demo*.

## Starten — Windows / Docker Desktop

Pak de ZIP uit en open PowerShell in de map met `docker-compose.yml`:

```powershell
powershell -ExecutionPolicy Bypass -File .\scripts\start-workspace-demo.ps1
```

De Windows-demo-startscripts zetten lokaal `POORT=8090`, `WORKSPACE_ONLY=0` en `DEMO_ACCOUNTS=1`, ook wanneer een oude `.env` nog een V4-instelling heeft. Ze overschrijven **geen** bestaande wachtwoorden, sleutels of `.env`-bestand. Het Docker-Compose-volume blijft bestaan; bestaande gegevens worden niet gewist. De Dockerpoort is uitsluitend aan `127.0.0.1:8090` gekoppeld.

**Open:**

| Link | Doel |
|---|---|
| `http://localhost:8090/workspace` | Beveiligde V5-werkruimte, inloggen met rol |
| `http://localhost:8090/#/cockpit` | Volledige oorspronkelijke cockpit |
| `http://localhost:8090/#/planning` | Uitgebreid V4-planbord inclusief medewerkers, machines en facturatie |
| `http://localhost:8090/#/ploeg` | V4 werkbonnen, LMRA, foto's, weekstaten, handtekeningen |
| `http://localhost:8090/#/compliance` | V4-certificaat- en keuringsregister |
| `http://localhost:8090/#/klant` | V4-klantportaal, aanvragen, verhuur |
| `http://localhost:8090/#/directie` | V4-rapportage en conceptfacturen |

**Lokale demoaccounts** (uitsluitend voor fictieve gegevens): `werkvoorbereiding@demo.clearwork.local`, `binnendienst@demo.clearwork.local`, `buitendienst@demo.clearwork.local`, `klant@demo.clearwork.local`, `management@demo.clearwork.local`. Wachtwoord voor alle vijf: `ClearworkDemo2026!`.

Bij een eerdere demo met een bestaande werkruimtedatabase worden er geen accounts of opdrachten overschreven. Voor een frisse demo kun je een nieuwe lokale projectmap/volume gebruiken; verwijder niet zomaar je bestaande volume met gegevens.

## V5: vijf werkruimten met echte server-side rechten

| Rol | Functionele onderdelen | Rechten |
|---|---|---|
| Werkvoorbereiding | aanvragen beoordelen, technische scope, vergunningstatus, risico's, materieelkeuze, controle na uitvoering, dossiers en planning | interne opdrachten inzien; inhoud voorbereiden; vrijgeven volgens statusflow |
| Binnendienst | aanvragen, klantenregister, dag/weekplanning, medewerkers toewijzen, materieel beheren, dossier en administratieve afronding | interne opdrachten en assets beheren; faseovergangen overeenkomstig rol |
| Buitendienst | persoonlijke planning, opgedragen werk, LMRA, digitale werkbon met uren, uitgevoerd werk, materiaal en afwijkingen, bestanden en notities | alleen **eigen toegewezen** opdrachten; alleen eigen werkbon schrijven; geen andere personeelsdossiers |
| Klant | aanvragen indienen, status volgen, vrijgegeven documenten, gedeelde opmerkingen, PDF/foto upload | alleen **eigen klantcode**; geen interne documenten, materieel, risicodetails of werkbonnen |
| Management | actuele operationele KPI's, uren, keuringrisico's, audittrail, accounts, opdrachten en resourceoverzicht | management- en gebruikersbeheer; niet onbeperkt operationeel wijzigen |

### Nieuwe V5-functionaliteit

- **Herkenbare navigatie:** vanuit de beveiligde werkruimte naar zes volledige V4-demomodules, en vanuit de oude cockpit naar V5. Dit zijn duidelijke gescheiden datastores totdat de migratie veilig is afgerond.
- **Operatief dashboard** met live opdrachtstatistieken en recente werkvoorraad (uit de beveiligde V5-database).
- **Klantenregister** en opdrachtformulier met selectie van klantcode.
- **Dag/weekplanning** met conflictcontrole op dubbele toewijzing van medewerkers/materieel, status en keuring op uitvoeringsdatum.
- **Materieelregister** met keuringdatum, status en beheeracties; toewijzing op opdrachtniveau.
- **Digitale V5-werkbon** voor de toegewezen medewerker: LMRA-checklist, uren (0–24), werkzaamheden, materiaalverbruik en afwijkingen. Eerst opslaan, daarna fasewissel. Geen automatische veiligheidsvrijgave.
- **Per-opdracht dossiers**: PDF/JPEG/PNG/WebP-bestanden max. 10 MB in `workspace.db`, binaire contentcheck, alleen na authenticatie ophalen; klant ziet uitsluitend vrijgegeven of zelf geüploade documenten.
- **Per-opdracht opmerkingen** met interne of klantzichtbare berichten; rollen en klantscheiding worden op serverniveau toegepast.
- **Versiebeveiliging** op opdracht- en werkbonupdates; alle belangrijke acties worden gelogd.
- **V5-demo-voorbeelden** worden alleen op een lege database en bij ingeschakelde lokale demoaccounts aangemaakt. Geen echte industriële data.
- **Offline-cache v5** voorkomt dat `/workspace` per ongeluk de oude V4-startpagina uit cache toont. De V5-werkruimte vereist online verbinding.

### Functionele status — zorgvuldig onderscheid

**Behouden in oorspronkelijke V4-demo, nog niet beveiligd geïntegreerd:** uitgebreide capaciteit/planning met weekstaten, lange-termijnreserveringen, klant/fabriekspaspoort, PDF-facturen, AI-intake, formele documenten, geavanceerde compliance-regelmotor en offline werkbonfunctionaliteit.

**Nieuw in beveiligde V5:** bovengenoemde dagplanning, assetregister, LMRA/uren-werkbon, bestanden, opmerkingen, klantgebonden taken, KPI's en gebruikersbeheer. **V4 en V5 schrijven nog niet naar één gezamenlijke database.** De koppelingen tussen de twee omgevingen zijn voor de demo navigatielinks, geen live synchronisatie. Dat is nodig om te voorkomen dat bestaande, onvoldoende afgeschermde V4-collecties klant- of personeelsdata lekken.

**Nog te bouwen voor productie:** veilige migratie van alle V4-records naar V5 met behoud van relaties; echte meerdaagse inzet en planningsslots; certificaatregels per medewerker én opdracht; klantacceptatie/handtekening met rechtsgeldige audit; offline sync met conflictoplossing; tenantisolatie; SSO/MFA, back-ups met hersteltests, antivirus/DLP, AVG/retentie, logging, rate limiting, robuuste secretopslag, securityreview en daadwerkelijke boekhoudkoppeling. **Niet publiek inzetten met persoonsgegevens of bedrijfskritische informatie**.

## Techniek en testen

- Frontend: React + Vite + CSS
- API: Express op containerpoort 8080, lokaal gepubliceerd als `127.0.0.1:8090`
- Opslag: `server/db.js` (V4-collecties in SQLite) en `server/workspace.js` (V5-recordniveau in `workspace.db`). Beide persistent via `industrie-data` Docker-volume.
- AI-intake werkt regelgebaseerd zonder sleutel, als in V4; externe AI alleen bij configuratie van `ANTHROPIC_API_KEY`.
- PWA-serviceworker cachet statische assets, geen API-responses of klantdata. V5 behoeft online server; V4 heeft eigen offline wachtrij.

Op eigen ontwikkelsysteem met Node.js 22.13+:

```bash
npm ci
npm test
npm run build
npm run dev
```

`npm test` omvat V4-API-tests en nieuwe V5-domein-/rechtenregels. `npm run build` valideert de React-frontend. **In de leveromgeving was externe npm-package-installatie niet beschikbaar**; syntaxis van JSX en de server is gecontroleerd en los uitvoerbare Node/SQLite-tests zijn geslaagd, maar een volledige build of end-to-end Docker-browsertest is hier niet geverifieerd. Zie `TESTPLAN-V5.md` voor tests op je eigen machine.

## Veilig starten in een andere omgeving

Voor productie altijd `WORKSPACE_ONLY=1`, `DEMO_ACCOUNTS=0`, `RESET_UIT=1`, sterke account-credentials, HTTPS reverse proxy, niet-publieke API, netwerkbeveiliging en een aanvullende security review. Gebruik dan **niet** de demo-startscripts: deze schakelen de oude onbeveiligde V4-collecties bewust in. Zie `.env.production.example` als uitgangspunt, geen productiegarantie.

**Bij een bestaande installatie:** back-up vóór migratie: `docker compose stop` en maak een gecontroleerde kopie van het Docker-volume `industrie-data` en de oude `.env`. De wijzigingen zijn schema-additief, maar een geteste migratie/rollback is nog geen onderdeel van V5.
