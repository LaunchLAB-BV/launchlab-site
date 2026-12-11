# Frendie starten met Docker

Deze versie bevat de volledige app, PostgreSQL, automatische database-initialisatie, migraties en een achtergrondwerker. Node.js en PostgreSQL hoeven niet op je computer geïnstalleerd te zijn. Voor lokaal gebruik is Docker Desktop met **Linux-containers** of Docker Engine met **Compose v2.24 of nieuwer** voldoende.

De app blijft een MVP voor een pilot. Lokale registratie, plannen en chat gebruiken de echte database. Het lokale postvak verstuurt geen e-mail. Externe SMTP, push, AI en publieke HTTPS vragen een eigen acceptatiecontrole op de gekozen server.

## 1. Snel starten op Windows

Pak het ZIP-bestand uit. Open PowerShell in de map `frendie` waarin `docker-compose.yml` staat. Start Docker Desktop en voer uit:

```powershell
powershell -ExecutionPolicy Bypass -File scripts/docker-start.ps1 -Demo
```

Open daarna <http://localhost:3000>. De eerste start bouwt de images en kan enkele minuten duren.

**Demo-inlog:** `chantal@demo.frendie.eu`  
**Wachtwoord:** `frendie-demo-2026`

Het script maakt een privéconfiguratie `.env` met drie verschillende willekeurige databasewachtwoorden, start de volledige stack, wacht op de healthchecks en vult de fictieve voorbeeldgegevens. Een bestaande `.env` blijft behouden.

Wil je zonder voorbeeldgegevens beginnen, laat `-Demo` weg:

```powershell
powershell -ExecutionPolicy Bypass -File scripts/docker-start.ps1
```

Maak vervolgens zelf een account aan. De verificatielink vind je in het **lokale ontwikkelpostvak** op <http://localhost:3000/dev/postvak>. Dit postvak toont lokaal alle ontwikkelmails, waaronder herstel- en verificatielinks, en is uitsluitend voor de eigen testcomputer bedoeld.

## 2. Snel starten op Linux of macOS

Open een terminal in de uitgepakte map `frendie`:

```bash
bash scripts/docker-start.sh --demo
```

Open <http://localhost:3000> en gebruik dezelfde demo-inlog. Zonder voorbeelden:

```bash
bash scripts/docker-start.sh
```

De scripts gebruiken een tijdelijke officiële Node-container om wachtwoorden te genereren. De geheimen worden rechtstreeks naar `.env` geschreven en niet in de terminal getoond. Op Linux/macOS krijgt dat bestand modus `0600`. Bewaar het bestand op Windows in een map die alleen voor de bedoelde beheerders toegankelijk is.

**Een volgende normale start:** `docker compose up -d --wait`. Gebruik `--demo` of `-Demo` alleen als je de demo opnieuw wilt vullen: seeden vervangt bestaande voorbeeldaccounts, voorbeeldplannen en de interacties die daarbij horen. Gewone starts wissen geen gegevens.

### Configuratie en start afzonderlijk uitvoeren

Dit is handig als je vóór de start een andere poort wilt instellen.

```bash
bash scripts/docker-setup.sh
```

Windows-equivalent:

```powershell
powershell -ExecutionPolicy Bypass -File scripts/docker-setup.ps1
```

Pas bijvoorbeeld **beide** regels in `.env` aan:

```dotenv
APP_URL=http://localhost:3100
WEB_PORT=3100
```

Start daarna:

```bash
docker compose config --quiet
docker compose up -d --build --wait --wait-timeout 180
```

Gebruik dezelfde hostnaam als in `APP_URL`. Wissel bijvoorbeeld niet tussen `localhost` en `127.0.0.1`: herkomstcontroles gebruiken de exacte oorsprong, inclusief poort. De lokale HTTP-configuratie is niet bedoeld voor een LAN-adres of openbaar domein.

## 3. Wat Docker start

| Service | Functie | Opstartvoorwaarde |
| --- | --- | --- |
| `db` | PostgreSQL 16 met blijvend datavolume. | PostgreSQL accepteert TCP-verbindingen. |
| `bootstrap` | Maakt de database en afzonderlijke loginrollen. Bestaande gegevens blijven staan. | Gezonde database. |
| `migrate` | Past uitsluitend nog niet uitgevoerde schemamigraties toe. | Bootstrap geslaagd. |
| `web` | Gebouwde Next.js-app op poort 3000 in de container. | Migraties geslaagd. |
| `jobs` | Wachtlijsten, herinneringen, bezorging en opruiming. | Migraties geslaagd. |
| `seed` | Optionele fictieve demo-inhoud; alleen lokaal beschikbaar. | Expliciet aangeroepen. |
| `admin`, `backup`, `restore-check` | Beheercommando's, geen permanent draaiende services. | Expliciet aangeroepen. |
| `proxy` | Optionele Caddy HTTPS-proxy; alleen productieprofiel `https`. | Gezonde webapp. |

`bootstrap` en `migrate` eindigen bij succes met exitcode 0. De status **Exited (0)** is voor deze twee services normaal.

De webcontainer gebruikt alleen de beperkte rol `frendie_app`. Hij ontvangt geen beheerwachtwoord of eigenaarsverbinding. Alleen beheerprocessen en de achtergrondwerker gebruiken `frendie_owner`. Docker publiceert geen PostgreSQL-poort en bindt de lokale webpoort uitsluitend aan `127.0.0.1`.

De webimage bevat de Next.js standalone-uitvoer, publieke bestanden en statische assets. De volledige ontwikkeldependencies zitten alleen in de build/operations image. Web en operations draaien als gebruiker `node`, met een alleen-lezen rootbestandssysteem en afzonderlijke tijdelijke schrijfgebieden. Containerlogs roteren automatisch: drie bestanden van maximaal 10 MB per service.

De standaard lokale projectnaam is `frendie-local`; productie gebruikt `frendie`. Daardoor krijgen beide op dezelfde Docker-host afzonderlijke volumes en netwerken. `COMPOSE_PROJECT_NAME` kan dit overschrijven. Verander deze naam na ingebruikname alleen bewust: je krijgt anders een ander datavolume.

## 4. Dagelijks gebruik

```bash
docker compose ps -a
docker compose logs --tail=80 web jobs
docker compose logs --tail=80 bootstrap migrate
docker compose stop
docker compose up -d --wait
docker compose down
```

`stop` stopt containers. `down` verwijdert containers en het projectnetwerk, maar bewaart het PostgreSQL-volume. **Voeg geen `-v` toe als je de gegevens wilt bewaren.**

Controleer de app op <http://localhost:3000/api/health>. Een geslaagde readinesscheck geeft HTTP 200. Een 503 betekent dat configuratie, migraties, databaseverbinding of databaserol nog niet gereed is. De publieke response bevat geen wachtwoorden of interne databasefouten. De jobs-healthcheck verlangt een recente geslaagde dispatcherronde.

### Later demo-inhoud inschakelen

Zet `DEMO_MODE=true` in de bestaande lokale `.env`:

```bash
docker compose up -d --wait
docker compose run --rm --no-deps seed
```

Het seedcommando weigert te werken wanneer `DEMO_MODE` niet aan staat. De productieconfiguratie bevat geen seedservice en forceert demomodus uit.

### Een beheerder aanmaken

Registreer eerst zelf een account en verifieer het e-mailadres. Geef daarna dat bestaande account beheerdersrechten:

```bash
docker compose run --rm --no-deps admin jouw@email.nl admin
```

Gebruik `moderator` voor beperktere moderatierechten of `--revoke` om de beheerrol in te trekken. Het script maakt geen wachtwoord of account aan.

## 5. Productie op een VPS met een eigen domein

`compose.production.yml` is een **zelfstandig Compose-bestand**. Combineer het niet met `docker-compose.yml`: de productievariant forceert SMTP, schakelt demo/postvak uit en heeft geen seedservice.

### 5.1 Configuratie aanmaken

Op de VPS, in de projectmap:

```bash
bash scripts/docker-setup.sh --production
```

Op Windows kan hetzelfde met `docker-setup.ps1 -Production`. Dit maakt alleen `.env.production`; er wordt nog niets gepubliceerd.

Vul in dat bestand minimaal in:

```dotenv
APP_URL=https://jouw-domein.nl
DOMAIN=jouw-domein.nl
ACME_EMAIL=beheer@jouw-domein.nl
MAIL_FROM="Frendie <noreply@jouw-domein.nl>"
SMTP_HOST=smtp.jouw-provider.nl
SMTP_PORT=587
SMTP_SECURE=false
SMTP_USER=je-smtp-gebruiker
SMTP_PASS=je-smtp-wachtwoord
```

Dit zijn invulvoorbeelden, geen werkende providergegevens. Gebruik de poort/TLS-instellingen van je eigen mailprovider. Bij een mailserver zonder authenticatie mogen `SMTP_USER` en `SMTP_PASS` beide leeg zijn; vul anders beide in. Met SMTP-poort 465 hoort `SMTP_SECURE=true`.

Bevat een providerwachtwoord een `$`, zet de volledige waarde tussen enkele aanhalingstekens in het dotenv-bestand, bijvoorbeeld `SMTP_PASS='een-waarde-met-$-teken'`. Zo behandelt Compose het dollarteken letterlijk. Deel je ingevulde configuratie niet in logs of screenshots.

De wachtwoordgenerator maakt drie 64-tekens hexadecimale wachtwoorden. Compose bouwt daar de interne DSN's uit. Voor handmatig gekozen owner-/app-wachtwoorden zijn 32–128 tekens uit `A-Z a-z 0-9 _ -` vereist; het adminwachtwoord mag 16–256 tekens inclusief leestekens bevatten. Gebruik een verschillend wachtwoord per rol. Gebruik deze Docker-variabelen niet als publieke appinstellingen.

### 5.2 Kies je HTTPS-route

**Meegeleverde Caddy-proxy:** laat de DNS A/AAAA-records van het domein naar de VPS wijzen. Zorg dat poort 80 en 443 bereikbaar zijn en niet door een andere webserver gebruikt worden.

```bash
docker compose --env-file .env.production -f compose.production.yml config --quiet
docker compose --env-file .env.production -f compose.production.yml --profile https up -d --build --wait --wait-timeout 180
```

Caddy vraagt certificaten aan en bewaart ze in zijn eigen volume. De DNS- en poortvoorwaarden moeten werkelijk kloppen voordat HTTPS kan werken. Controleer daarna in de browser je publieke `APP_URL` en de registratie-/verificatiestroom.

**Bestaande reverse proxy:** start zonder `--profile https`:

```bash
docker compose --env-file .env.production -f compose.production.yml up -d --build --wait --wait-timeout 180
```

Laat je bestaande HTTPS-proxy op dezelfde host doorsturen naar `127.0.0.1:3000` (of `WEB_PORT`). Behoud de oorspronkelijke `Host`, stuur `X-Forwarded-Proto: https` en schakel buffering voor streaming/SSE uit. Een proxy in een andere container heeft een bewust gedeeld netwerk nodig; `127.0.0.1` in die proxycontainer verwijst naar de proxy zelf.

Voor Nginx op dezelfde host zijn binnen de betreffende `location /` onder andere nodig:

```nginx
proxy_pass http://127.0.0.1:3000;
proxy_http_version 1.1;
proxy_set_header Host $http_host;
proxy_set_header X-Forwarded-Proto $scheme;
proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
proxy_buffering off;
proxy_cache off;
proxy_read_timeout 3600s;
client_max_body_size 2m;
```

De meegeleverde Caddyconfiguratie gebruikt direct doorspoelen voor Next.js-rendering en chatstreams. Er staat geen toegangslog aan, zodat verificatie- en hersteltokens in URL's niet onbedoeld in een accesslog komen.

### 5.3 Controleer vóór je deelnemers uitnodigt

Registreer een nieuw testaccount via het echte domein; open de ontvangen verificatiemail. Test daarna inloggen, uitloggen, wachtwoordherstel, een plan maken/deelnemen en chat met een tweede account. Controleer dat de exacte ontmoetingsplek alleen zichtbaar wordt voor bevoegde deelnemers. Test een back-up en herstelcontrole op deze installatie.

Push en AI zijn optioneel. Laat hun variabelen leeg wanneer je ze niet aansluit. Voor push moeten `VAPID_SUBJECT`, `VAPID_PUBLIC_KEY` en `VAPID_PRIVATE_KEY` samen worden ingevuld; voor AI horen `OPENAI_API_KEY` en `OPENAI_MODEL` bij elkaar. De bijgeleverde software vormt geen bewijs dat een externe provider berichten daadwerkelijk heeft afgeleverd.

## 6. Back-up en herstelcontrole

Accounts, profielfoto's, plannen, chat en meldingen staan in PostgreSQL. Het volume is blijvende opslag, maar geen back-up.

Maak op Linux een aparte map die voor de operations-gebruiker schrijfbaar is:

```bash
sudo install -d -m 0700 -o 1000 -g 1000 /srv/frendie-backups
```

Zet `BACKUP_PATH=/srv/frendie-backups` in `.env.production` en maak een back-up:

```bash
docker compose --env-file .env.production -f compose.production.yml run --rm --no-deps backup
```

Het script maakt een nieuw `.dump`-bestand en bijbehorende `.meta.json` met SHA-256. Bestaande bestanden worden niet overschreven. Bewaar beide samen, met een kopie buiten deze VPS. De handleiding [OPERATIE.md](OPERATIE.md) beschrijft bewaarbeleid en de bestaande herstelcontrole nader.

Voor lokaal gebruik maak je een map `backups` in het project en zorg je dat containergebruiker UID 1000 daar kan schrijven. Daarna kan `docker compose run --rm --no-deps backup`.

Voor een hersteltest maak je als beheerder een **nieuwe lege database met een andere naam**. Dat kan binnen de databasecontainer:

```bash
docker compose --env-file .env.production -f compose.production.yml exec db psql -U postgres -d postgres -v ON_ERROR_STOP=1 -c "CREATE DATABASE frendie_restore_check OWNER frendie_owner"
```

Vul `RESTORE_DATABASE_URL` met de eigenaarsverbinding naar die afzonderlijke database en `RESTORE_BACKUP_FILE=/backups/<jouw-bestand>.dump` in. Het wachtwoord is hetzelfde `POSTGRES_OWNER_PASSWORD` uit je configuratie.

```bash
docker compose --env-file .env.production -f compose.production.yml run --rm --no-deps restore-check
```

De herstelcontrole weigert de oorspronkelijke databasenaam, een niet-lege doelomgeving of een beschadigde checksum. Ze maakt de doelomgeving niet leeg. De testdatabase blijft staan om na te kijken. Dit is een hersteltest, geen automatische productierollback. Rolwachtwoorden en configuratie zitten niet in `pg_dump`; bewaar die afzonderlijk.

## 7. Bijwerken met behoud van gegevens

Bewaar je bestaande `.env`/`.env.production` en het datavolume. Maak eerst een back-up. Pak de nieuwe broncode in dezelfde projectmap uit zonder die configuratie te overschrijven.

Voor een korte, beheerste productie-update:

```bash
docker compose --env-file .env.production -f compose.production.yml build
docker compose --env-file .env.production -f compose.production.yml stop web jobs
docker compose --env-file .env.production -f compose.production.yml up -d --wait --wait-timeout 180
```

Wanneer je Caddy gebruikt, voeg bij het laatste commando opnieuw `--profile https` vóór `up` toe. Bouw vóór het stoppen; zo blijft de onderbreking beperkt tot de echte update. Als een migratie faalt, stoppen de afhankelijke services met opstarten. Controleer dan de migratielog en behoud de back-up; wis het datavolume niet.

De bootstrap draait herhaalbaar, maakt ontbrekende rollen/database aan en behoudt bestaande inhoud. Migraties worden geregistreerd en opnieuw gecontroleerd. De nieuwe runner bewaakt al bekende migratiebestanden met checksums; een gewijzigd bestand wordt niet ongemerkt opnieuw toegepast.

### Als je de eerdere Dockerconfiguratie al gebruikte

De oude lokale Compose-file startte alleen PostgreSQL op hostpoort 5432. De nieuwe lokale stack krijgt de aparte projectnaam `frendie-local`, begint daardoor met een nieuw volume en maakt de database zelf aan. Oude gegevens worden niet automatisch overgezet. Maak een gecontroleerde dump/restore als je ze wilt meenemen.

Voor een bestaande productie-installatie moet het bestaande beheerderswachtwoord bij het oude datavolume blijven passen. Vul de nieuwe `POSTGRES_OWNER_PASSWORD` en `POSTGRES_APP_PASSWORD` met de bedoelde rolwachtwoorden in; wachtwoordlengte en URL-veilige tekens worden gecontroleerd. De eerdere handmatig ingevulde `DATABASE_URL` en `MIGRATION_DATABASE_URL` worden door deze Compose-versie niet gebruikt. Genereer niet zomaar nieuwe adminwachtwoorden voor een gevuld volume: PostgreSQL verandert zijn bestaande beheerderswachtwoord niet door alleen de omgevingsvariabele aan te passen.

## 8. Problemen oplossen

| Melding of gedrag | Wat controleren |
| --- | --- |
| Docker is niet bereikbaar | Start Docker Desktop; gebruik Linux-containers. Op Linux moet je account Docker mogen gebruiken. |
| `POSTGRES_* is required` of ontbrekende variabele | Draai de setup; een bestaande oude `.env` wordt bewust niet overschreven. |
| `bootstrap Exited (1)` | Controleer wachtwoordlengte/tekens, unieke waarden en de bestaande admincredentials van het volume. |
| `migrate Exited (1)` | Bekijk `docker compose logs migrate`. Start de webapp pas na een geslaagde migratie. |
| `web unhealthy` of HTTP 503 | Controleer `APP_URL`, mailconfiguratie, afgeronde migraties en de app-databaserol. |
| Inloggen springt terug of aanvraag geweigerd | Open exact `APP_URL`, inclusief poort. Productie vereist HTTPS; de proxy moet de oorspronkelijke host bewaren. |
| Poort 3000 bezet | Verander `WEB_PORT` en de poort in `APP_URL` samen en voer `up -d` opnieuw uit. |
| Geen activiteiten zichtbaar | Normaal zonder seed. Voor de demo: `DEMO_MODE=true`, web opnieuw aanmaken en expliciet seed draaien. |
| Verificatiemail ontbreekt lokaal | Open `/dev/postvak`; lokaal wordt geen echte e-mail verstuurd. |
| Back-up krijgt `permission denied` | De hostmap moet vooraf bestaan en voor UID/GID 1000 schrijfbaar zijn. |
| Caddy krijgt geen certificaat | Controleer domein, A/AAAA, poorten 80/443 en `docker compose ... logs proxy`. |
| Wachtwoorden gewijzigd maar PostgreSQL weigert toegang | Het bestaande datavolume gebruikt de eerder ingestelde credentials. Herstel de juiste configuratie of voer een bewuste databasewachtwoordrotatie uit. |
| Build haalt packages niet op | De Docker-host heeft uitgaand netwerk nodig naar npm en de containerregistry. Controleer bedrijfsproxy/firewall en beschikbare schijfruimte. |

De gecontroleerde teststatus staat in [FUNCTIONELE-CONTROLE.md](../FUNCTIONELE-CONTROLE.md). Een syntaxcontrole of lokale Node/PostgreSQL-test is niet hetzelfde als een uitgevoerde Docker-start op jouw Windows-pc of VPS. Neem het daar beschreven onderscheid over bij beoordeling van deze release.

## Bronnen

- [Docker Compose: opstartvolgorde en voltooiingsvoorwaarden](https://docs.docker.com/compose/how-tos/startup-order/).
- [Docker Compose: expliciete containeromgevingen](https://docs.docker.com/compose/how-tos/environment-variables/set-environment-variables/).
- [Next.js: standalone output](https://nextjs.org/docs/app/api-reference/config/next-config-js/output).
- [Next.js: self-hosting en streaming](https://nextjs.org/docs/app/guides/self-hosting).
- [Caddy: automatische HTTPS](https://caddyserver.com/docs/automatic-https).
- [Caddy: reverse proxy en doorspoelen](https://caddyserver.com/docs/caddyfile/directives/reverse_proxy).
