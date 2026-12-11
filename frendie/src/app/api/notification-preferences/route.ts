import {handler,apiUser,readJson,ok} from "@/server/api";
import {getNotificationPreferences,setNotificationPreferences} from "@/server/services/notification-preferences";
export const GET=handler(async req=>ok(await getNotificationPreferences((await apiUser(req)).id)));
export const PATCH=handler(async req=>ok(await setNotificationPreferences((await apiUser(req)).id,await readJson(req))));
