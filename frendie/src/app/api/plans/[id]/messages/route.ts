import { apiUser, handler, ok, readJson } from "@/server/api";
import { listMessages, postMessage } from "@/server/services/chat";

type P = { id: string };

export const GET = handler<P>(async (req, ctx) => {
  const after = req.nextUrl.searchParams.get("after");
  const before = req.nextUrl.searchParams.get("before");
  const limit = req.nextUrl.searchParams.get("limit");
  return ok(await listMessages(await apiUser(req), (await ctx.params).id, {
    afterId: after === null ? undefined : Number(after),
    beforeId: before === null ? undefined : Number(before),
    limit: limit === null ? undefined : Number(limit),
  }));
});

export const POST = handler<P>(async (req, ctx) => {
  const r = await postMessage(await apiUser(req), (await ctx.params).id, await readJson(req));
  return ok(r, r.duplicate ? 200 : 201);
});
