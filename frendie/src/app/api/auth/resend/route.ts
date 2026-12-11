import { apiUser, handler, ok } from "@/server/api";
import { rateLimit } from "@/server/ratelimit";
import { resendVerification } from "@/server/services/auth";

export const POST = handler(async (req) => {
  const user = await apiUser(req);
  await rateLimit(`resend:${user.id}`, 3, 3600_000);
  return ok(await resendVerification(user.id));
});
