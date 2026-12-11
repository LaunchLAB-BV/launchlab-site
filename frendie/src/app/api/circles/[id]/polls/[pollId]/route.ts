import { apiUser,handler,ok,readJson } from "@/server/api";
import { closeCirclePoll } from "@/server/services/circles";
export const PATCH=handler<{id:string;pollId:string}>(async(req,ctx)=>{const p=await ctx.params;return ok(await closeCirclePoll(await apiUser(req),p.id,p.pollId,await readJson(req)));});
