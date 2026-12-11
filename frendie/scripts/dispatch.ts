import { setTimeout as delay } from "node:timers/promises";
import pg from "pg";
import { dispatchNotifications, enqueueReminders, pruneOperationalData } from "../src/server/delivery-jobs";
import { processWaitlists } from "../src/server/services/waitlist";
import { runCleanup } from "../src/server/jobs";
import { config } from "../src/server/config";
import { closePool } from "../src/server/db";

async function main() {
  if (!process.env.MIGRATION_DATABASE_URL) throw new Error("MIGRATION_DATABASE_URL ontbreekt voor de achtergrondtaak");
  const watch = process.argv.includes("--watch");
  const shutdown = new AbortController();
  const stop = () => shutdown.abort();
  process.once("SIGTERM", stop);
  process.once("SIGINT", stop);
  const db = new pg.Client({
    connectionString: process.env.MIGRATION_DATABASE_URL,
    connectionTimeoutMillis: 10000,
    application_name: "frendie-dispatch",
  });
  // Idle connection failures must leave the process for the supervisor to restart.
  db.on("error", () => { process.exitCode = 1; shutdown.abort(); });
  try {
    await db.connect();
    do {
      if (shutdown.signal.aborted) break;
      // A rolling restart can briefly overlap workers. Only one runs a full round.
      const lock = await db.query("SELECT pg_try_advisory_lock(52780042061002::bigint) AS locked");
      if (lock.rows[0].locked) {
        try {
          const id = (await db.query("INSERT INTO job_runs DEFAULT VALUES RETURNING id")).rows[0].id;
          try {
            const counts = {
              cleanup: await runCleanup(db, { chatRetentionDays: config.chatRetentionDays(), evidenceRetentionDays: config.reportEvidenceRetentionDays() }),
              waitlist: await processWaitlists(),
              reminders: await enqueueReminders(db),
              delivery: await dispatchNotifications(db),
            };
            await pruneOperationalData(db);
            await db.query("UPDATE job_runs SET finished_at=now(),status='success',counts=$2 WHERE id=$1", [id, counts]);
            console.log(JSON.stringify({ job: "frendie-dispatch", status: "success", counts }));
          } catch {
            await db.query("UPDATE job_runs SET finished_at=now(),status='failed',error_code='dispatch_failed' WHERE id=$1", [id]);
            console.error(JSON.stringify({ job: "frendie-dispatch", status: "failed" }));
            if (!watch) process.exitCode = 1;
          }
        } finally {
          await db.query("SELECT pg_advisory_unlock(52780042061002::bigint)").catch(() => {});
        }
      } else {
        console.log(JSON.stringify({ job: "frendie-dispatch", status: "skipped", reason: "another_worker_active" }));
      }
      if (!watch || shutdown.signal.aborted) break;
      // SIGTERM wakes an idle worker immediately; an active round is allowed to finish.
      await delay(60000, undefined, { signal: shutdown.signal }).catch((error: unknown) => {
        if (!(error instanceof Error && error.name === "AbortError")) throw error;
      });
    } while (!shutdown.signal.aborted);
  } finally {
    await db.end().catch(() => {});
    await closePool();
    process.removeListener("SIGTERM", stop);
    process.removeListener("SIGINT", stop);
  }
}

main().catch(() => {
  console.error("Achtergrondtaak kon niet starten of voortzetten. Controleer databaseconfiguratie en migraties.");
  process.exitCode = 1;
});
