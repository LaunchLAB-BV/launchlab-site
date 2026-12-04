# Industrie Service 2.0

Van aanvraag tot factuur in één keten: **klant** (website, intake, portaal), **planning** (planbord, capaciteit, facturatie), **ploeg** (werkbon-app) en **directie** (rendement). Alle rollen werken op dezelfde, opgeslagen data, en wijzigingen verschijnen direct op elk ander scherm.

## Snel starten met Docker

```bash
cp .env.example .env          # optioneel: ANTHROPIC_API_KEY invullen voor Claude-AI
docker compose up -d --build
```

Open daarna <http://localhost:8080>. De data staat in het Docker-volume `industrie-data` en blijft bewaard bij een herstart of update.

Rechtstreeks openen per rol (ook op een tweede scherm of telefoon):

| Rol | URL |
|---|---|
| Klant | `http://<host>:8080/#/klant` |
| Planning | `http://<host>:8080/#/planning` |
| Ploeg (werkbon-app, te installeren als app) | `http://<host>:8080/#/ploeg` |
| Directie | `http://<host>:8080/#/directie` |

## Wat is er nieuw ten opzichte van de demo

- **Echte opslag.** Een SQLite-database in `/data` vervangt de React-state, die bij elke refresh leeg was.
- **Live synchronisatie.** Wat de klant indient staat meteen op het planbord. Tekent de ploeg een bon, dan ziet de directie dat direct. Linksboven staat de status (`Live · 3 online`).
- **AI-intake (Claude).** Plak een mail, telefoonnotitie of specificatie:
  - in het klantformulier: AI vult de vier stappen in, en de klant controleert alleen;
  - op het planbord (*Mail of telefoonnotitie → aanvraag*): de aanvraag wordt meteen klaargezet, met wat nog nagevraagd moet worden en de originele tekst.
- **AI-analyse voor de directie.** Na *Analyseer actuele cijfers* krijg je een samenvatting en de acties met de meeste impact op marge en cashflow.
- **Echte foto's in de werkbon.** De camera van de telefoon wordt gebruikt. Foto's worden op het toestel verkleind, op de server opgeslagen en staan in het **PDF-opleverrapport** en in het klantportaal.
- **Echte offline-modus.** Zonder bereik werkt de werkbon-app door. Wijzigingen staan in een wachtrij op het toestel en gaan automatisch naar de server zodra er weer verbinding is. Met de knop *Online/Offline* simuleer je dit.
- **PWA.** De werkbon-app is te installeren op het startscherm en opent ook zonder verbinding.
- **Live activiteitenlog** voor alle rollen, **JSON-export** en **demo-reset** (menu `⋯`).

Zonder API-sleutel blijft alles werken: de intake en de analyse vallen terug op regelherkenning, en de app laat zien welke bron gebruikt is.

## Configuratie (`.env`)

| Variabele | Standaard | Betekenis |
|---|---|---|
| `POORT` | `8080` | Poort op de host |
| `ANTHROPIC_API_KEY` | leeg | Zet Claude-AI aan voor intake en analyse |
| `AI_MODEL` | `claude-opus-5-5` | Claude-model |
| `APP_USER` / `APP_PASSWORD` | leeg | Basic-auth op de hele app; gebruik dit als hij publiek bereikbaar is |
| `RESET_UIT` | `0` | Zet op `1` in productie om *Demo resetten* uit te schakelen |

Bouwen achter een bedrijfsproxy met een eigen CA-certificaat:

```bash
docker build --secret id=extra_ca,src=/pad/naar/ca.crt -t industrie-service .
```

## Ontwikkelen

```bash
npm install
npm run dev      # API op :8080 + Vite op :5173 (met proxy naar /api)
npm test         # API-tests
npm run build && npm start
```

Vereist Node 22.13 of nieuwer (dit project gebruikt de ingebouwde `node:sqlite`, dus er is geen native build nodig).

## Opbouw

```
server/index.js   Express: REST-API, live-updates (SSE), foto's, export/reset, statische frontend
server/db.js      SQLite-opslag: collecties (JSON + versie), activiteitenlog, foto's
server/ai.js      Claude-intake en directie-analyse met structured outputs + regelgebaseerde terugval
src/App.jsx       De applicatie (alle rollen)
src/sync.js       Gedeelde state: server-sync, SSE, offline-wachtrij, foto-upload
public/           PWA-manifest, service worker, icoon
```

API in het kort: `GET /api/state`, `PUT /api/state/:collectie`, `GET /api/events` (SSE), `POST /api/meld`, `POST /api/fotos`, `GET /api/fotos/:id`, `POST /api/ai/intake`, `POST /api/ai/rapport`, `GET /api/export`, `POST /api/reset`, `GET /api/health`.

> Synchronisatie gebeurt per collectie: wie het laatst opslaat, wint. Dat is ruim voldoende voor een team dat samenwerkt, maar is geen volledige conflictafhandeling.
