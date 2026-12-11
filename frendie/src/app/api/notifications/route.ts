import { apiUser, handler, ok, readJson } from "@/server/api";
import { listNotifications, markRead } from "@/server/services/notifications";

export const GET = handler(async (req) => ok({ notifications: await listNotifications((await apiUser(req)).id) }));

export const POST = handler(async (req) => {
  const user = await apiUser(req);
  const body = await readJson(req);
  const ids = body.all === true ? "all" : Array.isArray(body.ids) ? body.ids.map(Number).filter(Number.isSafeInteger) : [];
  await markRead(user.id, ids);
  return ok();
});
