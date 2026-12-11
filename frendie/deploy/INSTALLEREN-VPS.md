# Frendie op de LaunchLab-VPS (frendie.launchlab-bv.nl)

Frendie draait als eigen Compose-project `frendie` naast LaunchLab, VCE, Industrie Service en Engineering.
De database heeft geen open poort; de webapp luistert alleen op `127.0.0.1:83xx` en via het Docker-netwerk
`edge` als `frendie-web:3000`. De edge-Caddy (`edge-caddy-1`, `/opt/edge`) regelt HTTPS.

## 1. DNS
Maak bij de DNS-beheerder van launchlab-bv.nl een A-record: `frendie` → `57.131.164.82`.

## 2. Code op de server
```bash
cd /opt/apps/launchlab-site            # bestaande checkout (Engineering staat hier ook)
sudo git fetch origin
sudo git checkout origin/claude/project-thread-0b78yx -- frendie   # of de branch na merge
cd frendie
```
Of pak `frendie-0.3.1.zip` uit naar `/opt/apps/frendie`.

## 3. Installeren
```bash
sudo DOMEIN=frendie.launchlab-bv.nl bash deploy/install.sh
```
De eerste keer maakt het script `.env.production` met unieke databasewachtwoorden en stopt het
omdat SMTP nog leeg is. Vul in `.env.production` in: `MAIL_FROM`, `SMTP_HOST`, `SMTP_PORT`,
`SMTP_SECURE`, `SMTP_USER`, `SMTP_PASS`. Start het script daarna opnieuw; het bouwt en start alles,
voegt `/opt/edge/sites/frendie.<ext>` toe en herlaadt Caddy (bij een ongeldige config wordt het
bestand teruggezet).

### Demo zonder e-mail (snelle workaround)
```bash
sudo DEMO=1 DOMEIN=frendie.launchlab-bv.nl bash deploy/install.sh
```
Geen SMTP nodig: nieuwe accounts zijn direct bevestigd, er staan voorbeeldplannen klaar en op de
inlogpagina staat de knop **Bekijk de demo als Chantal**. Er wordt geen mail verstuurd, dus
wachtwoordherstel werkt niet. Niet gebruiken met echte deelnemers. Later omschakelen: SMTP invullen
in `.env.production` en het script draaien met `DEMO=0`.

## 4. Eerste beheerder
Registreer via https://frendie.launchlab-bv.nl, bevestig de mail en voer uit (in de map `frendie`):
```bash
sudo docker compose --env-file .env.production -f compose.production.yml -f deploy/compose.edge.yml run --rm --no-deps admin jouw@email.nl admin
```

## Beheer
| Taak | Commando (in de map `frendie`, met `sudo`) |
| --- | --- |
| Status | `docker compose --env-file .env.production -f compose.production.yml ps` |
| Logs | `docker compose --env-file .env.production -f compose.production.yml logs --tail=80 web jobs` |
| Bijwerken | nieuwe code ophalen en `bash deploy/install.sh` opnieuw draaien (data en .env blijven) |
| Back-up | `docker compose --env-file .env.production -f compose.production.yml run --rm --no-deps backup` |

Meer details: `docs/DOCKER.md`.
