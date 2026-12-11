import "server-only";
import type { NextRequest } from "next/server";

/**
 * Client address for rate limiting. Behind a reverse proxy the trustworthy value is the
 * LAST X-Forwarded-For entry (the one the proxy appended); earlier entries are supplied
 * by the client and can be rotated freely to bypass a limit.
 */
export function clientIp(req: NextRequest): string {
  const forwarded = req.headers.get("x-forwarded-for");
  const last = forwarded?.split(",").map((s) => s.trim()).filter(Boolean).pop();
  return (last || req.headers.get("x-real-ip")?.trim() || "local").slice(0, 64);
}
