import { apiUser,handler,ok,readJson } from "@/server/api";
import { createCirclePoll } from "@/server/services/circles";
export const POST=handler<{id:string}>(async(req,ctx)=>ok(await createCirclePoll(await apiUser(req),(await ctx.params).id,await readJson(req)),201));
