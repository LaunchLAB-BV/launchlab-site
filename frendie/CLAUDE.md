# Frendie – projectafspraken

- Productregels en architectuur: `SPEC.md`. Stand van zaken: `STATUS.md`. UI-tekst in natuurlijk Nederlands.
- Next.js 16 met Cache Components: lees `node_modules/next/dist/docs/` bij twijfel. Pagina's die sessie/params lezen: inhoud in een `<Suspense>`-component (zie bestaande pagina's).
- Alle databasetoegang via `tx(userId, fn)` uit `src/server/db.ts` (zet RLS-context). Autorisatie hoort in `src/server/services/*`, niet in routes of componenten.
- Realtime-events altijd via `publishPlan`/`publishUser`; die versturen pas na COMMIT.
- Schemawijziging = nieuwe migratie in `db/migrations/` (nooit 001 aanpassen na uitrol), inclusief grants/RLS voor `frendie_app`.
- Test toegangsregels met de app-rol (`tests/integration`), nooit alleen met de eigenaarsrol.

## Commando's
`npm run dev` · `npm run typecheck` · `npm run lint` · `npm test` · `npm run test:e2e` · `npm run db:migrate` · `npm run db:seed` · `npm run admin:grant -- <email> moderator` · `npm run jobs:cleanup`
