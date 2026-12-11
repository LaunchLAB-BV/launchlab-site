import { apiUser, handler, ok, readJson } from "@/server/api";
import { submitFeedback } from "@/server/services/feedback";

export const POST = handler<{ id: string }>(async (req, ctx) =>
  ok(await submitFeedback(await apiUser(req), (await ctx.params).id, await readJson(req))));
