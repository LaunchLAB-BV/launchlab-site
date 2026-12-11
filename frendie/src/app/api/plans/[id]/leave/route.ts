import { apiUser, handler, ok } from "@/server/api";
import { leavePlan } from "@/server/services/plans";

export const POST = handler<{ id: string }>(async (req, ctx) => ok(await leavePlan(await apiUser(req), (await ctx.params).id)));
