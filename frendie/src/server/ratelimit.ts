import {createHash} from "node:crypto";
import {getPool} from "./db";
import {AppError} from "./errors";
/** Gedeelde, atomaire vaste vensters. Geen e-mailadressen/IP's in de limiter-tabel. */
export async function rateLimit(key:string,max:number,windowMs:number){
 if(process.env.DISABLE_RATE_LIMIT==="true"&&process.env.NODE_ENV!=="production")return;
 const hash=createHash("sha256").update(key).digest("hex");
 const {rows}=await getPool().query("SELECT consume_rate_limit($1,$2,$3) AS allowed",[hash,max,windowMs]);
 if(!rows[0].allowed)throw new AppError(429,"rate_limited","Je doet dit te vaak achter elkaar. Wacht even en probeer het opnieuw.");
}
