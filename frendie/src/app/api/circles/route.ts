import { apiUser,handler,ok,readJson } from "@/server/api";
import { listCircles,createCircle } from "@/server/services/circles";
export const GET=handler(async req=>ok({circles:await listCircles(await apiUser(req))}));
export const POST=handler(async req=>ok(await createCircle(await apiUser(req),await readJson(req)),201));
