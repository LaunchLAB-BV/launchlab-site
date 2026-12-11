import { apiUser,handler,ok } from "@/server/api";
import { acceptWaitlistOffer } from "@/server/services/waitlist";
export const POST=handler<{id:string}>(async(req,ctx)=>ok(await acceptWaitlistOffer(await apiUser(req),(await ctx.params).id)));
