# Clearwork Industrie Service 6.0 op een VPS installeren

Getest met Ubuntu 22.04/24.04 en Debian 12. Benodigd: een VPS met minimaal 1 GB RAM,
een domeinnaam (bijv. `app.jouwdomein.nl`) met een A-record naar het IP-adres van de VPS.

## 1. Docker installeren (eenmalig)

```bash
curl -fsSL https://get.docker.com | sudo sh
```

## 2. Bestanden op de server zetten

Kopieer het zip-bestand naar de server en pak het uit:

```bash
scp clearwork-industrieservice-6.0.0.zip root@JOUW_SERVER_IP:/opt/
ssh root@JOUW_SERVER_IP
cd /opt && apt-get install -y unzip && unzip clearwork-industrieservice-6.0.0.zip
cd /opt/industrie-service
```

## 3. Installeren en starten

```bash
sudo bash deploy/install.sh
```

Het script:
- maakt `.env` aan uit `.env.production.example`, met een willekeurig beheerwachtwoord (dat toont het één keer);
- bouwt de Docker-image en start de container (draait daarna automatisch na een herstart);
- controleert of `/api/health` antwoordt.

De app luistert alleen op `127.0.0.1:8090`, dus nog niet direct vanaf internet. Dat regel je in stap 4.

Wil je eerst een demo met alle voorbeeld-accounts? Zet in `.env` `DEMO_ACCOUNTS=1` (en eventueel een eigen
`DEMO_PASSWORD`) en voer `docker compose up -d` opnieuw uit.

## 4. Domein en HTTPS koppelen

**Caddy (aanbevolen, regelt het certificaat zelf):**

```bash
sudo apt-get install -y caddy
sudo cp deploy/Caddyfile /etc/caddy/Caddyfile
sudo nano /etc/caddy/Caddyfile        # vervang app.jouwdomein.nl
sudo systemctl reload caddy
```

**Of nginx + certbot:** zie `deploy/nginx-industrie-service.conf`.

Zet de firewall open voor web en SSH:

```bash
sudo ufw allow OpenSSH && sudo ufw allow 80 && sudo ufw allow 443 && sudo ufw enable
```

## 5. Eerste keer inloggen

Ga naar `https://app.jouwdomein.nl` en log in met het beheeraccount uit stap 3.
- **Gebruikers toevoegen:** ga naar `/workspace` → *Gebruikersbeheer* → *Nieuw account*.
  Een klantaccount koppel je aan de klantcode uit het klantenbestand (bijv. `noordchem`).
- **Klantenbestand:** onder *Klanten* staan 8 voorbeeldbedrijven (fictief). Vervang of verwijder ze
  en voeg je eigen klanten met hun fabriekspaspoort toe.

## Beheer

| Taak | Commando (in `/opt/industrie-service`) |
|---|---|
| Status | `docker compose ps` |
| Logs | `docker compose logs -f --tail=100` |
| Herstarten | `docker compose restart` |
| Stoppen | `docker compose down` (data blijft bewaard) |
| Back-up maken | `docker run --rm -v industrie-service_industrie-data:/data -v "$PWD":/b alpine tar czf /b/backup-$(date +%F).tgz -C /data .` |
| Back-up terugzetten | `docker compose stop && docker run --rm -v industrie-service_industrie-data:/data -v "$PWD":/b alpine sh -c 'tar xzf /b/backup-DATUM.tgz -C /data' && docker compose start` |

De naam van het volume is `<mapnaam>_industrie-data`; controleer hem met `docker volume ls`.

## Bijwerken naar een nieuwe versie

1. Maak een back-up (zie hierboven).
2. Pak de nieuwe zip uit over de bestaande map. Je `.env` en de data (Docker-volume) blijven behouden.
3. Voer `sudo bash deploy/install.sh` opnieuw uit.
