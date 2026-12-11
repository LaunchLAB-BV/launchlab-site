import { apiUser,handler,ok,readJson } from "@/server/api";
import { confirmParticipation } from "@/server/services/nextlevel";
export const POST=handler<{id:string}>(async(req,ctx)=>ok(await confirmParticipation(await apiUser(req),(await ctx.params).id,await readJson(req))));
