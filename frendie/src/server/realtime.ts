import {EventEmitter} from "node:events";
import {randomUUID} from "node:crypto";
import pg from "pg";
import {afterCommit,getPool} from "./db";

export type PlanEvent={type:"message";messageId:number;senderId:string}|{type:"membership";userId:string}|{type:"plan_updated"}|{type:"resync"}|{type:"blocks_changed";userId:string};
type Wire={origin:string;topic:string;event:PlanEvent|{type:string}};
type State={bus:EventEmitter;origin:string;listener:pg.Client|null;starting:boolean;refs:number;retry:ReturnType<typeof setTimeout>|null};
const g=globalThis as unknown as {__frendieRealtime?:State;__frendieCloseRealtime?:()=>Promise<void>};
const state=g.__frendieRealtime??=( {bus:new EventEmitter().setMaxListeners(0),origin:randomUUID(),listener:null,starting:false,refs:0,retry:null} );
const CHANNEL="frendie_events";
/** LISTEN gebruikt één eigen verbinding; SSE controleert iedere gebeurtenis opnieuw tegen de database. */
async function listen(){
 if(state.listener||state.starting||!state.refs)return;state.starting=true;
 const client=new pg.Client({connectionString:process.env.DATABASE_URL,application_name:"frendie-realtime",connectionTimeoutMillis:5000});
 const retry=()=>{if(state.listener===client)state.listener=null;void client.end().catch(()=>{});if(state.refs&&!state.retry){state.retry=setTimeout(()=>{state.retry=null;void listen();},2000);state.retry.unref();}};
 client.on("error",retry);client.on("end",()=>{if(state.listener===client)retry();});
 client.on("notification",msg=>{try{const wire=JSON.parse(msg.payload??"") as Wire;if(wire.origin===state.origin||!/^((plan|user):[a-f0-9-]{36})$/.test(wire.topic)||typeof wire.event?.type!=="string")return;state.bus.emit(wire.topic,wire.event);}catch{/* alleen geldige signalen */}});
 try{await client.connect();if(!state.refs){await client.end();return;}await client.query(`LISTEN ${CHANNEL}`);state.listener=client;for(const topic of state.bus.eventNames())state.bus.emit(topic,{type:"resync"});}catch{retry();}finally{state.starting=false;}
}
function publish(topic:string,event:Wire["event"]){afterCommit(()=>{state.bus.emit(topic,event);void getPool().query("SELECT pg_notify($1,$2)",[CHANNEL,JSON.stringify({origin:state.origin,topic,event})]).catch(()=>{/* SSE herstelt de stand bij volgende synchronisatie */});});}
function subscribe<T extends Wire["event"]>(topic:string,fn:(event:T)=>void){state.refs++;state.bus.on(topic,fn);void listen();let active=true;return()=>{if(!active)return;active=false;state.bus.off(topic,fn);state.refs--;if(!state.refs)void closeRealtime();};}
export function publishPlan(planId:string,event:PlanEvent){publish(`plan:${planId}`,event);}
export function publishUser(userId:string,event:{type:string}){publish(`user:${userId}`,event);}
export function subscribePlan(planId:string,fn:(e:PlanEvent)=>void){return subscribe(`plan:${planId}`,fn);}
export function subscribeUser(userId:string,fn:(e:{type:string})=>void){return subscribe(`user:${userId}`,fn);}
export async function closeRealtime(){if(state.retry){clearTimeout(state.retry);state.retry=null;}const client=state.listener;state.listener=null;if(client)await client.end().catch(()=>{});}
g.__frendieCloseRealtime=closeRealtime;
