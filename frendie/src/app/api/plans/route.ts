import { apiUser, handler, ok, readJson } from "@/server/api";
import { createPlan, discoverPlans, type DiscoverFilters } from "@/server/services/plans";
import { parseDiscoverParams } from "@/lib/discover-params";
import { getSessionUser } from "@/server/services/auth";
import { SESSION_COOKIE } from "@/server/session";

export const GET = handler(async (req) => {
  const user = await getSessionUser(req.cookies.get(SESSION_COOKIE)?.value);
  const f: DiscoverFilters = parseDiscoverParams(Object.fromEntries(req.nextUrl.searchParams));
  return ok(await discoverPlans(user, f));
});

export const POST = handler(async (req) => {
  const user = await apiUser(req);
  return ok(await createPlan(user, await readJson(req)), 201);
});
