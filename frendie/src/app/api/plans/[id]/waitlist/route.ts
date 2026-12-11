import { apiUser,handler,ok } from "@/server/api";
import { joinWaitlist,leaveWaitlist } from "@/server/services/waitlist";
export const POST=handler<{id:string}>(async(req,ctx)=>ok(await joinWaitlist(await apiUser(req),(await ctx.params).id)));
export const DELETE=handler<{id:string}>(async(req,ctx)=>ok(await leaveWaitlist(await apiUser(req),(await ctx.params).id)));
