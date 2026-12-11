import { spawn } from 'node:child_process';
import { createHash, randomUUID } from 'node:crypto';
import { createReadStream } from 'node:fs';
import { mkdir, open, rm, stat } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

export class OperationError extends Error {}

const databaseName = /^[A-Za-z_][A-Za-z0-9_-]{0,62}$/;
const queryEnvironment = {
  sslmode: 'PGSSLMODE', sslrootcert: 'PGSSLROOTCERT', sslcert: 'PGSSLCERT',
  sslkey: 'PGSSLKEY', sslcrl: 'PGSSLCRL', connect_timeout: 'PGCONNECT_TIMEOUT',
  channel_binding: 'PGCHANNELBINDING', target_session_attrs: 'PGTARGETSESSIONATTRS',
};

/** Parse only explicit TCP PostgreSQL URIs. Never return credentials in an error. */
export function readDatabaseUrl(variable) {
  const value = process.env[variable];
  if (!value) throw new OperationError(`${variable} ontbreekt. Geef de verbinding uitsluitend via de omgeving op.`);
  let uri;
  try { uri = new URL(value); } catch { throw new OperationError(`${variable} is geen geldige PostgreSQL-URI.`); }
  if (!['postgres:', 'postgresql:'].includes(uri.protocol) || !uri.hostname || !uri.username || uri.hash) {
    throw new OperationError(`${variable} moet een expliciete PostgreSQL-URI met host, gebruiker en databasenaam zijn.`);
  }
  let name, user, password;
  try {
    name = decodeURIComponent(uri.pathname.slice(1));
    user = decodeURIComponent(uri.username);
    password = decodeURIComponent(uri.password);
  } catch { throw new OperationError(`${variable} bevat ongeldige URL-encoding.`); }
  if (!databaseName.test(name) || /[\0\r\n]/.test(user + password)) {
    throw new OperationError(`${variable} heeft een ongeldige databasenaam of verbindingsparameter.`);
  }
  const options = {};
  for (const [key, val] of uri.searchParams) {
    if (!Object.hasOwn(queryEnvironment, key) || Object.hasOwn(options, key) || /[\0\r\n]/.test(val)) {
      throw new OperationError(`${variable} bevat een niet-ondersteunde of dubbele verbindingsoptie. Zie docs/OPERATIE.md.`);
    }
    options[key] = val;
  }
  return { uri: value, name, user, password, host: uri.hostname.replace(/^\[|\]$/g, ''), port: uri.port || '5432', options };
}

/** No connection URI or credentials appear in child argv. Remove unrelated app secrets. */
export function postgresEnvironment(connection) {
  const env = { ...process.env };
  for (const key of Object.keys(env)) {
    if (/^PG[A-Z_]*$/.test(key) || /(?:DATABASE_URL|SMTP_|VAPID_|OPENAI_|POSTGRES_)/.test(key)) delete env[key];
  }
  Object.assign(env, {
    PGHOST: connection.host, PGPORT: connection.port, PGDATABASE: connection.name,
    PGUSER: connection.user, PGPASSWORD: connection.password, PGCONNECT_TIMEOUT: '10',
    PGAPPNAME: 'frendie-backup-restore', PG_COLOR: 'never',
  });
  for (const [key, value] of Object.entries(connection.options)) env[queryEnvironment[key]] = value;
  return env;
}

/** Suppress raw client diagnostics: they can contain hosts, usernames or connection secrets. */
export function runPostgres(kind, args, connection, output = 'ignore') {
  const executable = process.env[kind === 'pg_dump' ? 'PG_DUMP_BIN' : 'PG_RESTORE_BIN'] || kind;
  return new Promise((resolveRun, rejectRun) => {
    const child = spawn(executable, args, {
      shell: false, env: postgresEnvironment(connection), stdio: ['ignore', output, 'pipe'],
    });
    child.stderr.on('data', () => {});
    child.once('error', () => rejectRun(new OperationError(`${kind} kon niet starten. Controleer het PostgreSQL 16-clientprogramma en het opgegeven binaire pad.`)));
    child.once('close', (code, signal) => {
      if (code === 0) resolveRun();
      else rejectRun(new OperationError(`${kind} is niet voltooid (${signal ? 'signaal ontvangen' : `exitcode ${code}`}). Controleer toegang, clientversie, schijfruimte en serverlog; verbindingsgegevens worden niet gelogd.`));
    });
  });
}

export async function fileDigest(file) {
  const hash = createHash('sha256');
  for await (const chunk of createReadStream(file)) hash.update(chunk);
  return hash.digest('hex');
}

export async function assertCustomArchive(file) {
  const handle = await open(file, 'r');
  try {
    const header = Buffer.alloc(5);
    const { bytesRead } = await handle.read(header, 0, 5, 0);
    if (bytesRead !== 5 || header.toString('ascii') !== 'PGDMP') {
      throw new OperationError('Het bestand is geen PostgreSQL custom-format-archief.');
    }
  } finally { await handle.close(); }
}

export async function backup() {
  process.umask(0o077);
  const connection = readDatabaseUrl('BACKUP_DATABASE_URL');
  if (connection.user === 'frendie_app') {
    throw new OperationError('Gebruik voor een volledige back-up de afzonderlijke eigenaar/beheerrol, niet frendie_app.');
  }
  const directory = resolve(process.env.BACKUP_DIRECTORY || './backups');
  const timestamp = new Date().toISOString().replaceAll(':', '-');
  const file = resolve(process.env.BACKUP_FILE || `${directory}/frendie-${timestamp}-${randomUUID().slice(0, 8)}.dump`);
  const metadataFile = file + '.meta.json';
  await mkdir(dirname(file), { recursive: true, mode: 0o700 });
  let handle, created = false, metadataCreated = false;
  try {
    // Exclusive creation prevents accidental replacement of an existing backup.
    handle = await open(file, 'wx', 0o600);
    created = true;
    await handle.chmod(0o600);
    await runPostgres('pg_dump', ['--format=custom', '--no-password', '--lock-wait-timeout=30s'], connection, handle.fd);
    await handle.sync();
    await handle.close();
    handle = undefined;
    await assertCustomArchive(file);
    const info = await stat(file);
    const metadata = {
      format: 'frendie-pg-custom-v1', createdAt: new Date().toISOString(),
      sourceDatabase: connection.name, bytes: info.size, sha256: await fileDigest(file),
    };
    const manifest = await open(metadataFile, 'wx', 0o600);
    metadataCreated = true;
    try { await manifest.chmod(0o600); await manifest.writeFile(JSON.stringify(metadata, null, 2) + '\n'); await manifest.sync(); }
    finally { await manifest.close(); }
    console.log(JSON.stringify({ operation: 'backup', status: 'ok', file, metadataFile, bytes: info.size, permissions: '0600' }));
    return { file, metadataFile, metadata };
  } catch (error) {
    if (handle) await handle.close().catch(() => {});
    if (created) await rm(file, { force: true }).catch(() => {});
    if (metadataCreated) await rm(metadataFile, { force: true }).catch(() => {});
    if (error instanceof OperationError) throw error;
    throw new OperationError('Back-up niet gemaakt. Controleer uitvoerpad, toegangsrechten en vrije schijfruimte; bestaande bestanden worden nooit overschreven.');
  }
}

function printHelp() {
  console.log('Frendie databaseback-up\n\nVereist: BACKUP_DATABASE_URL (beheerrol).\nOptioneel: BACKUP_DIRECTORY, BACKUP_FILE, PG_DUMP_BIN.\n\nGebruik: node scripts/backup.mjs\nUitvoer: custom .dump + .meta.json, beide 0600. Geen wachtwoorden in argv of logs.');
}

if (process.argv[1] && fileURLToPath(import.meta.url) === resolve(process.argv[1])) {
  if (process.argv.length === 3 && process.argv[2] === '--help') printHelp();
  else if (process.argv.length !== 2) { console.error('Gebruik uitsluitend --help of configuratie via omgevingsvariabelen.'); process.exitCode = 1; }
  else backup().catch(error => { console.error(error instanceof OperationError ? error.message : 'Back-up mislukt. Controleer de beheerconfiguratie.'); process.exitCode = 1; });
}
