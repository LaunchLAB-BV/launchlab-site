import { AsyncLocalStorage } from "node:async_hooks";
import pg from "pg";

// Eén pool per proces (ook bij hot reload in ontwikkeling).
const g = globalThis as unknown as { __frendiePool?: pg.Pool };

export function getPool(): pg.Pool {
  if (!g.__frendiePool) {
    if (!process.env.DATABASE_URL) throw new Error("DATABASE_URL ontbreekt (zie .env.example)");
    g.__frendiePool = new pg.Pool({ connectionString: process.env.DATABASE_URL, max: 10, connectionTimeoutMillis:5000, statement_timeout:10000, query_timeout:12000 });
    g.__frendiePool.on("error", () => console.error("[db] Een inactieve databaseverbinding is weggevallen."));
  }
  return g.__frendiePool;
}

export type Db = pg.PoolClient;

/**
 * Acties die pas na een geslaagde COMMIT mogen draaien (bv. realtime-events).
 * Zo ziet een luisteraar die de database opnieuw controleert altijd de vastgelegde stand.
 */
const afterCommitStore = new AsyncLocalStorage<(() => void)[]>();

export function afterCommit(fn: () => void) {
  const queue = afterCommitStore.getStore();
  if (queue) queue.push(fn);
  else fn();
}

/**
 * Voert fn uit in één transactie, met app.user_id gezet voor Row Level Security.
 * Gebruik dit voor ALLE queries uit de app, zodat RLS-beleid altijd de juiste gebruiker ziet.
 */
export async function tx<T>(userId: string | null, fn: (db: Db) => Promise<T>): Promise<T> {
  const client = await getPool().connect();
  const queue: (() => void)[] = [];
  try {
    await client.query("BEGIN");
    await client.query("SELECT set_config('app.user_id', $1, true)", [userId ?? ""]);
    const result = await afterCommitStore.run(queue, () => fn(client));
    await client.query("COMMIT");
    for (const job of queue) {
      try { job(); } catch { /* realtime is best-effort */ }
    }
    return result;
  } catch (e) {
    await client.query("ROLLBACK").catch(() => {});
    throw e;
  } finally {
    client.release();
  }
}

export async function closePool() {
  await (globalThis as unknown as { __frendieCloseRealtime?: () => Promise<void> }).__frendieCloseRealtime?.();
  if (g.__frendiePool) {
    await g.__frendiePool.end();
    g.__frendiePool = undefined;
  }
}
