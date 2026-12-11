import { apiUser, handler, ok, readJson } from "@/server/api";
import { completeOnboarding } from "@/server/services/profile";

export const POST = handler(async (req) => {
  const user = await apiUser(req);
  await completeOnboarding(user.id, await readJson(req));
  return ok();
});
