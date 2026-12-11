import { apiUser, handler, ok, readJson } from "@/server/api";
import { blockUser, listBlocks } from "@/server/services/safety";

export const GET = handler(async (req) => ok({ blocks: await listBlocks(await apiUser(req)) }));
export const POST = handler(async (req) => {
  const body = await readJson(req);
  return ok(await blockUser(await apiUser(req), String(body.userId ?? "")));
});
