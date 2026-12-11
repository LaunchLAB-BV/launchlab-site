# Frendie – productregels en architectuur (MVP)

## Uitgangspunten
- Uitsluitend vriendschap: geen dating, romantische matching of aantrekkelijkheidsscores. Zichtbaar in onboarding, aanmelden en de communityregels.
- Centrale vraag: “Wat zou je graag samen willen doen?” Doel: minder eenzaamheid, zonder iemand als eenzaam te labelen.
- Nederland, Nederlandstalig, 18+ (zelfverklaring, géén identiteitscontrole en géén badge die dat suggereert).
- Pilotgebied configureerbaar (`src/config/pilot.ts`, env `PILOT_REGION`); standaard Groningen (15 plaatsen, startend vanuit Blauwestad, de vestiging van LaunchLAB). Geen fictief landelijk aanbod. Flevoland staat als tweede regio in de config.
- Eerste ontmoetingen op openbare plekken; geen betalingen.

## Vastgelegde keuzes en aannames
| # | Keuze | Reden |
|---|---|---|
| 1 | Next.js 16 + PostgreSQL 16 met SQL-migraties (`pg`), geen ORM | Eén app, transparant schema, RLS direct in SQL |
| 2 | Geen Supabase in deze versie | Geen account/sleutels beschikbaar; schema is Postgres-standaard en overdraagbaar |
| 3 | Eigen e-mail/wachtwoord-auth (scrypt, DB-sessies, httpOnly SameSite=Lax-cookie) + e-mailverificatie | Eén eenvoudige methode; geen externe provider nodig |
| 4 | Mail via `dev-outbox` (niet verzonden) of SMTP | Geen mailprovider beschikbaar; SMTP-pad is niet end-to-end getest |
| 5 | Realtime via SSE + in-procesbus | Eén proces; per event hercontrole van toegang |
| 6 | Pilot Groningen, start in Blauwestad (15 plaatsen) | Besluit van Tomasz; LaunchLAB zit in Blauwestad. Andere regio: `PILOT_REGION` |
| 7 | Rangschikking zonder AI | Uitlegbaar, gratis, testbaar |
| 8 | Plannen max. 24 uur, max. een half jaar vooruit | Houdt het concreet; servervalidatie |
| 9 | Organisatornaam niet zichtbaar voor uitgelogde bezoekers van een deellink | Minimale publieke informatie |

## Gegevensmodel (db/migrations/001_init.sql)
- `users` (privé account) · `sessions` · `email_tokens` · `dev_outbox`
- `profiles` (publiek: naam, plaats, bio, interesses, muziek, foto-vlag) · `preferences` (privé: groepsgrootte, beschikbaarheid, categorieën, afstand) · `avatars` (≤ 1 MB, JPG/PNG/WebP, bytes gecontroleerd)
- `plans` · `plan_meeting_details` (exacte plek, apart en met RLS) · `participations` (één rij per plan+gebruiker, status active/left/removed)
- `messages` (uniek op plan+afzender+client_id ⇒ idempotent) · `notifications` (chatactiviteit samengevoegd via dedupe-sleutel)
- `blocks` · `reports` (met bewijs-momentopname) · `feedback` (privé) · `admin_roles` · `admin_audit_log`

## Autorisatie
- Alle regels in `src/server/services/*`; API-routes zijn een dunne laag. Elke query draait in `tx(userId, …)` dat `app.user_id` zet.
- **Row Level Security** (app-rol `frendie_app` is geen eigenaar):
  - `messages`: lezen alleen als actieve deelnemer én afzender niet door jou geblokkeerd (plus je eigen berichten, voor de export); invoegen alleen als jezelf, als actieve deelnemer, in een schrijfbare chat.
  - `plan_meeting_details`: lezen alleen voor actieve deelnemers; schrijven alleen door de organisator.
- De app-rol mag `admin_roles` niet wijzigen, `admin_audit_log` alleen aanvullen en `messages` niet wijzigen of verwijderen.
- Profielupdates negeren onbekende velden; beheerrollen zijn alleen via `npm run admin:grant` te zetten.
- Alle formulieren gebruiken `method="post"` en de inlog- en aanmeldknoppen zijn pas actief als JavaScript draait, zodat wachtwoorden nooit in een URL of serverlog belanden.
- Muterende API-verzoeken: Origin-controle + SameSite-cookies. Misbruikbegrenzing in het geheugen (aanmelden, inloggen, berichten, deelnemen, melden, uploads).

## Planstatussen en deelname
- Statussen: `draft`, `published`, `cancelled`, `completed`. “Vol” en “afgelopen” worden afgeleid; de opruimtaak zet afgelopen plannen op `completed`. Verstrijken bewijst niet dat de ontmoeting plaatsvond.
- Capaciteit standaard 4, instelbaar 2–8, inclusief de organisator. De organisator is bij publicatie automatisch deelnemer.
- Deelname: directe deelname, sluit bij de begintijd. Eén rij per gebruiker per plan. De planrij wordt vergrendeld (`SELECT … FOR UPDATE`), zodat gelijktijdige aanvragen voor de laatste plaats maar één keer slagen. Herhaalde verzoeken zijn idempotent.
- Uitschrijven kan altijd voor deelnemers (vóór aanvang komt de plek vrij). De organisator kan niet uitschrijven, alleen annuleren; overdracht volgt later.
- **Verwijderen door organisator** (vóór het einde): status `removed`, directe intrekking van chat en ontmoetingsplek, geen herinschrijving. De verwijderde persoon krijgt een neutrale melding zonder reden; de reden is alleen voor moderatie.
- Wijzigen: alleen de eigen organisator, vóór aanvang. Capaciteit niet onder het huidige aantal. Een wijziging van tijd, plaats of ontmoetingsplek wordt gemarkeerd en geeft deelnemers een melding.
- Annuleren: deelnemers krijgen een melding; de chat wordt alleen-lezen.
- Geblokkeerd, geannuleerd, verborgen, begonnen of vol ⇒ geen nieuwe deelname (ook via de API).

## Planchat
- Eén chat per gepubliceerd plan. Alleen actieve deelnemers (incl. organisator). Na eindtijd of annulering alleen-lezen.
- Client-id per bericht; een retry gebruikt dezelfde id ⇒ geen dubbele opslag. De UI toont de status (versturen, verzonden, niet verzonden + opnieuw proberen) en de verbindingsstatus.
- SSE: bij elk event en elke heartbeat (20 s) worden sessie en toegang opnieuw gecontroleerd; bij intrekking volgt een `revoked`-event en sluit de verbinding. **Realtime-events worden pas na COMMIT verstuurd** (`afterCommit`), zodat de hercontrole de vastgelegde stand ziet.
- Bewaartermijn: chatinhoud `CHAT_RETENTION_DAYS` (30) dagen na einde of annulering, verwijderd door de opruimtaak.

## Blokkeren en melden
- Blokkeren: geen nieuwe gezamenlijke deelname (in beide richtingen); je ziet elkaars nieuwe plannen niet; de blokker ziet/ontvangt geen berichten van de geblokkeerde (RLS), en krijgt er ook geen meldingen van. Niemand wordt stilzwijgend verwijderd: de blokker krijgt een banner met de opties “verlaten” of “melden”, plus de eerlijke beperking dat eerder gedeelde informatie niet terug te nemen is. De geblokkeerde ziet het profiel van de blokker niet.
- Melden: van een gebruiker, plan of bericht; wordt opgeslagen met status en een bewijs-momentopname; de melder krijgt een bevestiging en ziet de status onder Instellingen; de identiteit van de melder wordt nooit getoond aan de gemelde.
- Moderatie (`/beheer`): melding bekijken met context, plan verbergen/tonen/annuleren, account beperken/vrijgeven, afhandelen/sluiten. Alles komt in `admin_audit_log`. Een beperkt account kan geen plannen maken, deelnemen of berichten sturen.
- Bewijs bij afgehandelde meldingen: gewist na `REPORT_EVIDENCE_RETENTION_DAYS` (180) dagen.

## Privéfeedback
- Na afloop, alleen voor deelnemers: geweest? prettig? opnieuw? plus een link om te melden. Zelfrapportage, nergens openbaar, geen score.

## Rangschikking (`src/lib/ranking.ts`)
Harde voorwaarden eerst (in SQL): gepubliceerd, niet verborgen, in de toekomst, demo alleen in demomodus, geen blokkade met een actieve deelnemer, niet verwijderd, gekozen filters. Daarna punten:
gedeelde interesse +3 per tag (max. +9) · categorie in voorkeuren +4 · afstand +4→0 (0–20 km) · past in beschikbaarheid +2 · groepsgrootte past +2 · binnenkort +0–1. Ontbrekende voorkeuren = 0 punten, nooit uitsluiting. Maximaal twee feitelijke redenen per kaart, geen percentages. Afstand = tussen plaatscentra, altijd als benadering getoond.

## Verwijderen en export
- Export (`/api/me/export`): account, profiel, voorkeuren, georganiseerde plannen (incl. eigen ontmoetingsplek), deelnames, eigen berichten, blokkades, eigen meldingen, feedback en notificaties.
- Accountverwijdering (met wachtwoord): toekomstige eigen gepubliceerde plannen worden geannuleerd (deelnemers krijgen een melding; het plan blijft zonder organisator) · eigen concepten verwijderd · deelnames, berichten, notificaties, blokkades, feedback, profiel, foto en sessies verwijderd · meldingen door de gebruiker blijven zonder koppeling · meldingen over de gebruiker blijven met bewijs tot de bewaartermijn · beheerlog blijft (actor wordt leeg).

## Privacy en clientdata
- Geen thuisadres of coördinaten. “Gebruik mijn locatie” alleen na een klik; de browser bepaalt de dichtstbijzijnde pilotplaats, alleen die wordt opgeslagen.
- Uitloggen wist de sessie in de database, stuurt `Clear-Site-Data` en wist lokale opslag en caches. De service worker cachet alleen build-assets, iconen en de offlinepagina, nooit API's of pagina's met persoonlijke inhoud.
- Logs bevatten geen verzoekinhoud.

## Acceptatiecriteria
Zie STATUS.md voor de resultaten per criterium.
