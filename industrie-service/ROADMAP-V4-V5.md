> Historisch document (V4→V5). De actuele stand staat in README.md (versie 6.0: één inlog, klantenbestand met fabriekspaspoorten, geen offline-modus).

# Clearwork × Industrie Service — functioneel en technisch masterplan

## Visie en positionering

Clearwork is de operationele schil voor industriële dienstverleners. Eén opdracht-ID verbindt aanvraag, werkvoorbereiding, planning, uitvoering, verificatie, oplevering en managementinformatie. Branchebreed herbruikbaar, aanvankelijk geconfigureerd voor Industrie Service B.V. in Farmsum.

De website noemt onder andere industriële reiniging, filtertechniek, vuurvast, slopen/graven/sorteren, (de)montage, groenvoorziening, winterdienst, veegwerk en verhuur. De software mag daarom nooit aannemen dat iedere opdracht een reinigingswagen of reinigingsploeg nodig heeft. Er zijn disciplineprofielen nodig met eigen eisen, competenties, middelen, werkprocedures en tariefregels.

## De vijf omgevingen

### Werkvoorbereiding
- Werkopdracht triage; scope, locatie, asset, installatietoestand, werkomgeving en afhankelijkheden.
- Materiaalstaat, PBM, werkvergunning- en werkplekeisen per discipline (advies, nooit automatische formele vrijgave).
- Personeelscompetenties en middelen/keuringen toetsen tegen werkdatum.
- Procedures, tekeningen, VIB/MSDS, TRA/LMRA-sjablonen en versies beheren.
- Vrijgeven naar binnendienst na aantoonbare voorbereiding. Uitvoering mag de laatste geldige revisie zien.
- V5: blokkades, goedkeuringsmatrix, verplichte bijlagen, documentgeneratie naar organisatieafspraken.

### Binnendienst
- Intakewachtrij, offerteverzoek versus opdracht, klantcontact en responstijd.
- Capaciteitsbord: personeel, machines, transport, onderhoud, vakanties en onderaannemers.
- Conflictdetectie: dubbele bezetting; benodigde certificaten en middelen; reistijd; machineverhuur zonder onbedoelde werkbon.
- Bevestigingen en klantcommunicatie, planning muteren met versiebeheer, wijzigingen notificeren.
- Factuurvoorbereiding op werkelijk verbruik en ondertekende bonnen; boekhoudkoppeling later.
- V4 pilot: opdracht registreren, status beoordelen, datum en medewerker toekennen. V5: echte visuele resourceplanning.

### Buitendienst
- Persoonlijke opdrachten, uren, uitgevoerde activiteiten, afwijkingen, foto's, materiaalverbruik.
- Laatst geldige werkdocumenten + digitale LMRA met expliciete bevestiging.
- Stopwerk-signaal en escalatie naar werkvoorbereiding/binnendienst.
- Uitvoering rapporteren; digitale accordering door bevoegde vertegenwoordiger.
- V4 pilot: toegewezen werk zien, uitvoering starten, rapport indienen. V5: offline-first record-sync, foto-upload, handtekening en auditable LMRA.

### Klanten
- Klant- en vestigingsspecifieke toegang en werkstroom.
- Aanvragen indienen, foto/document delen, voortgang bekijken, offertes accorderen, opleverdossier downloaden.
- Geen inzage in interne competenties, kostprijzen, andere klanten of personeelsdossiers.
- V4 pilot: klantgebonden aanvraag en status; V5: contactpersonen, klantnotificaties en klantacceptatie.

### Management
- Financiële en operationele KPI's (uren, omloopsnelheid, inzetgraad, compliance, WIP, doorlooptijden en marge).
- Inzicht in afwijkingen, escalaties, auditlog en rol-/accountbeheer.
- Multi-organisatie / multi-tenant vanaf architectuurversie V5, niet impliciet op één gedeelde SQLite-DB bouwen.
- V4 pilot: status-KPI's, audit en accounts aanmaken. V5: gevalideerde kostprijs- en margeberekening.

## Rechtenmatrix — serverzijde is leidend

| Actie | Werkvoorb. | Binnendienst | Buitendienst | Klant | Management |
|---|---|---|---|---|---|
| Intake bekijken (intern) | Ja | Ja | Eigen toegewezen | Alleen eigen klant | Ja |
| Aanvraag indienen | Ja | Ja | Nee | Eigen klant | Nee |
| Scope / risico's / vergunningstatus | Wijzigen | Lezen | Lezen eigen opdracht | Geen intern detail | Lezen |
| Planner / monteur toewijzen | Lezen | Wijzigen | Eigen werk zien | Alleen datum / status | Lezen |
| Uitvoeringsrapport | Lezen | Lezen | Wijzigen eigen werk | Na oplevering zichtbaar | Lezen |
| Controle gereedmelden | Ja | Nee | Nee | Nee | Nee |
| Administratief afsluiten | Nee | Ja | Nee | Nee | Ja |
| Gebruikers aanmaken | Nee | Nee | Nee | Nee | Ja |
| Audit en organisatie-KPI's | Nee | Nee | Nee | Nee | Ja |

## Procesketen en gates

`Aangevraagd → In beoordeling → Voorbereid → Ingepland → In uitvoering → Uitgevoerd → Gecontroleerd → Afgesloten`

- Afwijzing kan tijdens beoordeling.
- Binnendienst en werkvoorbereiding mogen in beoordeling zetten.
- Werkvoorbereiding mag pas voorbereiden na ingevulde beoordeling van risico's, middelen en vergunningstatus.
- Binnendienst mag pas inplannen met geplande uitvoeringsdatum én toegewezen medewerker.
- Buitendienst mag alleen toegewezen opdrachten starten en gereedmelden; voor gereedmelding is een rapport verplicht.
- Werkvoorbereiding controleert uitvoering met een expliciete controleopmerking.
- Binnendienst of management sluit administratief af.
- Terugzetten naar voorbereiding of uitvoering is beperkt tot expliciet geconfigureerde gates.
- Version optimistic concurrency voorkomt overschrijven bij gelijktijdige statuswijzigingen.
- Elke actie laat een actor, tijdstip, opdracht-ID en beknopte mutatievermelding achter.

## Technische architectuur

### V4 (meegeleverd)
- Express `/api/workspace/*` met rolgebonden bearer sessies, scrypt-wachtwoordhashes en 8-uurs server-side sessies.
- SQLite `workspace.db`, aparte opslag van de bestaande demo-collecties; opdrachtregistratie op recordniveau; gebruikers, sessies en audit.
- React `<Workspace/>` op `/workspace` met eigen responsive schermen en merkstyling.
- `WORKSPACE_ONLY=1`: schakelt legacy demo-API uit. **Zonder deze instelling is de oude API niet rolbeschermd.**
- Bootstrap via `WORKSPACE_ADMIN_EMAIL` / `WORKSPACE_ADMIN_PASSWORD` (minimaal 12 tekens). Demo-gebruikers alleen met expliciete `DEMO_ACCOUNTS=1`.
- Backend verzorgt status- en eigendomscontroles; de frontend bepaalt niet zelf autorisatie.

### V5 nodig vóór productie
1. PostgreSQL met tenant-ID in alle relevante tabellen, migraties, databasebackups, hersteltest en row-level beleid.
2. Moderne identiteit: OIDC/Entra ID of wachtwoordreset/MFA, individuele accounts, sessie-intrekking, lockout, security-events, onboarding/offboarding.
3. Mutaties atomair in transacties; audit met veldniveau-redactie, privacy/retentie, gebruiker en tijd; idempotente updates.
4. Geïsoleerde objectopslag, virus/malwarescan, tenant-/recordautorisatie voor downloads, veilige URL-afhandeling en voorwaardelijke toegang.
5. Planner en competentie-/middelenmotor met echte regels en geverifieerde certificaten/keuringsdatums; menselijke vrijgave.
6. Offline uitvoering via gecontroleerde queue per record en conflictregels, geen generieke last-write-wins op gehele collecties.
7. Proces- en documentautomatisering met revisies, handtekeningen, notificaties, API-integraties en versleutelde credentials.
8. Observability: metrics, gestructureerde logs, alerting, uptime en incidentrespons.
9. Geautomatiseerde tests: API-auth/IDOR, concurrency, klantisolatie, workflows, browsers, uploadbeveiliging, restore.
10. Security review/pentest, AVG-grondslagen, verwerkersovereenkomsten, bewaartermijnen, DPIA waar nodig, TLS/HTTPS en reverse proxy.

## Werkpakketten

| Fase | Inhoud | Definition of Done |
|---|---|---|
| 1 — Operationele basis (deze levering) | Rollen, login, nieuwe opdrachten, statusketen, audit, klantfilter | Roltests groen; eigen opdrachten afgeschermd; concept blijft pilot |
| 2 — Planning | Resources, 2D-weekbord, machineverhuur, certificeringen, conflictvalidatie | Conflicterende inzet kan niet ongemerkt worden bevestigd |
| 3 — Buitendienst | Mobiele werkbon, LMRA, foto's, offline, uren, handtekening | Offline workflow wordt na reconnect auditeerbaar verwerkt |
| 4 — Klant en documenten | Multi-vestiging, dossier, offertes, bevestigingen, PDF's | Klant kan alleen zijn eigen dossier downloaden |
| 5 — Commercieel & management | Kosten, marge, uren, prognoses, integraties | KPI's herleidbaar naar brongegevens en akkoord voor facturatie |
| 6 — SaaS productisering | Multi-tenant, abonnementsmodel, security en beheer | Tenantisolatietests, restore, monitoring en onafhankelijke security review |

## Acceptatievoorbeelden

1. Klant A kan geen opdracht van klant B zien, wijzigen of ophalen via API.
2. Monteur X ziet alleen door binnendienst aan X toegewezen opdrachten.
3. Monteur kan nooit zelf 'voorbereid' zetten; planner niet 'uitgevoerd'.
4. Twee gebruikers wijzigen dezelfde versie: tweede krijgt HTTP 409, geen stille overschrijving.
5. Zonder risico-, middelen- en vergunningbeoordeling wordt 'voorbereid' afgewezen.
6. Zonder datum en medewerker wordt 'ingepland' geweigerd.
7. Elke opdrachtstatus krijgt een auditeerbare registratie.
8. De oude demo-API retourneert 403 in WORKSPACE_ONLY-modus.
9. Accountbeheer gebeurt uitsluitend door management.
10. Geen werkvergunning of safety-compliance wordt automatisch juridisch vrijgegeven.

## Scope- en statusverantwoording

Dit pakket bevat alleen de **V4 operationele kern**. Het bevat nog geen productiegeschikte multi-tenant architectuur, geavanceerde resource-optimalisatie, foto/LMRA-workflow in de nieuwe werkruimte, e-signatures, echte offertes/facturen of formele compliance-validatie. De legacy demo bevat sommige visuele voorbeelden daarvan, maar die zijn **niet geïntegreerd** met de nieuwe afgeschermde API. Er worden geen live klantdata of werkelijke certificeringen geclaimd.
