import { apiUser, handler, ok, readJson } from "@/server/api";
import { getSessionUser } from "@/server/services/auth";
import { getPlanForViewer, updatePlan } from "@/server/services/plans";
import { SESSION_COOKIE } from "@/server/session";

type P = { id: string };

// Ook zonder login opvraagbaar (deellink); de service bepaalt welke velden zichtbaar zijn.
export const GET = handler<P>(async (req, ctx) => {
  const viewer = await getSessionUser(req.cookies.get(SESSION_COOKIE)?.value);
  return ok(await getPlanForViewer(viewer, (await ctx.params).id));
});

export const PATCH = handler<P>(async (req, ctx) => {
  const user = await apiUser(req);
  return ok(await updatePlan(user, (await ctx.params).id, await readJson(req)));
});
