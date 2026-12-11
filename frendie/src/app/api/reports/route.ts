import { apiUser, handler, ok, readJson } from "@/server/api";
import { createReport, listMyReports } from "@/server/services/safety";

export const GET = handler(async (req) => ok({ reports: await listMyReports(await apiUser(req)) }));
export const POST = handler(async (req) => ok(await createReport(await apiUser(req), await readJson(req)), 201));
