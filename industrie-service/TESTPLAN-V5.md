# Clearwork V5 — acceptatie-/regressietestplan

## Checklist na lokale Docker-build

1. Start `scripts/start-workspace-demo.ps1` met poort 8090. `docker compose ps` is `healthy` en `http://localhost:8090/api/health` meldt versie 5.0.0.
2. Open `/#/cockpit`, `/#/planning`, `/#/ploeg`, `/#/compliance`, `/#/klant`, `/#/directie`. Alle zes laden data; test een V4-aanvraag, plan in, doorloop V4-werkbon, genereer PDF, upload bijlage, test export en reset (alleen met testdata).
3. Open `/workspace`, log in als binnendienst. Controleer overzicht, opdrachten, klanten, planbord, materieel en klantcode-selectie.
4. Log in als werkvoorbereiding. Beoordeel een opdracht; sla risico’s, materiaal en vergunningstatus op; stuur via de statusflow naar voorbereid.
5. Log in als binnendienst. Stel datum en monteur in; wijs materiaal toe; probeer dezelfde medewerker en asset op dezelfde datum voor twee opdrachten in te plannen: tweede wordt geweigerd.
6. Log in als buitendienst. Bekijk **alleen eigen** opdrachten. Sla LMRA (vier controlevragen) op; zonder LMRA kan werk niet gestart worden. Registreer uren + werkzaamheden en dien uitvoering in; zonder uren of werkzaamheden wordt afronden geblokkeerd.
7. Upload PDF en foto op de order en voeg een interne opmerking toe. Controleer dat klant die items niet ziet. Maak een item klantzichtbaar en controleer dat klant het wel ziet.
8. Log in als klant. Controleer dat alleen `klant-demo`-opdrachten worden getoond en geen interne risico-, werknemer- of werkboninformatie. Dien een nieuwe aanvraag in en volg de status.
9. Log in als management. Bekijk KPI's, uren en audittrail. Voeg een gebruikersaccount toe en controleer dat de rol rechten heeft en dat een klantaccount een bestaande klantcode nodig heeft.
10. Sluit de browser en heropen op `/workspace`, controleer sessiegedrag. Onderbreek de verbinding: de V5-werkruimte mag geen offlinebewerkingen simuleren; V4 toont zijn offlinewachtrij in de demo.
11. Test mobiel op 390px breed en desktop 1440px. De navigatie, dagplanning en formulieren blijven bruikbaar.
12. Test bestaande V4 `.env` met `WORKSPACE_ONLY=1`: de expliciete lokale demo-launcher moet de oude modules tóch weer zichtbaar maken. Gebruik `docker compose config` om effectieve waarden te verifiëren.

## Technische checks

```powershell
npm ci
npm test
npm run build
docker compose up -d --build
docker compose ps
docker compose logs --tail 100
```

Na geslaagde regressietest mag uitsluitend de beveiligde V5-API buiten de localhost-demo worden gebruikt. Schakel `WORKSPACE_ONLY=1`, `DEMO_ACCOUNTS=0`, `RESET_UIT=1` in en voer een formele applicatiebeveiligingstest uit vóór gebruik met echte gegevens.


## Regressietest hotfix 5.0.1 — ontbrekende `src/services.js`

De CI/local test `node --test server/runtime-image.test.js` controleert
of de shared module expliciet in de Docker runtime-stage wordt gekopieerd.
De Dockerfile valideert bovendien de echte runtime importgraph met:

```dockerfile
RUN node --disable-warning=ExperimentalWarning --input-type=module -e "await import('./server/index.js'); console.log('Runtime module imports OK')"
```

Op een machine met Docker Desktop:

```powershell
docker compose build
docker compose up -d --force-recreate --wait
docker compose ps
docker compose logs --tail 80 industrie-service
Invoke-RestMethod http://localhost:8090/api/health
```

Verwachte health-response: `ok: true` en `versie: 5.0.1`.
Controleer daarna `/workspace` en `/#/cockpit`. De twee applicatiedatabases
blijven afzonderlijk, net als in V5.0.0.
