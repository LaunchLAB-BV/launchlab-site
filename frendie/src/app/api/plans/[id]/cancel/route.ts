import { apiUser, handler, ok, readJson } from "@/server/api";
import { cancelPlan } from "@/server/services/plans";

export const POST = handler<{ id: string }>(async (req, ctx) => {
  const user = await apiUser(req);
  const body = await readJson(req);
  return ok(await cancelPlan(user, (await ctx.params).id, body.reason ? String(body.reason) : undefined));
});
