import { apiUser,handler,ok,readJson } from "@/server/api";
import { getCircle,renameCircle,leaveCircle } from "@/server/services/circles";
export const GET=handler<{id:string}>(async(req,ctx)=>ok(await getCircle(await apiUser(req),(await ctx.params).id)));
export const PATCH=handler<{id:string}>(async(req,ctx)=>ok(await renameCircle(await apiUser(req),(await ctx.params).id,await readJson(req))));
export const DELETE=handler<{id:string}>(async(req,ctx)=>ok(await leaveCircle(await apiUser(req),(await ctx.params).id)));
