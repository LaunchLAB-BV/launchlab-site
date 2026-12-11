import { handler, ok, readJson } from "@/server/api";
import { verifyEmail } from "@/server/services/auth";

export const POST = handler(async (req) => {
  const body = await readJson(req);
  await verifyEmail(String(body.token ?? ""));
  return ok();
});
