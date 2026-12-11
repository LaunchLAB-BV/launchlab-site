import { apiUser, handler, ok, readJson } from "@/server/api";
import { removeParticipant } from "@/server/services/plans";

export const DELETE = handler<{ id: string; userId: string }>(async (req, ctx) => {
  const { id, userId } = await ctx.params;
  const body = await readJson(req).catch(() => ({}) as Record<string, unknown>);
  return ok(await removeParticipant(await apiUser(req), id, userId, body.reason ? String(body.reason) : undefined));
});
