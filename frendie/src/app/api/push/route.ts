import {handler,apiUser,readJson,ok} from "@/server/api";
import {pushStatus,savePush,deletePush} from "@/server/services/push";
import {z} from "zod";
export const GET=handler(async req=>ok(await pushStatus((await apiUser(req)).id,req.nextUrl.searchParams.get("endpoint"))));
export const POST=handler(async req=>ok(await savePush((await apiUser(req)).id,await readJson(req))));
export const DELETE=handler(async req=>ok(await deletePush((await apiUser(req)).id,z.object({endpoint:z.string()}).parse(await readJson(req)).endpoint)));
