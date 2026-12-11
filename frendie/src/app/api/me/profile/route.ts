import { apiUser, handler, ok, readJson } from "@/server/api";
import { getOwnProfile, updateProfile } from "@/server/services/profile";

export const GET = handler(async (req) => ok(await getOwnProfile((await apiUser(req)).id)));
export const PATCH = handler(async (req) => {
  const user = await apiUser(req);
  await updateProfile(user.id, await readJson(req));
  return ok();
});
