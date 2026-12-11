import { apiUser, handler, ok, readJson } from "@/server/api";
import { updatePreferences } from "@/server/services/profile";

export const PATCH = handler(async (req) => {
  const user = await apiUser(req);
  await updatePreferences(user.id, await readJson(req));
  return ok();
});
