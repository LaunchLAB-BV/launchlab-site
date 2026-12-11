import {z} from "zod";
import {handler,apiUser,readJson,ok} from "@/server/api";
import {planNotificationPreference} from "@/server/services/notification-preferences";
export const GET=handler<{id:string}>(async(req,{params})=>ok(await planNotificationPreference((await apiUser(req)).id,(await params).id)));
export const PATCH=handler<{id:string}>(async(req,{params})=>{const {muted}=z.object({muted:z.boolean()}).parse(await readJson(req));return ok(await planNotificationPreference((await apiUser(req)).id,(await params).id,muted));});
