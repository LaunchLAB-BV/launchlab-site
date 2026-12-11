import pg from 'pg';
import { readFile, stat } from 'node:fs/promises';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { OperationError, readDatabaseUrl, runPostgres, fileDigest, assertCustomArchive } from './backup.mjs';

/** Restore only into an explicitly configured, otherwise unused, empty database. */
export async function restoreCheck() {
  const target = readDatabaseUrl('RESTORE_DATABASE_URL');
  if (!process.env.BACKUP_FILE) throw new OperationError('BACKUP_FILE ontbreekt. Kies expliciet een .dump-bestand met bijbehorend .meta.json-bestand.');
  if (target.user === 'frendie_app') throw new OperationError('De app-rol mag geen herstel uitvoeren. Gebruik de eigenaar van de afzonderlijke testdatabase.');
  const file = resolve(process.env.BACKUP_FILE);
  let metadata;
  try { metadata = JSON.parse(await readFile(file + '.meta.json', 'utf8')); }
  catch { throw new OperationError('De back-upmetadata ontbreekt of is ongeldig. Gebruik een complete back-up van scripts/backup.mjs.'); }
  if (metadata?.format !== 'frendie-pg-custom-v1' || !/^[a-f0-9]{64}$/.test(metadata.sha256 ?? '') || typeof metadata.sourceDatabase !== 'string') {
    throw new OperationError('De back-upmetadata heeft niet het verwachte formaat.');
  }
  // Database names must differ even across hosts, protecting against DNS aliases.
  const sourceNames = new Set([metadata.sourceDatabase, 'postgres', 'template0', 'template1']);
  for (const variable of ['DATABASE_URL', 'MIGRATION_DATABASE_URL', 'BACKUP_DATABASE_URL']) {
    if (process.env[variable]) sourceNames.add(readDatabaseUrl(variable).name);
  }
  if (sourceNames.has(target.name)) throw new OperationError('Herstel geweigerd: kies een andere databasenaam dan alle bron-/appdatabases en systeemdatabases.');
  try {
    const info = await stat(file);
    if (!info.isFile() || info.size !== metadata.bytes || await fileDigest(file) !== metadata.sha256) {
      throw new OperationError('De back-up komt niet overeen met de bewaarde omvang en SHA-256-controle.');
    }
    await assertCustomArchive(file);
  } catch (error) {
    if (error instanceof OperationError) throw error;
    throw new OperationError('Het back-upbestand kan niet veilig worden gelezen.');
  }

  const db = new pg.Client({ connectionString: target.uri, connectionTimeoutMillis: 10000, application_name: 'frendie-restore-check', query_timeout: 15000 });
  let connected = false, locked = false;
  db.on('error', () => {});
  try {
    await db.connect(); connected = true;
    const identity = (await db.query("SELECT current_database() AS name, pg_is_in_recovery() AS recovery, current_setting('transaction_read_only') AS readonly")).rows[0];
    if (identity.name !== target.name || identity.recovery || identity.readonly === 'on') throw new OperationError('De gekozen herstelverbinding is niet de verwachte schrijfbare testdatabase.');
    locked = (await db.query('SELECT pg_try_advisory_lock(761204, 1601) AS locked')).rows[0].locked;
    if (!locked) throw new OperationError('Er draait al een herstelcontrole op deze testdatabase.');
    const others = (await db.query("SELECT count(*)::int AS n FROM pg_stat_activity WHERE datname=current_database() AND pid<>pg_backend_pid() AND backend_type='client backend'")).rows[0].n;
    if (others) throw new OperationError('De hersteltestdatabase is in gebruik. Sluit andere verbindingen voordat je opnieuw probeert.');
    const contents = (await db.query(`SELECT
      (SELECT count(*) FROM pg_namespace WHERE nspname !~ '^pg_' AND nspname NOT IN ('public','information_schema')) +
      (SELECT count(*) FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname !~ '^pg_' AND n.nspname<>'information_schema') +
      (SELECT count(*) FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname !~ '^pg_' AND n.nspname<>'information_schema') +
      (SELECT count(*) FROM pg_type t JOIN pg_namespace n ON n.oid=t.typnamespace WHERE n.nspname !~ '^pg_' AND n.nspname<>'information_schema') +
      (SELECT count(*) FROM pg_extension WHERE extname<>'plpgsql') +
      (SELECT count(*) FROM pg_largeobject_metadata) AS count`)).rows[0];
    if (Number(contents.count) !== 0) throw new OperationError('Herstel geweigerd: de testdatabase moet leeg zijn, ook zonder eigen functies, typen, extra schema’s, extensies of large objects. Er is niets gewist.');
    const role = (await db.query("SELECT rolsuper,rolbypassrls FROM pg_roles WHERE rolname='frendie_app'")).rows[0];
    if (!role || role.rolsuper || role.rolbypassrls) throw new OperationError('Maak eerst de niet-bevoorrechte frendie_app-rol in de herstelcluster aan. Rollen worden niet door pg_dump meegenomen.');

    // No clean/create flags. The custom archive is restored atomically into the empty database.
    // Only the non-secret database name appears in argv; all connection details use the environment.
    await runPostgres('pg_restore', ['--exit-on-error', '--single-transaction', '--no-owner', '--no-password', `--dbname=${target.name}`, file], target);

    const relations = (await db.query(`SELECT c.relname,c.relrowsecurity,r.rolname AS owner FROM pg_class c
      JOIN pg_namespace n ON n.oid=c.relnamespace JOIN pg_roles r ON r.oid=c.relowner
      WHERE n.nspname='public' AND c.relname=ANY($1::text[]) AND c.relkind='r'`, [['messages', 'plan_meeting_details', 'plans', 'circle_members', 'notification_preferences']])).rows;
    if (relations.length !== 5 || relations.some(r => !r.relrowsecurity || r.owner === 'frendie_app')) {
      throw new OperationError('Het archief is hersteld, maar de verwachte Frendie-tabellen/RLS-eigenschappen kloppen niet. Onderzoek uitsluitend de testdatabase.');
    }
    const migrations = (await db.query('SELECT name FROM schema_migrations ORDER BY name')).rows.map(r => r.name);
    if (!migrations.length) throw new OperationError('Het archief is hersteld, maar de migratiehistorie is leeg.');
    const counts = (await db.query('SELECT (SELECT count(*)::int FROM users) AS users, (SELECT count(*)::int FROM plans) AS plans, (SELECT count(*)::int FROM participations) AS participations')).rows[0];
    console.log(JSON.stringify({ operation: 'restore-check', status: 'ok', restoredDatabase: target.name, sha256: metadata.sha256, migrations, counts, rlsTablesChecked: relations.length, note: 'De testdatabase blijft bestaan. Er zijn geen externe berichten of jobs gestart.' }));
    return { migrations, counts, rlsTablesChecked: relations.length };
  } catch (error) {
    if (error instanceof OperationError) throw error;
    throw new OperationError('Herstelcontrole mislukt. Controleer de afzonderlijke testdatabase, rolrechten, PostgreSQL-client en serverlog. Verbindingsgegevens worden niet gelogd.');
  } finally {
    if (locked) await db.query('SELECT pg_advisory_unlock(761204, 1601)').catch(() => {});
    if (connected) await db.end().catch(() => {});
  }
}

if (process.argv[1] && fileURLToPath(import.meta.url) === resolve(process.argv[1])) {
  if (process.argv.length === 3 && process.argv[2] === '--help') {
    console.log('Frendie herstelcontrole\n\nVereist: RESTORE_DATABASE_URL en BACKUP_FILE (.dump + .meta.json).\nOptioneel: PG_RESTORE_BIN.\nBron-/appdatabases uit de omgeving worden aanvullend beschermd.\n\nGebruik: node scripts/restore-check.mjs\nAlleen een andere, lege en ongebruikte database; niets wordt vooraf gewist.');
  } else if (process.argv.length !== 2) { console.error('Gebruik uitsluitend --help of configuratie via omgevingsvariabelen.'); process.exitCode = 1; }
  else restoreCheck().catch(error => { console.error(error instanceof OperationError ? error.message : 'Herstelcontrole mislukt. Controleer de beheerconfiguratie.'); process.exitCode = 1; });
}
