import { apiUser, handler, ok, readJson } from "@/server/api";
import { actOnReport, getReport } from "@/server/services/admin";

type P = { id: string };
export const GET = handler<P>(async (req, ctx) => ok(await getReport(await apiUser(req), (await ctx.params).id)));
export const POST = handler<P>(async (req, ctx) =>
  ok(await actOnReport(await apiUser(req), (await ctx.params).id, await readJson(req))));
