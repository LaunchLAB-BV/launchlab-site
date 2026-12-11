import {handler,apiUser,ok} from "@/server/api";
import {listAppeals} from "@/server/services/operations";
export const GET=handler(async req=>ok(await listAppeals(await apiUser(req),true)));
