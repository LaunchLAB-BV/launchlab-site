import { apiUser, handler, ok } from "@/server/api";
import { unblockUser } from "@/server/services/safety";

export const DELETE = handler<{ userId: string }>(async (req, ctx) =>
  ok(await unblockUser(await apiUser(req), (await ctx.params).userId)));
