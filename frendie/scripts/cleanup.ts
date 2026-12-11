import pg from "pg";
import { runCleanup } from "../src/server/jobs";

async function main() {
  const client = new pg.Client({ connectionString: process.env.MIGRATION_DATABASE_URL });
  await client.connect();
  try {
    const result = await runCleanup(client, {
      chatRetentionDays: Number(process.env.CHAT_RETENTION_DAYS || 30),
      evidenceRetentionDays: Number(process.env.REPORT_EVIDENCE_RETENTION_DAYS || 180),
    });
    console.log(new Date().toISOString(), "opruimtaak:", JSON.stringify(result));
  } finally {
    await client.end();
  }
}
main().catch((e) => { console.error(e); process.exit(1); });
