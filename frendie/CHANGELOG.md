# Wijzigingen

## 0.3.1 · 11 december 2026

- Beveiliging: rate limiting per IP gebruikt het laatste X-Forwarded-For-adres (niet meer te omzeilen met een vervalst eerste adres); extra IP-limiet op inloggen en wachtwoordherstel.
- Beveiliging: app stuurt zelf beveiligingsheaders (clickjacking, nosniff, referrer, permissions, HSTS in productie).
- Robuuster: een beschadigde wachtwoordhash geeft een nette weigering in plaats van een serverfout.
- Openbare demo zonder SMTP (opt-in: `DEMO_PUBLIC=true`, `DEMO_MODE=true`, `MAIL_TRANSPORT=none`, of `DEMO=1` bij het installatiescript): accounts direct bevestigd, voorbeelddata en demo-instap.
- Uitrol: `deploy/install.sh` en `deploy/compose.edge.yml` voor de LaunchLab-VPS met edge-Caddy (frendie.launchlab-bv.nl).

## 0.3.0 — 2 december 2026

### Docker en installatie

- Volledige lokale stack met PostgreSQL 16, automatische rol-/databasebootstrap, migraties, standalone-webapp en achtergrondwerker.
- Startscripts voor PowerShell en Bash; unieke willekeurige databasewachtwoorden zonder verplichte Node- of PostgreSQL-installatie op de host.
- Blijvende databasevolumes, niet-gepubliceerde databasepoort, uitsluitend lokale webpoort, gezondheidscontroles en logrotatie.
- Afzonderlijke productieconfiguratie met SMTP, optionele Caddy HTTPS-proxy en expliciete beheer-/back-upcommando's.
- Web en beheerprocessen draaien met afzonderlijke databaserollen; de webcontainer ontvangt geen eigenaars- of administratorcredentials.

### Gebruik

- Begrensde wachttijd en begrijpelijke feedback bij netwerkfouten, serverherstarts en onleesbare proxyantwoorden.
- Onzekere opslag van nieuwe plannen houdt invoer vast en vraagt eerst te controleren of het plan al bestaat.
- Chat haalt gemiste berichten op bij terugkeer, focus en herstel van de verbinding; zichtbare chats synchroniseren ook periodiek.
- Paginafouten kunnen serverdata opnieuw opvragen via de herstelknop.
- Formulieren voor beschikbaarheid, meldingen, kringen en terugblik bewaren lokale wijzigingen zonder conflicterende state-synchronisatie.

### Beheer en beveiliging

- Strikte runtimeconfiguratie, publieke HTTPS-origin en passende sessiecookies; localhost ondersteunt expliciet lokale HTTP-tests.
- Herkomstcontrole vertrouwt geen aangeleverde forwarded-host en vergelijkt de volledige publieke origin.
- Readiness controleert migraties 001–005, de beperkte webrol, migratierechten en actieve Row Level Security.
- Migratie 005 maakt de migratiehistorie alleen leesbaar voor de webrol en trekt schema-aanmaakrechten in.
- Migratierunner met database-lock, transactie per migratie, checksums en detectie van ontbrekende historische migraties.
- Schema-reset uitsluitend buiten productie op een database met de suffix `_test`.
- Dispatcher voorkomt overlappende rondes en beëindigt een wachtperiode netjes bij SIGTERM/SIGINT.

### Controle en documentatie

Zie [FUNCTIONELE-CONTROLE.md](FUNCTIONELE-CONTROLE.md) voor de uitgevoerde controles en de grenzen daarvan. De eerste Dockerstart, dagelijkse bediening, productie-uitrol en updates staan in [docs/DOCKER.md](docs/DOCKER.md). De resultaten van 1 december blijven afzonderlijk bewaard in [FUNCTIONELE-CONTROLE-2026-12-01.md](FUNCTIONELE-CONTROLE-2026-12-01.md).
