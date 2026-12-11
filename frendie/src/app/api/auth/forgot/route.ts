import { handler, ok, readJson } from "@/server/api";
import { clientIp } from "@/server/client-ip";
import { rateLimit } from "@/server/ratelimit";
import { requestPasswordReset } from "@/server/services/auth";

export const POST = handler(async (req) => {
  const body = await readJson(req);
  await rateLimit(`forgot-ip:${clientIp(req)}`, 20, 3600_000);
  await rateLimit(`forgot:${String(body.email ?? "").trim().toLowerCase()}`, 3, 3600_000);
  await requestPasswordReset(String(body.email ?? ""));
  return ok();
});
