import { apiUser,handler,ok,readJson } from "@/server/api";
import { getAvailability,saveAvailability } from "@/server/services/nextlevel";
export const GET=handler(async req=>ok(await getAvailability((await apiUser(req)).id)));
export const PUT=handler(async req=>ok(await saveAvailability(await apiUser(req),await readJson(req))));
export const PATCH=PUT;
