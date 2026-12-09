// HTTP-contract/regressietest; draait na npm ci op het ontwikkelsysteem.
import {test,after,before} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {maakApp} from './index.js';

const previous={DEMO_ACCOUNTS:process.env.DEMO_ACCOUNTS,WORKSPACE_ONLY:process.env.WORKSPACE_ONLY};
process.env.DEMO_ACCOUNTS='1';process.env.WORKSPACE_ONLY='0';
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'cw-v5-api-'));
const app=maakApp({dataDir:dir});
const server=app.listen(0);
const base=`http://127.0.0.1:${server.address().port}/api/workspace`;
const token={};
const roles=['klant','binnendienst','werkvoorbereiding','buitendienst','management'];
async function request(role,uri,{method='GET',body,headers={}}={}){
 const raw=Buffer.isBuffer(body);
 const res=await fetch(base+uri,{method,headers:{...(token[role]?{Authorization:`Bearer ${token[role]}`}:{}) ,...(body&&!raw?{'Content-Type':'application/json'}:{}),...headers},...(body!==undefined?{body:raw?body:JSON.stringify(body)}:{})});
 const value=await res.json().catch(()=>({}));return {status:res.status,value};
}
async function login(role){
 const r=await request(null,'/login',{method:'POST',body:{email:`${role}@demo.clearwork.local`,password:'ClearworkDemo2026!'}});
 assert.equal(r.status,200,`login ${role}`);token[role]=r.value.token;
}
before(async()=>{for(const r of roles)await login(r);});
after(()=>{
  app.locals.sluit();server.close();fs.rmSync(dir,{recursive:true,force:true});
  for(const [key,value] of Object.entries(previous))if(value===undefined)delete process.env[key];else process.env[key]=value;
});

test('demo endpoint blijft beschikbaar en klantaccount is afgeschermd',async()=>{
 const health=await fetch(`http://127.0.0.1:${server.address().port}/api/health`).then(x=>x.json());
 assert.equal(health.versie,'5.0.0');
 const list=await request('klant','/orders');assert.equal(list.status,200);assert.ok(list.value.length>=4);
 assert.equal(list.value.every(x=>x.klant_id==='klant-demo'),true);
 assert.equal(list.value.every(x=>!('risicos' in x)&&!('medewerker_id' in x)),true);
 assert.equal((await request('klant','/assets')).status,403);
 assert.equal((await request('buitendienst','/customers')).status,403);
});

test('werkvoorbereiding -> planning -> LMRA -> werkbon -> afronding',async()=>{
 const tomorrow=new Date();tomorrow.setDate(tomorrow.getDate()+18);const day=tomorrow.toISOString().slice(0,10);
 const orderCreated=await request('klant','/orders',{method:'POST',body:{dienst:'Industriële reiniging',titel:'V5 ketentest',omschrijving:'Controleren van autorisatie en werkbon',locatie:'Testlocatie',datum:day}});
 assert.equal(orderCreated.status,201);const id=orderCreated.value.id;
 const prep=(v)=>request('werkvoorbereiding',`/orders/${id}`);
 let o=(await prep()).value;
 assert.equal((await request('klant',`/orders/${id}/worklog`)).status,403);
 assert.equal((await request('binnendienst',`/orders/${id}/transition`,{method:'POST',body:{versie:o.versie,status:'in_beoordeling'}})).status,200);
 o=(await prep()).value;
 assert.equal((await request('werkvoorbereiding',`/orders/${id}`,{method:'PATCH',body:{versie:o.versie,risicos:'Risico’s handmatig beoordeeld',materialen:'Uitvoering met mobiele unit',werkvergunning:'Vergunning aanwezig in test'}})).status,200);
 o=(await prep()).value;
 assert.equal((await request('werkvoorbereiding',`/orders/${id}/transition`,{method:'POST',body:{versie:o.versie,status:'voorbereid'}})).status,200);
 const team=(await request('binnendienst','/users')).value;assert.ok(team.length>0);
 o=(await prep()).value;
 assert.equal((await request('binnendienst',`/orders/${id}`,{method:'PATCH',body:{versie:o.versie,datum:day,medewerker_id:team[0].id}})).status,200);
 o=(await prep()).value;
 assert.equal((await request('binnendienst',`/orders/${id}/transition`,{method:'POST',body:{versie:o.versie,status:'ingepland'}})).status,200);
 const w=await request('buitendienst',`/orders/${id}/worklog`);assert.equal(w.status,200);
 const incomplete=await request('buitendienst',`/orders/${id}/transition`,{method:'POST',body:{versie:(await prep()).value.versie,status:'in_uitvoering'}});assert.equal(incomplete.status,422);
 assert.equal((await request('buitendienst',`/orders/${id}/worklog`,{method:'PUT',body:{versie:0,lmra:{werkplek:true,pbm:true,risicos:true,vergunning:true},uren:0,uitgevoerd:''}})).status,200);
 o=(await prep()).value;
 assert.equal((await request('buitendienst',`/orders/${id}/transition`,{method:'POST',body:{versie:o.versie,status:'in_uitvoering'}})).status,200);
 assert.equal((await request('buitendienst',`/orders/${id}/worklog`,{method:'PUT',body:{versie:1,lmra:{werkplek:true,pbm:true,risicos:true,vergunning:true},uren:2.5,uitgevoerd:'Reiniging afgerond',materialen:'Perslucht en water'}})).status,200);
 o=(await prep()).value;
 assert.equal((await request('buitendienst',`/orders/${id}/transition`,{method:'POST',body:{versie:o.versie,status:'uitgevoerd'}})).status,200);
 o=(await prep()).value;
 assert.equal((await request('werkvoorbereiding',`/orders/${id}/transition`,{method:'POST',body:{versie:o.versie,status:'gecontroleerd',oplevering:'Voorbeeldcontrole afgerond'}})).status,200);
 o=(await prep()).value;
 assert.equal((await request('binnendienst',`/orders/${id}/transition`,{method:'POST',body:{versie:o.versie,status:'afgesloten'}})).status,200);
 o=(await request('klant',`/orders/${id}`)).value;assert.equal(o.status,'afgesloten');assert.equal('risicos' in o,false);
});

test('dossiers en opmerkingen blijven gebonden aan klant en zichtbaarheid',async()=>{
 const orders=(await request('werkvoorbereiding','/orders')).value;
 const id=orders[0].id;
 const r1=await request('werkvoorbereiding',`/orders/${id}/notes`,{method:'POST',body:{tekst:'Interne werkbespreking',zichtbaar_voor_klant:false}});
 assert.equal(r1.status,201);
 let clientNotes=(await request('klant',`/orders/${id}/notes`)).value;
 assert.equal(clientNotes.some(x=>x.tekst==='Interne werkbespreking'),false);
 assert.equal((await request('werkvoorbereiding',`/orders/${id}/notes`,{method:'POST',body:{tekst:'Planning gedeeld',zichtbaar_voor_klant:true}})).status,201);
 clientNotes=(await request('klant',`/orders/${id}/notes`)).value;
 assert.equal(clientNotes.some(x=>x.tekst==='Planning gedeeld'),true);
 const data=Buffer.from('%PDF-1.6\nV5 testdoc\n');
 const priv=await request('werkvoorbereiding',`/orders/${id}/files`,{method:'POST',body:data,headers:{'Content-Type':'application/pdf','X-Bestandsnaam':'intern.pdf'}});
 assert.equal(priv.status,201);
 const clientFiles=(await request('klant',`/orders/${id}/files`)).value;
 assert.equal(clientFiles.some(x=>x.id===priv.value.id),false);
 const pub=await request('werkvoorbereiding',`/orders/${id}/files?voor_klant=1`,{method:'POST',body:data,headers:{'Content-Type':'application/pdf','X-Bestandsnaam':'klant.pdf'}});
 assert.equal(pub.status,201);
 const latest=(await request('klant',`/orders/${id}/files`)).value;
 assert.equal(latest.some(x=>x.id===pub.value.id),true);
 assert.equal((await request('klant',`/orders/${id}/files/${priv.value.id}`)).status,403);
});
