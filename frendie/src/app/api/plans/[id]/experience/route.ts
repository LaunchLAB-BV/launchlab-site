import { apiUser,handler,ok,readJson } from "@/server/api";
import { getPlanExperience,updatePlanExperience } from "@/server/services/nextlevel";
export const GET=handler<{id:string}>(async(req,ctx)=>ok(await getPlanExperience(await apiUser(req),(await ctx.params).id)));
export const PATCH=handler<{id:string}>(async(req,ctx)=>ok(await updatePlanExperience(await apiUser(req),(await ctx.params).id,await readJson(req))));
