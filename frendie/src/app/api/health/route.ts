import { connection } from "next/server";
import { getPool } from "@/server/db";
import { assertReady } from "@/server/readiness";
import { ConfigurationError } from "@/server/config";

let lastFailure: string | null = null;

export async function GET() {
  await connection();
  const headers = { "Cache-Control": "no-store" };
  try {
    await assertReady(getPool());
    if (lastFailure) console.info("[health] ready");
    lastFailure = null;
    return Response.json({ status: "ok" }, { headers });
  } catch (error) {
    const reason = error instanceof ConfigurationError ? error.message
      : error instanceof Error && /^readiness_[a-z_]+$/.test(error.message) ? error.message
      : "readiness_database_unavailable";
    // Safe operator diagnostics, once per state change; no raw database errors.
    if (reason !== lastFailure) console.error("[health]", reason);
    lastFailure = reason;
    // Public probes must not expose configuration, credentials or schema details.
    return Response.json({ status: "unavailable" }, { status: 503, headers });
  }
}
