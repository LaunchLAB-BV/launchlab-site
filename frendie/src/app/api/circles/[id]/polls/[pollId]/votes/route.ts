import { apiUser,handler,ok,readJson } from "@/server/api";
import { voteCirclePoll } from "@/server/services/circles";
export const POST=handler<{id:string;pollId:string}>(async(req,ctx)=>{const p=await ctx.params;return ok(await voteCirclePoll(await apiUser(req),p.id,p.pollId,await readJson(req)));});
