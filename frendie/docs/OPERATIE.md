# Frendie beheren en uitrollen · v0.3.0

Deze handleiding beschrijft rechten, beheer en native hosting van de volledige Next.js/PostgreSQL-app. Voor de installatie met Docker is **[DOCKER.md](DOCKER.md)** de leidende handleiding. De afzonderlijke statische design-demo gebruikt deze infrastructuur niet.

## Proces- en rechtenscheiding

| Proces | Databaseverbinding | Wat het doet |
| --- | --- | --- |
| Bootstrap | Afzonderlijke administratorverbinding | Rollen en database herhaalbaar inrichten, zonder bestaande inhoud te wissen. |
| Web | `DATABASE_URL` met `frendie_app` | HTTP, sessies, services, RLS-context per transactie, SSE en beperkte SQL-functies. |
| Migratie | `MIGRATION_DATABASE_URL` met `frendie_owner` | Genummerde SQL-bestanden toepassen en migratiehistorie/checksums controleren. |
| Dispatcher | `DATABASE_URL` en `MIGRATION_DATABASE_URL` met `frendie_owner` | Wachtlijstaanbiedingen, herinneringen, bezorging, opruiming en jobregistratie. |
| Back-up | Expliciete `BACKUP_DATABASE_URL` met beheerrechten | Een complete database exporteren zonder de beperkingen van de app-rol. |
| Herstelcontrole | Expliciete `RESTORE_DATABASE_URL` naar een andere lege database | Een archief herstellen en Frendie-schema, data en RLS-eigenschappen controleren. |

**De webcontainer ontvangt geen `MIGRATION_DATABASE_URL`, eigenaars- of administratorwachtwoord.** Beide Compose-bestanden geven per service uitsluitend benoemde variabelen door. Het Compose-configuratiebestand is alleen invoer voor die selectie; geef het nooit als algemeen `env_file` aan web. Geef ook buiten Docker nooit een compleet beheerbestand aan het webproces.

`frendie_app` is geen database- of tabeleigenaar, superuser of `BYPASSRLS`-rol en is geen lid van `frendie_owner`. De app gebruikt `src/server/db.ts` om per transactie `app.user_id` in te stellen. RLS beschermt onder meer chat, ontmoetingsdetails, privéplannen, kringen, beschikbaarheid en meldingsvoorkeuren; de services bevatten aanvullende autorisatie. Eigenaarsrechten horen alleen bij de afzonderlijke beheertaken.

## Docker installeren en bijwerken

Gebruik [DOCKER.md](DOCKER.md) voor de complete stappen:

1. Lokale setup/start op Windows, Linux of macOS, met optionele demodata.
2. Productieconfiguratie genereren en SMTP/domein invullen.
3. HTTPS via de meegeleverde Caddy-proxy of een bestaande reverse proxy.
4. Back-ups, gecontroleerde updates en de overgang vanaf de eerdere Dockerconfiguratie.

De nieuwe startvolgorde is `db` → `bootstrap` → `migrate` → `web`/`jobs`. Rollen en database hoeven bij een nieuwe Compose-installatie niet meer handmatig in een psql-sessie te worden gemaakt. `bootstrap` en `migrate` zijn eenmalige processen; **Exited (0)** is hun normale succesvolle eindstatus. Web en jobs starten pas na een geslaagde migratie.

De `Dockerfile` heeft afzonderlijke doelen `web` en `operations`. Web bevat de standalone-uitvoer, publieke bestanden en statische assets. Operations bevat de scripts, TypeScript-runner en PostgreSQL 16-clientprogramma’s. Beide draaien zonder rootrechten. De lokale database wordt niet op een hostpoort gepubliceerd; de webpoort luistert standaard alleen op `127.0.0.1:3000`.

### Configuratieverschil met de vorige release

Compose gebruikt `POSTGRES_ADMIN_PASSWORD`, `POSTGRES_OWNER_PASSWORD` en `POSTGRES_APP_PASSWORD` om de interne databaseverbindingen samen te stellen. Oude handmatig ingevulde `DATABASE_URL` en `MIGRATION_DATABASE_URL` in `.env.production` worden door de huidige Compose-configuratie niet gelezen. Native installaties gebruiken deze URI-variabelen wel.

De setup-scripts genereren unieke wachtwoorden en overschrijven geen bestaande configuratie. De lokale projectnaam is `frendie-local`; productie gebruikt `frendie`. Een andere projectnaam betekent een ander standaardvolume. Bij een bestaand datavolume moet het administratorwachtwoord blijven overeenkomen met de werkelijke PostgreSQL-instelling; een nieuwe omgevingswaarde verandert het bestaande databasewachtwoord niet vanzelf. Volg voor bestaande gegevens de overgangsinstructies in de Dockerhandleiding.

`compose.production.yml` is zelfstandig: combineer het niet met `docker-compose.yml`. Productie forceert SMTP, schakelt het ontwikkelpostvak en demomodus uit en bevat geen seedservice. `BACKUP_DATABASE_URL` kan expliciet een andere bevoegde bron aangeven; leeg gebruikt Compose de intern samengestelde ownerverbinding. `RESTORE_DATABASE_URL` blijft altijd een expliciete verbinding naar de afzonderlijke lege hersteltestdatabase.

### Eerste beheerder

Maak en verifieer eerst een normaal account. Geef het op een draaiende productie-installatie via de afzonderlijke beheerservice rechten:

```bash
docker compose --env-file .env.production -f compose.production.yml run --rm --no-deps admin beheerder@voorbeeld.nl moderator
```

Gebruik `admin` in plaats van `moderator` wanneer die rol nodig is; `--revoke` trekt de beheerrol in. De CLI maakt geen account of wachtwoord aan. Een normaal profielveld verleent geen beheerrechten.

### Gecontroleerde reikwijdte

De officiële Compose CLI v5.8.1 heeft lokale/productieconfiguraties inclusief profielen succesvol geparseerd. Native bootstrap en migraties zijn met PostgreSQL 16.16 uitgevoerd en herhaald zonder bestaande testgegevens te verliezen. **De Dockerimages zijn in de bouwomgeving niet gebouwd of gestart:** daar was geen Dockerdaemon. De precieze releasecontroles, waaronder de actuele browserdekking, staan in [FUNCTIONELE-CONTROLE.md](../FUNCTIONELE-CONTROLE.md).

## Migraties en veilig herstellen van een mislukte start

Deze release bevat migraties tot en met **`005_operational_safety.sql`**. Migratie 005 geeft de webrol alleen leesrechten op de migratiehistorie en ontneemt het recht om objecten in schema `public` aan te maken.

De migratierunner controleert dat `frendie_owner` de database-eigenaar is, zonder superuser- of `BYPASSRLS`-rechten. Een advisory lock serialiseert de historiecontrole en alle migraties tussen gelijktijdige runners. Elk nieuw bestand wordt in zijn eigen transactie toegepast; bij een SQL-fout wordt die migratie teruggedraaid. De app wordt pas gestart wanneer de runner succesvol eindigt.

`schema_migrations` bevat de bestandsnaam, toepassingsdatum en SHA-256-checksum. Regeleinden worden genormaliseerd, zodat alleen een Windows/Linux-checkoutverschil geen conflict veroorzaakt. Een gewijzigde bekende migratie of een ontbrekend eerder toegepast bestand stopt de start. Voeg wijzigingen toe als een nieuw genummerd migratiebestand; pas historische bestanden niet aan om een fout te omzeilen.

Oudere releases registreerden alleen namen. Bij de eerste upgrade krijgen die regels een checksum-baseline zonder hun SQL opnieuw uit te voeren. Die baseline verifieert niet achteraf welke bestandsinhoud vóór de upgrade is toegepast. Behoud daarom de oorspronkelijke migratiebestanden uit de vorige release.

Bij een mislukte update: lees de migratielog, herstel een fout in de nieuwe release en voer de normale start opnieuw uit. Wis het datavolume of schema niet. `--reset` werkt uitsluitend buiten `NODE_ENV=production` én bij een doelnaam die eindigt op `_test`; de gewone database `frendie` wordt altijd geweigerd. `npm test` gebruikt de afzonderlijke testconfiguratie om fixtures opnieuw op te bouwen.

## Zonder Docker

Installeer Node 22+, PostgreSQL 16 en voor back-up/herstel de bijpassende PostgreSQL 16-clientprogramma’s. Bouw met de lockfile. De bestaande `npm run db:*`- en jobcommando’s laden `.env.local` voor lokale ontwikkeling. 

Maak bij een nieuwe native installatie eerst de rollen `frendie_owner` en `frendie_app` en de database `frendie` aan. De owner is database-eigenaar zonder superuser, `BYPASSRLS`, `CREATEDB` of `CREATEROLE`; de app is een afzonderlijke loginrol zonder zulke rechten of ownerlidmaatschap. Ken alleen `CONNECT` op de database aan de app toe en trek `CREATE` op schema `public` voor `PUBLIC` in. Laat de migraties vervolgens de benodigde schema-/tabelrechten inrichten. `db/setup-local.sql` is uitsluitend voor ontwikkeling en bevat bekende lokale wachtwoorden.

Gebruik in productie native Node met een expliciet gescheiden bestand of door de procesmanager geïnjecteerde omgevingsvariabelen:

```bash
npm ci
npm run build
node --env-file=/etc/frendie/migrate.env --import tsx scripts/migrate.ts
node --env-file=/etc/frendie/web.env node_modules/next/dist/bin/next start --hostname 127.0.0.1 --port 3000
node --env-file=/etc/frendie/jobs.env --import tsx scripts/dispatch.ts --watch
```

`web.env` bevat `NODE_ENV=production`, uitsluitend de app-DSN en de benodigde app-/providerinstellingen. `migrate.env` bevat de eigenaars-DSN en `NODE_ENV=production`. `jobs.env` gebruikt de eigenaars-DSN voor beide databasevariabelen, `NODE_ENV=production` en de bezorginstellingen. Bewaar deze bestanden alleen leesbaar voor de juiste OS-gebruiker en buiten de webwerkmap. Laat daar geen `.env.local` of `.env.production` met beheercredentials achter: Next.js kan zulke bestanden automatisch inlezen. Laat de procesmanager web en dispatcher onafhankelijk bewaken en opnieuw starten.

`APP_URL` is de exacte publieke origin, zonder pad of query. In een productiebuild is HTTP alleen op loopback (`localhost`, `127.0.0.1` of `[::1]`) toegestaan; een publiek domein vereist HTTPS. De origin bepaalt ook de sessiecookie-instelling. Bewaar de oorspronkelijke host in de reverse proxy en geef het protocol correct door; de CSRF-controle vergelijkt browserverzoeken met de geconfigureerde origin. Lees voor streaming/SSE en proxyvoorbeelden de HTTPS-sectie van [DOCKER.md](DOCKER.md).

De jobrunner vereist `tsx` bij runtime. Verwijder de ontwikkelafhankelijkheden daarom niet uit een beheerinstallatie. De aparte webimage kan ze wel weglaten.

## Dispatcher en meldingen

Start één dispatcher met:

```bash
node --import tsx scripts/dispatch.ts --watch
```

De runner voert direct een ronde uit en wacht vervolgens 60 seconden vóór de volgende ronde. Een database-lock voorkomt dat twee workers tegelijkertijd een volledige ronde uitvoeren, bijvoorbeeld tijdens een herstart. Een tweede worker slaat de bezette ronde over. Elke ronde:

1. Rondt verstreken plannen af en ruimt data volgens de bewaartermijnen op.
2. Verwerkt wachtlijsten en verlopen aanbiedingen.
3. Maakt geschikte herinneringen voor de vensters rond 24 en 2 uur vóór de start.
4. Claimt en bezorgt maximaal 30 open meldingen en verwerkt mislukte pogingen.
5. Ruimt limiterdata, oude productevents en jobregistraties op.

Bij `SIGTERM` of `SIGINT` wordt een wachtende worker meteen wakker, begint hij geen volgende ronde en sluit hij zijn databaseverbindingen. Een actieve ronde krijgt gelegenheid om af te ronden; Compose geeft jobs daarvoor 90 seconden voordat een proces zo nodig geforceerd wordt beëindigd. Een verbindingsfout beëindigt de worker zodat de supervisor hem opnieuw kan starten.

De database bevat unieke deduplicatiesleutels en de bezorgclaims gebruiken `FOR UPDATE SKIP LOCKED`. Een claim die vijf minuten blijft hangen kan opnieuw worden opgepakt. Verzendfouten worden maximaal vijf keer geprobeerd met oplopende wachttijd. Dat maakt de wachtrij duurzaam, maar de externe bezorging is geen garantie van exact één e-mail of push: een provider kan een bericht al hebben geaccepteerd vlak vóór een procescrash.

De bezorger controleert vóór verzending opnieuw toestemming, leesstatus, stille uren, planmute en relevante deelname/toegang. Stille uren zijn in `Europe/Amsterdam`; gelijke begin-/eindtijd schakelt het stille venster uit. E-mailupdates, push en productanalyse staan standaard uit; herinneringen binnen de app staan standaard aan. Gelezen, ingetrokken of niet meer toegankelijke meldingen worden waar van toepassing overgeslagen. Voorbeeldplannen worden niet gebruikt voor echte planherinneringen.

`job_runs` registreert start/einde, status, tellingen en een technische foutcode. Het beheeronderdeel toont recente runs en wachtrijstatus. Het oude advies om alleen elk uur `jobs:cleanup` te draaien is vervangen door deze dispatcher: opruiming is al onderdeel van iedere ronde.

## Providers: wat nog echt moet worden getest

| Onderdeel | Configuratie | Afzonderlijke externe acceptatie |
| --- | --- | --- |
| SMTP | `MAIL_FROM`, `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, eventueel `SMTP_USER`/`SMTP_PASS` | Registratieverificatie, wachtwoordherstel en een opt-in update moeten bij een echt testadres aankomen. Controleer afzenderdomein en providerinstellingen. |
| Webpush | `VAPID_SUBJECT`, `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY` | HTTPS, toestemming, abonnement, ontvangen melding en verlopen abonnement testen in de ondersteunde browsers/toestellen. |
| AI in Planhulp | `OPENAI_API_KEY`, `OPENAI_MODEL` | Een geschikt model met Responses API en strict JSON schema testen, inclusief fout/timeout en terugval op taalregels. |

Aanwezigheid van omgevingsvariabelen betekent alleen **geconfigureerd**, niet dat de dienst bereikbaar is of een bericht is bezorgd. De beheerstatus is geen provideracceptatietest. In deze werkronde zijn geen echte SMTP-, VAPID- of OpenAI-providerverzoeken als geslaagde productie-integratie bevestigd.

OpenAI wordt alleen aangeroepen na de expliciete keuze in Planhulp. De implementatie stuurt de ingetikte vraag, de huidige Nederlandse datum en de ondersteunde plaatsen/categorieën; geen profiel, chatgeschiedenis of volledige plannenlijst. Ze vraagt `store:false`, gebruikt een timeout van twaalf seconden en valideert het resultaat server-side. Dat is geen claim over een door de organisatie afgesproken providerbewaartermijn. Het model kan alleen zoekvoorkeuren voorstellen; resultaten komen uit PostgreSQL. Bij een fout werkt de gewone parser verder.

## Back-ups maken

De eigenaar kan alle tabellen lezen, ook waar de webrol door RLS beperkt wordt. Een app-DSN levert daarom geen complete veilige back-up op en wordt door het script geweigerd.

Voor Compose maak je een afzonderlijke hostmap, schrijfbaar door UID/GID 1000 van de beheercontainer:

```bash
sudo install -d -m 0700 -o 1000 -g 1000 /srv/frendie-backups
```

Zet `BACKUP_PATH=/srv/frendie-backups` in `.env.production` en voer op de draaiende installatie uit:

```bash
docker compose --env-file .env.production -f compose.production.yml run --rm --no-deps backup
```

Voor native Node, met alleen de beheerconfiguratie in de procesomgeving:

```bash
node --env-file=/etc/frendie/backup.env scripts/backup.mjs
```

`backup.env` bevat een expliciete `BACKUP_DATABASE_URL` en optioneel `BACKUP_DIRECTORY` of `BACKUP_FILE`. De Compose-back-upservice bouwt bij een lege `BACKUP_DATABASE_URL` de bronverbinding uit `POSTGRES_OWNER_PASSWORD`, de interne host `db` en database `frendie`. Een native back-up vereist altijd een expliciete `BACKUP_DATABASE_URL`. Beide werkwijzen gebruiken dezelfde scriptcode.

Het script:

- gebruikt `pg_dump --format=custom` met een maximale wachttijd van dertig seconden op benodigde locks;
- maakt een nieuw bestand exclusief aan en overschrijft nooit een bestaande back-up;
- stelt `umask 077` en bestandsmodus `0600` in;
- schrijft een bijbehorend `.meta.json` met omvang, bron-databasenaam en SHA-256;
- verwijdert een door deze poging gemaakt onvolledig bestand bij fouten;
- geeft verbinding en wachtwoord alleen via de child-omgeving door, nooit als commandoregelargument;
- onderdrukt ruwe clientdiagnostiek, die verbindingsdetails zou kunnen bevatten.

`PG_DUMP_BIN` en `PG_RESTORE_BIN` kunnen expliciete binaire paden bevatten. Zonder die variabelen gebruikt het script de programma’s in `PATH`. Ondersteund zijn expliciete `postgres://`/`postgresql://`-URI’s via TCP, een gewone databasenaam en de queryopties `sslmode`, `sslrootcert`, `sslcert`, `sslkey`, `sslcrl`, `connect_timeout`, `channel_binding` en `target_session_attrs`. Gebruik voor een externe database de TLS-instellingen van de provider. Socket-URI’s, meerdere hosts en queryparameters die host/gebruiker/database overschrijven worden niet ondersteund; het script weigert onbekende opties.

Plan de back-up bijvoorbeeld dagelijks met de eigen scheduler en bewaak de exitcode. Kopieer archief **en** metadata naar afzonderlijke versleutelde opslag. Het script implementeert geen retentiebeleid, off-site transport, versleuteling of point-in-time recovery. PostgreSQL-rollen zijn clustergegevens en zitten niet in `pg_dump`; bewaar de rolbootstrap en geheimen afzonderlijk. Back-ups bevatten echte persoonsgegevens zodra de app echte data heeft, dus de toegangs- en bewaartermijnen gelden ook daarvoor.

## Een herstelcontrole uitvoeren

Maak met een databasebeheerder een **nieuwe, lege en verder ongebruikte** database, bijvoorbeeld:

```sql
CREATE DATABASE frendie_restore_check OWNER frendie_owner;
```

Op een afzonderlijke cluster moeten de rollen `frendie_owner` en de niet-bevoorrechte `frendie_app` eerst bestaan. Maak nog geen schema of applicatiemigraties in de testdatabase: die komen uit het archief.

Vul de expliciete `RESTORE_DATABASE_URL` naar deze testdatabase en `RESTORE_BACKUP_FILE=/backups/<gekozen-bestand>.dump` in de beheerconfiguratie in. Voer daarna uit:

```bash
docker compose --env-file .env.production -f compose.production.yml run --rm --no-deps restore-check
```

Native Node gebruikt `BACKUP_FILE` als pad op het lokale bestandssysteem:

```bash
node --env-file=/etc/frendie/restore-check.env scripts/restore-check.mjs
```

De herstelcontrole weigert ontbrekende metadata, gewijzigde checksums, de brondatabasenaam, bekende app-/migratiedatabases en systeemdatabases. De naam moet zelfs bij een andere host verschillen; dit voorkomt dat een hostalias dezelfde database alsnog toegankelijk maakt. Ze controleert daarnaast dat er geen andere clientverbinding of eigen objecten/schema’s/extensies in de testdatabase bestaan.

Daarna gebruikt ze `pg_restore --single-transaction --exit-on-error --no-owner`. **Er wordt niets vooraf gewist en er wordt geen database aangemaakt.** Bij een SQL-fout rolt de hersteltransactie terug. Na herstel worden de migratiehistorie, tellingen en vijf relevante RLS-tabellen gecontroleerd: `messages`, `plan_meeting_details`, `plans`, `circle_members` en `notification_preferences`. Een tweede run op dezelfde nu gevulde database wordt geweigerd.

De testdatabase blijft bestaan voor nader onderzoek; het script start geen webserver, dispatcher, e-mail of push. Verwijderen van die testdatabase is een afzonderlijke beheerhandeling. Gebruik een hersteltest niet als automatische productierollback. Een productieterugzetting vraagt een apart onderhoudsplan met downtime, verlies sinds de laatste snapshot en controle van de gewenste release.

### Historische native controle · 1 december

Op 1 december 2026 is de echte back-up-/herstelstroom getest met een geïsoleerde PostgreSQL 16.16-server en officiële `pg_dump`/`pg_restore` 16.16-clientprogramma’s. De controle gebruikt uitsluitend fictieve fixturedata en een afzonderlijke lege database. Dit historische resultaat omvatte 10/10 geslaagde controles; het is geen nieuwe back-up-/herstelcontrole van v0.3.0. Zie [FUNCTIONELE-CONTROLE.md](../FUNCTIONELE-CONTROLE.md) voor de vastgelegde reikwijdte. Het vervangt geen periodieke hersteltest van de werkelijk gebruikte productieback-up en geen Docker-test.

## Gezondheid, realtime en schaal

`GET /api/health` is in v0.3.0 een readinesscontrole. Het valideert de runtimeconfiguratie, controleert de databaseverbinding met de beperkte `frendie_app`-rol, aanwezigheid van migraties 001–005, beschermde rechten en actieve RLS op `messages`, `plan_meeting_details`, `plans`, `circle_members` en `notification_preferences`. Een 200 geeft `{"status":"ok"}`; bij een probleem volgt 503 met `{"status":"unavailable"}`. De responses worden niet gecachet en bevatten geen DSN of interne foutdetails. Veilige operatorinformatie verschijnt alleen bij een gewijzigde fouttoestand in de log.

Een succesvolle readinesscheck bewijst niet dat een externe mail/push/AI-provider bereikbaar is of een bericht heeft bezorgd. Compose controleert afzonderlijk of de dispatcher in de afgelopen drie minuten een geslaagde ronde heeft geregistreerd. De checks bewijzen geen volledige productieacceptatie of database-integriteitscontrole.

De realtime-bus gebruikt nu PostgreSQL `LISTEN/NOTIFY` plus lokale dispatch. Elke actieve webinstantie houdt daarvoor één aparte luisterverbinding aan. Na commit worden signalen doorgegeven; de SSE-route controleert toegang en leest de benodigde toestand opnieuw. PostgreSQL-notificaties zijn een signaalmechanisme, geen duurzame berichtenwachtrij. De database is leidend en clients moeten na een verbroken verbinding kunnen synchroniseren.

Misbruikbegrenzing gebruikt gedeelde, atomaire SQL-vensters in `rate_limit_buckets`; er staan hashes van limiterkeys, geen letterlijk e-mailadres of IP-adres. `DISABLE_RATE_LIMIT` werkt niet in productie. Realtime en rate limits zijn daarmee niet meer beperkt tot één proces. Een daadwerkelijke uitrol met meerdere webinstanties blijft een aparte controle: dezelfde build, consistente Next-configuratie, cachegedrag, proxystreaming, databaseconnectiebudget en herstel na het wegvallen van een instantie moeten worden getest. Reken per webproces op maximaal tien poolverbindingen plus de eventuele luisterverbinding.

Voor operationele controle volstaan onder meer deze queries via een bevoegde beheersessie:

```sql
SELECT started_at, finished_at, status, counts, error_code
FROM job_runs ORDER BY started_at DESC LIMIT 10;

SELECT channel, status, count(*)
FROM notification_deliveries GROUP BY channel, status;

SELECT count(*) AS stale_claims
FROM notification_deliveries
WHERE status='sending' AND locked_at < now() - interval '5 minutes';

SELECT name, applied_at, checksum_sha256 FROM schema_migrations ORDER BY name;
```

Waarschuw bij uitblijvende succesvolle jobs, toenemende fouten, volle opslag, onbereikbare database of een mislukte back-up. Leg geen mailinhoud, pushsleutels, wachtwoorden of volledige verbindings-URI’s vast in monitoring.

## Referenties en code

De uitvoering staat in [dispatch.ts](../scripts/dispatch.ts), [delivery-jobs.ts](../src/server/delivery-jobs.ts), [realtime.ts](../src/server/realtime.ts), [ratelimit.ts](../src/server/ratelimit.ts) en de migraties [003_operations.sql](../db/migrations/003_operations.sql) en [005_operational_safety.sql](../db/migrations/005_operational_safety.sql). De readinesscontrole staat in [readiness.ts](../src/server/readiness.ts); de migratiebescherming in [migrate.ts](../scripts/migrate.ts). Raadpleeg voor platformgedrag de meegeleverde Next.js-guide `node_modules/next/dist/docs/01-app/02-guides/self-hosting.md`, de [PostgreSQL 16-documentatie over pg_dump](https://www.postgresql.org/docs/16/app-pgdump.html), [pg_restore](https://www.postgresql.org/docs/16/app-pgrestore.html) en [libpq-omgeving](https://www.postgresql.org/docs/16/libpq-envars.html), en de [Docker-documentatie over expliciete containeromgevingen](https://docs.docker.com/compose/how-tos/environment-variables/set-environment-variables/).
