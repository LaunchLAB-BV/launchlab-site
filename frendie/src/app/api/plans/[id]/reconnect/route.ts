import { apiUser,handler,ok,readJson } from "@/server/api";
import { reconnectAfterPlan } from "@/server/services/nextlevel";
export const POST=handler<{id:string}>(async(req,ctx)=>ok(await reconnectAfterPlan(await apiUser(req),(await ctx.params).id,await readJson(req))));
