# Clearwork Engineering 1.0

Webapp om het complete engineeringproces van industriële machines en installaties te managen en uit te voeren: van opdracht en eisen via risicobeoordeling en functionele veiligheid tot technisch dossier, conformiteitsverklaring en wijzigingsbeheer. Gebouwd op wet- en regelgeving en normen, met maximale AI- en workflowondersteuning voor de engineer.

Zelfde stack en deploywijze als Industrie Service: Node 22 + Express 5 + SQLite (`node:sqlite`), React 19 + Vite, één Docker-container, installatiescript voor de OVH-VPS.

## Wat zit erin

**Gated engineeringproces (9 fasen)**, elk met automatische criteria uit de projectdata, een handmatige checklist en een formele gate:

1. Opdracht en scope (EN ISO 12100 §5.3)
2. Eisen en regelgeving
3. Concept en ontwerp
4. Risicobeoordeling (EN ISO 12100 §5-6)
5. Functionele veiligheid (EN ISO 13849-1)
6. Detailengineering en berekeningen
7. Verificatie en validatie (EN ISO 13849-2, EN IEC 60204-1 §18)
8. Technisch dossier (MVO bijlage IV / MRL bijlage VII)
9. Vrijgave en CE-markering

Workflowregels die de server afdwingt:

- **Vier-ogenprincipe:** een gate, berekening, document of wijzigingsverzoek wordt nooit goedgekeurd door wie het heeft ingediend.
- **Baselines en bevriezing:** bij goedkeuring van een gate wordt een snapshot vastgelegd en liggen de bijbehorende gegevens vast. Wijzigen kan dan alleen via een wijzigingsverzoek.
- **Wijzigingsbeheer:** wijzigingsverzoek → impactanalyse (AI of regels) → besluit door reviewer → geraakte fasen heropend + acties aangemaakt.
- **Revisiegeschiedenis** per item, **audittrail** per project, **optimistische vergrendeling** tegen gelijktijdig overschrijven.
- **Rollen:** beheerder, engineer, reviewer/goedkeurder, alleen lezen.

**Normenkader** (`server/kennis.js`, peildatum december 2026):

- Machineverordening (EU) 2023/1230 (vanaf 20-01-2027) en Machinerichtlijn 2006/42/EG; het regime volgt automatisch uit de datum van in de handel brengen.
- LVD, EMC, PED, ATEX (product en werkplek), RED, CRA, AI-verordening, CPR (EN 1090), RoHS, Arbobesluit.
- 39 normen (A/B/C) met clausuleverwijzingen in eigen woorden, zonder normtekst.
- Toepasselijkheidswizard: 17 kenmerken bepalen wetgeving, normen en aandachtspunten (hoog-risicomachine, niet voltooide machine, ingrijpende wijziging, cyber).

**Modules per project:** scope en regelgeving, eisen met verificatie en bewijs, risicobeoordeling (gevarengroepen EN ISO 12100 bijlage B, levensfasen, hybride schatting Se × (Fr+Pr+Av), drie-stappenmethode, restrisico), veiligheidsfuncties (PLr via risicograaf, behaald PL via vereenvoudigde methode, validatie), berekeningen, technisch dossier, wijzigingen, copilot, historie.

**Rekenmodules** (deterministisch, met stappen en normverwijzing): PLr, behaald PL, MTTFd uit B10D, veiligheidsafstand lichtscherm (EN ISO 13855), spanningsval (EN IEC 60204-1), ligger op buiging en doorbuiging (EN 1993-1-1), PED-categorie (indicatief).

**AI-ondersteuning** (Claude, standaard `claude-opus-5-5`, met server-side fallback bij weigeringen):

- Copilot per project die het volledige project kent (gestreamd), met snelle vragen.
- Gevarenidentificatie met risicoschatting en maatregelen, eisen opstellen, ontbrekende C-normen, inhoudelijke gate-review, impactanalyse van wijzigingen, documentconcepten (beschrijving, handleiding met restrisico's, cyber, enz.).
- Alles zijn voorstellen: de engineer selecteert wat wordt overgenomen; overgenomen items krijgen een AI-label.
- Zonder API-sleutel valt elke functie terug op regelgebaseerde voorstellen. De conformiteitsverklaring komt altijd uit een vast sjabloon, nooit van AI.

**Export:** volledig technisch dossier als afdrukbare HTML (opslaan als PDF via de browser) en volledige JSON-export inclusief audittrail.

## Lokaal draaien

```bash
cd engineering
npm install
npm run build
DEMO_DATA=1 npm start            # http://localhost:8080
# of tijdens ontwikkeling: DEMO_DATA=1 npm run dev  (frontend op :5174)
npm test
```

Demo-accounts (alleen met `DEMO_DATA=1`): `engineer@demo.local`, `reviewer@demo.local`, `beheer@demo.local`, wachtwoord `ClearworkDemo2026!` (of `DEMO_PASSWORD`). Er wordt een voorbeeldproject (palletiseercel) aangemaakt.

## Op de VPS

Zie [deploy/INSTALLEREN-VPS.md](deploy/INSTALLEREN-VPS.md): `sudo DOMEIN=engineering.launchlab-bv.nl bash deploy/install.sh`.

## Opbouw

```
server/
  index.js      API, sessies, rollen, gates, wijzigingsbeheer, export
  db.js         SQLite: projecten, items + revisies, baselines, audit, chats
  kennis.js     wetgeving, normen, kenmerken, gevaren, fasen, dossierstructuur
  workflow.js   automatische gate-criteria, analyse, heropenen
  calc.js       rekenmodules en risicoschatting
  ai.js         Claude-functies met regelgebaseerde terugval
  dossier.js    afdrukbaar technisch dossier en verklaringssjabloon
  demo.js       demo-accounts en voorbeeldproject
src/            React-frontend
deploy/         install.sh, Caddy- en nginx-config, handleiding
```

## Verantwoording

De app ondersteunt; de engineer en de fabrikant blijven verantwoordelijk. Normverwijzingen zijn samenvattingen: raadpleeg de officiële uitgave (NEN) en de lijst geharmoniseerde normen in het Publicatieblad van de EU. De vereenvoudigde PL-methode en de PED-indicatie vervangen geen volledige analyse (SISTEMA, bijlage II PED).

## Volgende stappen (roadmap)

- Bijlagen (tekeningen, testrapporten, SISTEMA-bestanden) uploaden bij items.
- FAT/SAT-testprotocollen genereren en digitaal aftekenen.
- Projectsjablonen per machinetype en bibliotheek met herbruikbare gevaren/maatregelen.
- Koppeling met PDM/ERP en e-mailnotificaties bij gate- en reviewverzoeken.
- Multi-tenant (meerdere klanten) en SSO.
