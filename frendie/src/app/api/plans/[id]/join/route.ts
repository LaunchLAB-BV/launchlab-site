import { apiUser, handler, ok } from "@/server/api";
import { joinPlan } from "@/server/services/plans";

export const POST = handler<{ id: string }>(async (req, ctx) => ok(await joinPlan(await apiUser(req), (await ctx.params).id)));
