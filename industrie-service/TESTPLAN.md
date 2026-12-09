# Clearwork 6.0 — acceptatie- en regressietestplan

## Automatisch

```bash
npm ci && npm test && npm run build
docker compose up -d --build --wait && curl http://localhost:8090/api/health   # versie 6.0.0
```

`npm test` dekt onder meer:
- zonder sessie 401 op de gedeelde data;
- seed van het klantenbestand;
- klant ziet alleen het eigen bedrijf;
- klant kan geen nummers of statussen van anderen overschrijven;
- klant beheert alleen het eigen paspoort;
- rechten van de buitendienst;
- reset zet het klantenbestand terug;
- de opdrachtdossier-workflow (LMRA, statusflow, dossiers).

## Handmatig (desktop 1440 px én mobiel 390 px)

1. `/`: het inlogscherm toont de knop *Inloggen* en de demo-accounts per tab (Medewerker/Klant). Een fout wachtwoord geeft een duidelijke melding.
2. **Management**:
   - Overzicht, Planning (tabbladen scrollen op mobiel), Werkbonnen, Compliance, Klanten, Klant & website en Directie laden allemaal.
   - Het gebruikersmenu biedt Werkruimte, Export, Demo resetten en Uitloggen.
3. **Klanten**:
   - Zoeken en filteren werken.
   - Open *Delta Coatings*, kies *Paspoort bewerken*, wijzig de loslocatie en sla op. De score en de lijst "nog aanvullen" worden bijgewerkt.
   - Voeg een nieuwe klant toe.
   - *Aanvraag namens klant* opent een voorgevulde wizard.
   - *Bekijk klantportaal* toont het portaal met een wisselaar tussen bedrijven.
4. **Klant (NoordChem)**:
   - Je komt direct in het portaal en ziet alleen de eigen werkbonnen en aanvragen.
   - Kies *Nieuwe aanvraag* → *Ja, wij hebben een fabriekspaspoort*: de velden zijn voorgevuld.
   - Na indienen staat de aanvraag onder *Aanvragen* met de status *Ontvangen* en verschijnt ze live bij Planning.
   - `/#/planning` blijft het portaal tonen.
5. **Klant (Delta Coatings)**: ziet geen NoordChem-gegevens. In de browserconsole bevat `fetch('/api/state')` geen medewerkers of andere klanten.
6. **Buitendienst**:
   - Je komt direct in de werkbon-app. Rond een werkbon af met foto's en handtekening.
   - Tijdens het werk ziet planning de status live veranderen.
7. Stop de server tijdens het bewerken: er verschijnt een foutbalk ("niet opgeslagen" of "verbinding herstellen"), maar geen offline-modus. Na een herstart wordt de serverstand geladen.
8. `/workspace` werkt met dezelfde sessie. *Terug naar de app* gaat naar de hoofdapp. Uitloggen in de ene opent het inlogscherm in de andere.
