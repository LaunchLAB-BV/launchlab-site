import {handler,apiUser,ok,readJson} from "@/server/api";
import {reviewAppeal} from "@/server/services/operations";
export const POST=handler<{id:string}>(async(req,{params})=>ok(await reviewAppeal(await apiUser(req),(await params).id,await readJson(req))));
