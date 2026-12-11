import {handler,apiUser,readJson,ok} from "@/server/api";
import {listAppeals,createAppeal} from "@/server/services/operations";
export const GET=handler(async req=>ok(await listAppeals(await apiUser(req))));
export const POST=handler(async req=>ok(await createAppeal(await apiUser(req),await readJson(req)),201));
