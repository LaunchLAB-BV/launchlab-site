import {handler,apiUser,readJson,ok} from "@/server/api";
import {helpWithPlan,aiAvailable} from "@/server/services/plan-helper";
export const GET=handler(async req=>{await apiUser(req);return ok({aiAvailable:aiAvailable()});});
export const POST=handler(async req=>ok(await helpWithPlan(await apiUser(req),await readJson(req))));
