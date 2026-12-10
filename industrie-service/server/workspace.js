import { DatabaseSync } from 'node:sqlite';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import express from 'express';
import {FLOW, magOvergang, magOpdrachtLezen} from './workflow.js';
import {LMRA_VRAGEN, geldigeDatum, lmraVolledig, conflicts, klantZichtbaar} from './workspace-domain.js';
import {KLANTEN_SEED} from '../src/klanten.js';

export const COOKIE='cw_sessie';
export function leesCookie(req,naam=COOKIE){
  for(const deel of String(req.headers.cookie||'').split(';')){
    const i=deel.indexOf('=');if(i<0)continue;
    if(deel.slice(0,i).trim()===naam)return decodeURIComponent(deel.slice(i+1).trim());
  }
  return '';
}
function cookieHeader(req,waarde,maxAge){
  const secure=req.secure||req.headers['x-forwarded-proto']==='https';
  return `${COOKIE}=${encodeURIComponent(waarde)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAge}${secure?'; Secure':''}`;
}

export const ROLES=['werkvoorbereiding','binnendienst','buitendienst','klant','management'];
const SERVICES=['Industriële reiniging','Hogedrukreiniging','Vacuümtechniek','Filtertechniek','Vuurvastwerk','(De)montage','Grondverzet','Terreinonderhoud','Winterdienst','Veegwerk','Machineverhuur','Overige industriële diensten'];
const safe=(v,n=255)=>String(v??'').trim().slice(0,n);
const now=()=>new Date().toISOString();
const hash=(v,salt)=>crypto.scryptSync(v,salt,64).toString('hex');
const hashToken=(v)=>crypto.createHash('sha256').update(v).digest('hex');
export {hash as hashWachtwoord};
const fail=(res,status,fout)=>res.status(status).json({fout});
const boolean=(v)=>v===true||v===1||v==='true';
const CUSTOMER_PRIVATE=['risicos','materialen','werkvergunning','medewerker_id','uitvoering','werk_start','werk_einde'];
function publicOrder(o){const out={...o};for(const k of CUSTOMER_PRIVATE)delete out[k];return out;}
function verifyMime(mime,b){
  if(!Buffer.isBuffer(b)||b.length<8||b.length>10*1024*1024)return false;
  if(mime==='application/pdf')return b.subarray(0,5).toString()==='%PDF-';
  if(mime==='image/jpeg')return b[0]===0xff&&b[1]===0xd8;
  if(mime==='image/png')return b.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10]));
  if(mime==='image/webp')return b.subarray(0,4).toString()==='RIFF'&&b.subarray(8,12).toString()==='WEBP';
  return false;
}
const EXT={'application/pdf':'.pdf','image/jpeg':'.jpg','image/png':'.png','image/webp':'.webp'};

export function workspaceRouter({dataDir,demoAccounts=process.env.DEMO_ACCOUNTS==='1',bootstrapPassword=process.env.WORKSPACE_ADMIN_PASSWORD}={}){
  fs.mkdirSync(dataDir,{recursive:true});
  const db=new DatabaseSync(path.join(dataDir,'workspace.db'));
  db.exec(`PRAGMA journal_mode=WAL;
  CREATE TABLE IF NOT EXISTS gebruikers(id TEXT PRIMARY KEY,naam TEXT NOT NULL,email TEXT NOT NULL UNIQUE,rol TEXT NOT NULL,klant_id TEXT,salt TEXT NOT NULL,hash TEXT NOT NULL,actief INTEGER NOT NULL DEFAULT 1);
  CREATE TABLE IF NOT EXISTS sessies(token_hash TEXT PRIMARY KEY,gebruiker_id TEXT NOT NULL,vervalt TEXT NOT NULL);
  CREATE TABLE IF NOT EXISTS opdrachten(id TEXT PRIMARY KEY,klant_id TEXT NOT NULL,klant_naam TEXT NOT NULL,dienst TEXT NOT NULL,titel TEXT NOT NULL,locatie TEXT,omschrijving TEXT,status TEXT NOT NULL,datum TEXT,medewerker_id TEXT,werkvergunning TEXT,risicos TEXT,materialen TEXT,uitvoering TEXT,oplevering TEXT,created_at TEXT NOT NULL,updated_at TEXT NOT NULL,versie INTEGER NOT NULL DEFAULT 1);
  CREATE TABLE IF NOT EXISTS audit(id INTEGER PRIMARY KEY AUTOINCREMENT,tijd TEXT NOT NULL,gebruiker_id TEXT NOT NULL,actie TEXT NOT NULL,opdracht_id TEXT,details TEXT);
  CREATE TABLE IF NOT EXISTS klanten(id TEXT PRIMARY KEY,naam TEXT NOT NULL,contact TEXT,created_at TEXT NOT NULL);
  CREATE TABLE IF NOT EXISTS middelen(id TEXT PRIMARY KEY,code TEXT NOT NULL,naam TEXT NOT NULL,soort TEXT NOT NULL,keuring_tot TEXT,status TEXT NOT NULL DEFAULT 'beschikbaar',opmerking TEXT,actief INTEGER NOT NULL DEFAULT 1,created_at TEXT NOT NULL,updated_at TEXT NOT NULL);
  CREATE TABLE IF NOT EXISTS opdracht_middelen(opdracht_id TEXT NOT NULL,middel_id TEXT NOT NULL,PRIMARY KEY(opdracht_id,middel_id));
  CREATE TABLE IF NOT EXISTS werkbonnen(opdracht_id TEXT PRIMARY KEY,medewerker_id TEXT NOT NULL,lmra_json TEXT NOT NULL DEFAULT '{}',werk_start TEXT,werk_einde TEXT,uren REAL NOT NULL DEFAULT 0,uitgevoerd TEXT,materialen TEXT,afwijkingen TEXT,updated_at TEXT NOT NULL,versie INTEGER NOT NULL DEFAULT 1);
  CREATE TABLE IF NOT EXISTS bestanden(id TEXT PRIMARY KEY,opdracht_id TEXT NOT NULL,gebruiker_id TEXT NOT NULL,naam TEXT NOT NULL,mime TEXT NOT NULL,data BLOB NOT NULL,zichtbaar_voor_klant INTEGER NOT NULL DEFAULT 0,tijd TEXT NOT NULL);
  CREATE TABLE IF NOT EXISTS opmerkingen(id TEXT PRIMARY KEY,opdracht_id TEXT NOT NULL,gebruiker_id TEXT NOT NULL,naam TEXT NOT NULL,tekst TEXT NOT NULL,zichtbaar_voor_klant INTEGER NOT NULL DEFAULT 0,tijd TEXT NOT NULL);
  CREATE INDEX IF NOT EXISTS idx_order_customer ON opdrachten(klant_id);
  CREATE INDEX IF NOT EXISTS idx_order_worker ON opdrachten(medewerker_id);
  CREATE INDEX IF NOT EXISTS idx_audit_order ON audit(opdracht_id);
  CREATE INDEX IF NOT EXISTS idx_files_order ON bestanden(opdracht_id);
  CREATE INDEX IF NOT EXISTS idx_notes_order ON opmerkingen(opdracht_id);`);
  const q=(sql,...p)=>db.prepare(sql).get(...p), all=(sql,...p)=>db.prepare(sql).all(...p), run=(sql,...p)=>db.prepare(sql).run(...p);
  const audit=(u,action,id,details='')=>run('INSERT INTO audit(tijd,gebruiker_id,actie,opdracht_id,details) VALUES(?,?,?,?,?)',now(),u,action,id,details);
  function insertUser({naam,email,rol,klantId,password}){
    const id=crypto.randomUUID(),salt=crypto.randomBytes(16).toString('hex');
    run('INSERT INTO gebruikers(id,naam,email,rol,klant_id,salt,hash) VALUES(?,?,?,?,?,?,?)',id,safe(naam),safe(email).toLowerCase(),rol,klantId||null,salt,hash(password,salt));return id;
  }
  if(bootstrapPassword && !q('SELECT id FROM gebruikers LIMIT 1')){
    if(bootstrapPassword.length<12)throw new Error('WORKSPACE_ADMIN_PASSWORD moet minimaal 12 tekens bevatten');
    insertUser({naam:'Platformbeheer',email:process.env.WORKSPACE_ADMIN_EMAIL||'beheer@industrie-service.local',rol:'management',password:bootstrapPassword});
  }
  if(demoAccounts){
    const pwd=process.env.DEMO_PASSWORD||'ClearworkDemo2026!';
    // Klantenbestand (fictieve demo-bedrijven) aanvullen zodat klantaccounts een geldige klantcode hebben.
    for(const k of KLANTEN_SEED)if(!q('SELECT id FROM klanten WHERE id=?',k.id))run('INSERT INTO klanten(id,naam,contact,created_at) VALUES(?,?,?,?)',k.id,k.naam,k.contacten?.[0]?.naam||'',now());
    const accounts=[['werkvoorbereiding','W. Voorbereider','werkvoorbereiding',null],['binnendienst','B. Planner','binnendienst',null],['buitendienst','M. de Boer','buitendienst',null],['klant','J. Veldkamp (NoordChem)','klant','noordchem'],['management','Directie Industrie Service','management',null],
      ...KLANTEN_SEED.filter(k=>k.id!=='noordchem').map(k=>[`klant.${k.id}`,`${k.contacten?.[0]?.naam||'Contact'} (${k.naam.replace(/ B\.V\.$/,'')})`,'klant',k.id])];
    for(const [prefix,naam,rol,klantId] of accounts){
      const email=`${prefix}@demo.clearwork.local`;
      const bestaand=q('SELECT id FROM gebruikers WHERE email=?',email);
      if(!bestaand)insertUser({naam,email,rol,klantId,password:pwd});
      else{
        // Demo-accounts (alleen @demo.clearwork.local) bij elke start gelijktrekken: zo werken ze ook na een
        // upgrade vanaf v5 of na een gewijzigd DEMO_PASSWORD, en zijn ze aan het juiste demobedrijf gekoppeld.
        const salt=crypto.randomBytes(16).toString('hex');
        run('UPDATE gebruikers SET naam=?,rol=?,klant_id=?,salt=?,hash=?,actief=1 WHERE id=?',naam,rol,klantId||null,salt,hash(pwd,salt),bestaand.id);
      }
    }
  }
  // Alleen bij een reeds aanwezige lokale demo-gebruiker, nooit in een bestaande productieaccount.
  const demoUserExists=Boolean(q("SELECT id FROM gebruikers WHERE email='klant@demo.clearwork.local'"));
  if(demoAccounts && demoUserExists && !q('SELECT id FROM opdrachten LIMIT 1')){
    const demoDate=(offset)=>{const d=new Date();d.setUTCDate(d.getUTCDate()+offset);return d.toISOString().slice(0,10)};
    const worker=q("SELECT id FROM gebruikers WHERE rol='buitendienst' LIMIT 1");
    const examples=[
      ['Industriële reiniging','Tankreiniging bij onderhoudsstop','in_beoordeling',2,'Proceslocatie A',null],
      ['Filtertechniek','Filterwissel stofafzuiging','voorbereid',4,'Productiehal B',null],
      ['Terreinonderhoud','Onderhoud fabrieksterrein','ingepland',1,'Bedrijfsterrein C',worker?.id],
      ['Hogedrukreiniging','Reinigen warmtewisselaar','aangevraagd',7,'Installatie D',null],
    ];
    for(const [dienst,titel,status,offset,locatie,workerId] of examples){
      const id=crypto.randomUUID(),t=now();
      run('INSERT INTO opdrachten(id,klant_id,klant_naam,dienst,titel,locatie,omschrijving,status,datum,medewerker_id,risicos,materialen,werkvergunning,created_at,updated_at) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)',id,'noordchem','NoordChem B.V.',dienst,titel,locatie,`Demonstratieopdracht: ${titel}. Fictieve klant, geen echte klantgegevens.`,status,demoDate(offset),workerId,status==='voorbereid'?'Risicoanalyse vereist in de praktijk; demo-inhoud':'',status==='voorbereid'?'Materieel nog te valideren':'',status==='voorbereid'?'Nog fysiek vrijgeven':'',t,t);
    }
  }
  if(demoAccounts&&demoUserExists&&!q('SELECT id FROM middelen LIMIT 1')){
    for(const [code,naam,soort,dagen,status] of [['IS-101','Vacuümwagen 101','Vacuümwagen',180,'beschikbaar'],['IS-204','Hogedrukunit 204','Hogedrukunit',60,'beschikbaar'],['IS-311','Minikraan 311','Grondverzet',-5,'beschikbaar'],['IS-430','Veegmachine 430','Veegmachine',120,'onderhoud']]){
      const d=new Date();d.setUTCDate(d.getUTCDate()+dagen);const t=now();run('INSERT INTO middelen(id,code,naam,soort,keuring_tot,status,created_at,updated_at) VALUES(?,?,?,?,?,?,?,?)',crypto.randomUUID(),code,naam,soort,d.toISOString().slice(0,10),status,t,t);
    }
  }
  const router=express.Router();
  router.use(express.json({limit:'100kb'}));
  const limit=new Map();
  function userView(u){return {id:u.id,naam:u.naam,email:u.email,rol:u.rol,klantId:u.klant_id};}
  function sessieGebruiker(req){
    const token=/^Bearer (.+)$/.exec(req.headers.authorization||'')?.[1]||leesCookie(req);
    if(!token)return null;
    const u=q('SELECT g.* FROM sessies s JOIN gebruikers g ON g.id=s.gebruiker_id WHERE s.token_hash=? AND s.vervalt>? AND g.actief=1',hashToken(token),now());
    return u?{user:u,token}:null;
  }
  router.sessieGebruiker=sessieGebruiker;
  router.gebruikerView=userView;
  /** Houd de V5-klanttabel in lijn met het klantenbestand (fabriekspaspoorten). */
  router.syncKlanten=(lijst)=>{
    if(!Array.isArray(lijst))return;
    for(const k of lijst){
      const id=safe(k?.id,70);if(!id||!/^[a-zA-Z0-9_-]+$/.test(id)||!safe(k.naam))continue;
      const contact=safe(k.contacten?.[0]?.naam);
      if(q('SELECT id FROM klanten WHERE id=?',id))run('UPDATE klanten SET naam=?,contact=? WHERE id=?',safe(k.naam),contact,id);
      else run('INSERT INTO klanten(id,naam,contact,created_at) VALUES(?,?,?,?)',id,safe(k.naam),contact,now());
    }
  };
  router.get('/public',(_req,res)=>res.json({demoAccounts,demo:demoAccounts?all("SELECT naam,email,rol,klant_id FROM gebruikers WHERE actief=1 AND email LIKE '%@demo.clearwork.local' ORDER BY rol,naam"):[],wachtwoordHint:demoAccounts&&!process.env.DEMO_PASSWORD?'ClearworkDemo2026!':null}));
  // Sessiecheck zonder 401: de frontend gebruikt dit om te bepalen of het inlogscherm nodig is.
  router.get('/sessie',(req,res)=>{const s=sessieGebruiker(req);res.json({user:s?{...userView(s.user),klantNaam:s.user.klant_id?q('SELECT naam FROM klanten WHERE id=?',s.user.klant_id)?.naam||null:null}:null});});
  router.post('/login',(req,res)=>{
    // Begrens per IP-adres én e-mailadres: achter een proxy delen bezoekers soms één adres.
    const ip=(req.ip||'unknown')+'|'+safe(req.body?.email).toLowerCase();let limiter=limit.get(ip)||{count:0,since:Date.now()};
    if(Date.now()-limiter.since>15*60*1000){limiter={count:0,since:Date.now()};limit.delete(ip);}
    if(limiter.count>=15)return fail(res,429,'Te veel inlogpogingen; probeer later opnieuw');
    const email=safe(req.body?.email).toLowerCase(),pw=String(req.body?.password||'');
    const u=q('SELECT * FROM gebruikers WHERE email=? AND actief=1',email);
    const actual=hash(pw,u?.salt||'00000000000000000000000000000000');
    const expected=u?.hash||'0'.repeat(128);
    if(!u||!crypto.timingSafeEqual(Buffer.from(actual,'hex'),Buffer.from(expected,'hex'))){limiter.count++;limit.set(ip,limiter);return fail(res,401,'Inloggegevens ongeldig');}
    limit.delete(ip);const token=crypto.randomBytes(32).toString('base64url'),vervalt=new Date(Date.now()+8*3600e3).toISOString();
    run('INSERT INTO sessies(token_hash,gebruiker_id,vervalt) VALUES(?,?,?)',hashToken(token),u.id,vervalt);
    audit(u.id,'LOGIN',null);res.set('Set-Cookie',cookieHeader(req,token,8*3600));return res.json({token,user:userView(u),vervalt});
  });
  router.use((req,res,next)=>{
    const hasToken=/^Bearer (.+)$/.test(req.headers.authorization||'')||Boolean(leesCookie(req));
    if(!hasToken)return fail(res,401,'Inloggen vereist');
    const s=sessieGebruiker(req);
    if(!s)return fail(res,401,'Sessie verlopen');req.user=s.user;req.token=s.token;next();
  });
  const roles=(...allowed)=>(req,res,next)=>allowed.includes(req.user.rol)?next():fail(res,403,'Geen toegang voor deze rol');
  function access(req,o){return magOpdrachtLezen(req.user.rol,req.user.id,req.user.klant_id,o);}
  function getOrder(req,res){
    const o=q('SELECT * FROM opdrachten WHERE id=?',req.params.id);
    if(!o){fail(res,404,'Opdracht niet gevonden');return null;}
    if(!access(req,o)){fail(res,403,'Geen toegang tot deze opdracht');return null;}
    return o;
  }
  const selectedAssets=(id)=>all('SELECT m.* FROM opdracht_middelen om JOIN middelen m ON m.id=om.middel_id WHERE om.opdracht_id=? ORDER BY m.code',id);
  function listPlanning(){
    const active=all("SELECT id,datum,medewerker_id,status FROM opdrachten WHERE status IN ('ingepland','in_uitvoering')");
    return active.map(o=>({...o,asset_ids:all('SELECT middel_id FROM opdracht_middelen WHERE opdracht_id=?',o.id).map(x=>x.middel_id)}));
  }
  function checkPlanning(o,datum,medewerker,assetIds){return conflicts(o.id,datum,medewerker,listPlanning(),all('SELECT * FROM middelen'),assetIds);}
  router.post('/logout',(req,res)=>{run('DELETE FROM sessies WHERE token_hash=?',hashToken(req.token));res.set('Set-Cookie',cookieHeader(req,'',0));res.json({ok:true});});
  router.get('/me',(req,res)=>res.json({user:{...userView(req.user),klantNaam:req.user.klant_id?q('SELECT naam FROM klanten WHERE id=?',req.user.klant_id)?.naam||null:null}}));
  router.get('/features',(req,res)=>res.json({version:'6.0',legacyDemoEnabled:process.env.WORKSPACE_ONLY!=='1',demoAccounts,modules:['planning','middelen','werkbonnen','dossiers','notities','rapportage']}));
  router.get('/services',(_req,res)=>res.json(SERVICES));
  router.get('/users',roles('binnendienst','werkvoorbereiding','management'),(_req,res)=>res.json(all("SELECT id,naam,rol,klant_id FROM gebruikers WHERE actief=1 AND rol='buitendienst' ORDER BY naam")));
  router.get('/team',roles('binnendienst','werkvoorbereiding','management'),(_req,res)=>res.json(all("SELECT id,naam,email,rol,klant_id FROM gebruikers WHERE actief=1 ORDER BY rol,naam")));
  router.post('/users',roles('management'),(req,res)=>{
    const {naam,email,rol,klantId,password}=req.body||{};
    if(!safe(naam)||!/^\S+@\S+\.\S+$/.test(safe(email))||!ROLES.includes(rol)||String(password||'').length<12)return fail(res,400,'Vul naam, geldig e-mailadres, rol en een wachtwoord van minimaal 12 tekens in');
    if(rol==='klant'&&(!safe(klantId)||!q('SELECT id FROM klanten WHERE id=?',safe(klantId))))return fail(res,400,'Klantaccount vereist een bestaande klantcode');
    if(q('SELECT id FROM gebruikers WHERE email=?',safe(email).toLowerCase()))return fail(res,409,'E-mail bestaat al');
    const id=insertUser({naam,email,rol,klantId,password});audit(req.user.id,'USER_CREATED',null,`rol=${rol};id=${id}`);res.status(201).json({id});
  });
  router.post('/users/:id/password',roles('management'),(req,res)=>{
    const u=q('SELECT id,email FROM gebruikers WHERE id=?',req.params.id);if(!u)return fail(res,404,'Gebruiker niet gevonden');
    const password=String(req.body?.password||'');if(password.length<12)return fail(res,400,'Wachtwoord moet minimaal 12 tekens bevatten');
    const salt=crypto.randomBytes(16).toString('hex');run('UPDATE gebruikers SET salt=?,hash=? WHERE id=?',salt,hash(password,salt),u.id);
    run('DELETE FROM sessies WHERE gebruiker_id=?',u.id);audit(req.user.id,'USER_PASSWORD_RESET',null,`id=${u.id}`);res.json({ok:true});
  });
  router.get('/customers',roles('binnendienst','werkvoorbereiding','management'),(_req,res)=>res.json(all('SELECT * FROM klanten ORDER BY naam')));
  router.post('/customers',roles('binnendienst','management'),(req,res)=>{
    const naam=safe(req.body?.naam),id=safe(req.body?.id,70),contact=safe(req.body?.contact);
    if(!naam||!id||!/^[a-zA-Z0-9_-]+$/.test(id))return fail(res,400,'Geef een klantnaam en geldige klantcode op (letters/cijfers/liggend streepje)');
    if(q('SELECT id FROM klanten WHERE id=?',id))return fail(res,409,'Klantcode bestaat al');
    run('INSERT INTO klanten(id,naam,contact,created_at) VALUES(?,?,?,?)',id,naam,contact,now());audit(req.user.id,'CUSTOMER_CREATED',null,id);res.status(201).json({id,naam});
  });
  router.get('/assets',roles('binnendienst','werkvoorbereiding','buitendienst','management'),(_req,res)=>res.json(all('SELECT id,code,naam,soort,keuring_tot,status,opmerking,actief FROM middelen ORDER BY code')));
  router.post('/assets',roles('binnendienst','management'),(req,res)=>{
    const b=req.body||{},code=safe(b.code,50),naam=safe(b.naam),soort=safe(b.soort);
    if(!code||!naam||!soort||!['beschikbaar','onderhoud','verhuurd','buiten_dienst'].includes(b.status||'beschikbaar'))return fail(res,400,'Code, naam, soort of status is ongeldig');
    if(b.keuring_tot&&!geldigeDatum(b.keuring_tot))return fail(res,400,'Keuringdatum is ongeldig');
    const id=crypto.randomUUID(),t=now();run('INSERT INTO middelen(id,code,naam,soort,keuring_tot,status,opmerking,created_at,updated_at) VALUES(?,?,?,?,?,?,?,?,?)',id,code,naam,soort,b.keuring_tot||null,b.status||'beschikbaar',safe(b.opmerking,2000),t,t);audit(req.user.id,'ASSET_CREATED',null,code);res.status(201).json({id});
  });
  router.patch('/assets/:id',roles('binnendienst','management'),(req,res)=>{
    if(!q('SELECT id FROM middelen WHERE id=?',req.params.id))return fail(res,404,'Materieel onbekend');
    const allow=['naam','soort','keuring_tot','status','opmerking','actief'];
    const changes=Object.entries(req.body||{}).filter(([key])=>allow.includes(key));
    if(!changes.length)return fail(res,400,'Geen wijzigingen');
    if(changes.some(([k,v])=>k==='keuring_tot'&&v&&!geldigeDatum(v)))return fail(res,400,'Keuringdatum is ongeldig');
    if(changes.some(([k,v])=>k==='status'&&!['beschikbaar','onderhoud','verhuurd','buiten_dienst'].includes(v)))return fail(res,400,'Materieelstatus ongeldig');
    const keys=changes.map(([key])=>`${key}=?`).join(',');
    run(`UPDATE middelen SET ${keys},updated_at=? WHERE id=?`,...changes.map(([k,v])=>k==='actief'?(boolean(v)?1:0):safe(v,k==='opmerking'?2000:255)),now(),req.params.id);
    audit(req.user.id,'ASSET_UPDATED',null,req.params.id);res.json(q('SELECT * FROM middelen WHERE id=?',req.params.id));
  });
  router.get('/orders',(req,res)=>{
    const u=req.user;let list;
    if(u.rol==='klant')list=all('SELECT * FROM opdrachten WHERE klant_id=? ORDER BY created_at DESC',u.klant_id).map(publicOrder);
    else if(u.rol==='buitendienst')list=all('SELECT * FROM opdrachten WHERE medewerker_id=? ORDER BY created_at DESC',u.id);
    else list=all('SELECT * FROM opdrachten ORDER BY created_at DESC');
    res.json(list);
  });
  router.get('/orders/:id',(req,res)=>{const o=getOrder(req,res);if(o)res.json(req.user.rol==='klant'?publicOrder(o):o);});
  router.post('/orders',roles('klant','binnendienst','werkvoorbereiding'),(req,res)=>{
    const b=req.body||{};
    if(!SERVICES.includes(b.dienst)||!safe(b.titel)||!safe(b.omschrijving))return fail(res,400,'Vul dienst, titel en omschrijving in');
    const klantId=req.user.rol==='klant'?req.user.klant_id:safe(b.klantId,70);
    if(!klantId)return fail(res,400,'Klant-ID ontbreekt');
    if(req.user.rol!=='klant'&&!q('SELECT id FROM klanten WHERE id=?',klantId))return fail(res,400,'Onbekende klantcode, voeg de klant eerst toe');
    const klantNaam=req.user.rol==='klant'?(q('SELECT naam FROM klanten WHERE id=?',klantId)?.naam||safe(b.klantNaam)||'Klant'):(q('SELECT naam FROM klanten WHERE id=?',klantId)?.naam||safe(b.klantNaam));
    if(b.datum&&!geldigeDatum(b.datum))return fail(res,400,'Voorkeursdatum is ongeldig');
    const id=crypto.randomUUID(),t=now();
    run('INSERT INTO opdrachten(id,klant_id,klant_naam,dienst,titel,locatie,omschrijving,status,datum,created_at,updated_at) VALUES(?,?,?,?,?,?,?,?,?,?,?)',id,klantId,klantNaam,b.dienst,safe(b.titel),safe(b.locatie),safe(b.omschrijving,5000),'aangevraagd',b.datum||null,t,t);
    audit(req.user.id,'ORDER_CREATED',id,b.dienst);res.status(201).json({id,status:'aangevraagd'});
  });
  router.patch('/orders/:id',roles('werkvoorbereiding','binnendienst','management'),(req,res)=>{
    const o=getOrder(req,res);if(!o)return;
    if(Number(req.body?.versie)!==o.versie)return fail(res,409,'Opdracht is gewijzigd door een andere gebruiker. Vernieuw de gegevens.');
    const allow=req.user.rol==='werkvoorbereiding'?['risicos','materialen','werkvergunning','omschrijving']:req.user.rol==='binnendienst'?['datum','medewerker_id','locatie','klant_naam']:[];
    const changes=Object.entries(req.body||{}).filter(([k])=>allow.includes(k));if(!changes.length)return fail(res,400,'Geen toegestane wijzigingen');
    if(changes.some(([k,v])=>k==='datum'&&v&&!geldigeDatum(v)))return fail(res,400,'Uitvoeringsdatum ongeldig');
    if(changes.some(([k,v])=>k==='medewerker_id'&&v&&!q("SELECT id FROM gebruikers WHERE id=? AND rol='buitendienst' AND actief=1",v)))return fail(res,400,'Onbekende uitvoerende medewerker');
    const date=String(changes.find(([k])=>k==='datum')?.[1]??o.datum??'');
    const worker=String(changes.find(([k])=>k==='medewerker_id')?.[1]??o.medewerker_id??'');
    if(['ingepland','in_uitvoering'].includes(o.status)){
      const errors=checkPlanning(o,date,worker,selectedAssets(o.id).map(x=>x.id));
      if(errors.length)return fail(res,409,errors.join('. '));
    }
    const fields=changes.map(([k])=>`${k}=?`).join(',');
    const result=run(`UPDATE opdrachten SET ${fields},updated_at=?,versie=versie+1 WHERE id=? AND versie=?`,...changes.map(([k,v])=>safe(v,k==='omschrijving'?5000:2000)),now(),o.id,o.versie);
    if(!result.changes)return fail(res,409,'Conflicterende wijziging');audit(req.user.id,'ORDER_UPDATED',o.id,changes.map(([k])=>k).join(','));res.json(q('SELECT * FROM opdrachten WHERE id=?',o.id));
  });
  router.get('/orders/:id/assets',(req,res)=>{const o=getOrder(req,res);if(!o)return;if(req.user.rol==='klant')return fail(res,403,'Geen toegang');res.json(selectedAssets(o.id));});
  router.put('/orders/:id/assets',roles('binnendienst','werkvoorbereiding'),(req,res)=>{
    const o=getOrder(req,res);if(!o)return;
    if(Number(req.body?.versie)!==o.versie)return fail(res,409,'Verouderde versie');
    if(!Array.isArray(req.body?.ids)||req.body.ids.length>30||req.body.ids.some(v=>typeof v!=='string'))return fail(res,400,'Ongeldige materieelselectie');
    const ids=[...new Set(req.body.ids)];
    const errors=checkPlanning(o,o.datum,o.medewerker_id,ids);
    if(errors.length&&o.status!=='aangevraagd'&&o.status!=='in_beoordeling'&&o.status!=='voorbereid')return fail(res,409,errors.join('. '));
    for(const id of ids)if(!q('SELECT id FROM middelen WHERE id=?',id))return fail(res,400,'Onbekend materieel geselecteerd');
    db.exec('BEGIN');try{
      run('DELETE FROM opdracht_middelen WHERE opdracht_id=?',o.id);
      for(const id of ids)run('INSERT INTO opdracht_middelen(opdracht_id,middel_id) VALUES(?,?)',o.id,id);
      run('UPDATE opdrachten SET updated_at=?,versie=versie+1 WHERE id=?',now(),o.id);
      audit(req.user.id,'ASSETS_ASSIGNED',o.id,ids.join(','));db.exec('COMMIT');
    }catch(e){db.exec('ROLLBACK');throw e;}
    res.json({ok:true,ids,versie:o.versie+1});
  });
  router.get('/planning',roles('binnendienst','werkvoorbereiding','buitendienst','management'),(req,res)=>{
    const start=req.query.start||new Date().toISOString().slice(0,10),end=req.query.end||'9999-12-31';
    if(!geldigeDatum(start)||!geldigeDatum(end)||start>end)return fail(res,400,'Planningperiode ongeldig');
    const rows=req.user.rol==='buitendienst'?all('SELECT * FROM opdrachten WHERE datum BETWEEN ? AND ? AND medewerker_id=? ORDER BY datum',start,end,req.user.id):all('SELECT * FROM opdrachten WHERE datum BETWEEN ? AND ? ORDER BY datum',start,end);
    res.json(rows.map(x=>({...x,asset_ids:selectedAssets(x.id).map(a=>a.id)})));
  });
  router.post('/orders/:id/transition',(req,res)=>{
    const o=getOrder(req,res);if(!o)return;const target=safe(req.body?.status);
    if(!FLOW[o.status]?.includes(target))return fail(res,409,`Overgang ${o.status} → ${target} is niet toegestaan`);
    if(!magOvergang(o.status,target,req.user.rol))return fail(res,403,'Deze rol mag deze overgang niet uitvoeren');
    if(Number(req.body?.versie)!==o.versie)return fail(res,409,'Verouderde versie; vernieuw eerst de opdracht');
    if(target==='voorbereid'&&(!o.risicos||!o.materialen||!o.werkvergunning))return fail(res,422,'Risico’s, materieel en vergunningstatus moeten zijn beoordeeld');
    if(target==='ingepland'){
      if(!o.datum||!o.medewerker_id)return fail(res,422,'Datum en uitvoerende medewerker ontbreken');
      const issues=checkPlanning(o,o.datum,o.medewerker_id,selectedAssets(o.id).map(a=>a.id));
      if(issues.length)return fail(res,409,issues.join('. '));
    }
    if(target==='in_uitvoering'&&o.status==='ingepland'){
      const wb=q('SELECT lmra_json FROM werkbonnen WHERE opdracht_id=?',o.id);let answer={};
      try{answer=JSON.parse(wb?.lmra_json||'{}')}catch{}
      if(!lmraVolledig(answer))return fail(res,422,'LMRA-checklist is nog niet volledig vastgelegd; controleer de werkplek vóór de start');
    }
    if(target==='uitgevoerd'){
      const wb=q('SELECT uren,uitgevoerd FROM werkbonnen WHERE opdracht_id=?',o.id);
      if(!wb||!(wb.uren>0)||!wb.uitgevoerd)return fail(res,422,'Werkbon vereist uren (>0) en omschrijving van uitgevoerd werk');
    }
    if(target==='gecontroleerd'&&!safe(req.body?.oplevering))return fail(res,422,'Controleopmerking ontbreekt');
    const notes={};if(target==='uitgevoerd'){const wb=q('SELECT uitgevoerd FROM werkbonnen WHERE opdracht_id=?',o.id);notes.uitvoering=safe(wb.uitgevoerd,5000);}if(target==='gecontroleerd')notes.oplevering=safe(req.body.oplevering,5000);
    const cols=Object.keys(notes),set=cols.map(k=>`${k}=?`).join(',');
    const result=run(`UPDATE opdrachten SET status=?,${set?set+',':''}updated_at=?,versie=versie+1 WHERE id=? AND versie=?`,target,...cols.map(k=>notes[k]),now(),o.id,o.versie);
    if(!result.changes)return fail(res,409,'Conflicterende wijziging');audit(req.user.id,'STATUS_'+target.toUpperCase(),o.id);res.json(q('SELECT * FROM opdrachten WHERE id=?',o.id));
  });
  router.get('/orders/:id/worklog',(req,res)=>{
    const o=getOrder(req,res);if(!o)return;if(req.user.rol==='klant')return fail(res,403,'Werkbon is intern');
    res.json(q('SELECT * FROM werkbonnen WHERE opdracht_id=?',o.id)||{opdracht_id:o.id,lmra_json:'{}',uren:0,uitgevoerd:'',materialen:'',afwijkingen:'',versie:0});
  });
  router.put('/orders/:id/worklog',roles('buitendienst'),(req,res)=>{
    const o=getOrder(req,res);if(!o)return;
    if(!['ingepland','in_uitvoering'].includes(o.status))return fail(res,409,'Werkbon kan alleen bij een geplande of lopende opdracht worden aangepast');
    const b=req.body||{},uren=Number(b.uren),lmra=b.lmra||{};
    if(!Number.isFinite(uren)||uren<0||uren>24||typeof lmra!=='object'||Array.isArray(lmra))return fail(res,400,'Uren of LMRA ongeldig');
    if(Object.keys(lmra).some(x=>!LMRA_VRAGEN.some(q=>q.id===x)||typeof lmra[x]!=='boolean'))return fail(res,400,'Ongeldige LMRA-antwoorden');
    const prev=q('SELECT versie FROM werkbonnen WHERE opdracht_id=?',o.id),expected=prev?.versie||0;
    if(Number(b.versie)!==expected)return fail(res,409,'Werkbon is tussentijds gewijzigd, vernieuw het scherm');
    const values=[JSON.stringify(lmra),uren,safe(b.uitgevoerd,5000),safe(b.materialen,5000),safe(b.afwijkingen,5000),now()];
    if(prev)run('UPDATE werkbonnen SET lmra_json=?,uren=?,uitgevoerd=?,materialen=?,afwijkingen=?,updated_at=?,versie=versie+1 WHERE opdracht_id=?',...values,o.id);
    else run('INSERT INTO werkbonnen(opdracht_id,medewerker_id,lmra_json,uren,uitgevoerd,materialen,afwijkingen,updated_at) VALUES(?,?,?,?,?,?,?,?)',o.id,req.user.id,...values);
    audit(req.user.id,'WORKLOG_SAVED',o.id,`${uren} uur`);res.json(q('SELECT * FROM werkbonnen WHERE opdracht_id=?',o.id));
  });
  router.get('/orders/:id/files',(req,res)=>{
    const o=getOrder(req,res);if(!o)return;
    const rows=all('SELECT id,opdracht_id,gebruiker_id,naam,mime,zichtbaar_voor_klant,tijd FROM bestanden WHERE opdracht_id=? ORDER BY tijd DESC',o.id);
    res.json(req.user.rol==='klant'?rows.filter(f=>klantZichtbaar({...f,klant_id:o.klant_id},req.user)):rows);
  });
  router.post('/orders/:id/files',express.raw({type:Object.keys(EXT),limit:'10mb'}),(req,res)=>{
    const o=getOrder(req,res);if(!o)return;
    const mime=(req.headers['content-type']||'').split(';')[0].toLowerCase().trim();
    if(!EXT[mime]||!verifyMime(mime,req.body))return fail(res,415,'Alleen echte PDF/JPEG/PNG/WebP-bestanden tot 10 MB zijn toegestaan');
    const filename=safe(req.headers['x-bestandsnaam']||'document',100).replace(/[^a-zA-Z0-9._ -]/g,'_');
    const id=crypto.randomUUID(),publicFile=req.user.rol==='klant'?1:(req.user.rol==='buitendienst'?0:(req.query.voor_klant==='1'?1:0));
    run('INSERT INTO bestanden(id,opdracht_id,gebruiker_id,naam,mime,data,zichtbaar_voor_klant,tijd) VALUES(?,?,?,?,?,?,?,?)',id,o.id,req.user.id,filename,mime,req.body,publicFile,now());
    audit(req.user.id,'FILE_UPLOADED',o.id,filename);res.status(201).json({id,naam:filename,mime,zichtbaar_voor_klant:publicFile});
  });
  router.get('/orders/:id/files/:fileId',(req,res)=>{
    const o=getOrder(req,res);if(!o)return;
    const f=q('SELECT * FROM bestanden WHERE id=? AND opdracht_id=?',req.params.fileId,o.id);
    if(!f)return fail(res,404,'Bestand niet gevonden');
    if(!klantZichtbaar({...f,klant_id:o.klant_id},req.user))return fail(res,403,'Bestand is niet vrijgegeven voor klant');
    res.set({'Content-Type':f.mime,'Cache-Control':'private, no-store','Content-Security-Policy':"default-src 'none'; sandbox",'Content-Disposition':`attachment; filename="${f.naam.replace(/["\\]/g,'_')}"`});
    res.send(Buffer.from(f.data));
  });
  router.get('/orders/:id/notes',(req,res)=>{
    const o=getOrder(req,res);if(!o)return;
    let rows=all('SELECT id,gebruiker_id,naam,tekst,zichtbaar_voor_klant,tijd FROM opmerkingen WHERE opdracht_id=? ORDER BY tijd DESC',o.id);
    if(req.user.rol==='klant')rows=rows.filter(x=>x.zichtbaar_voor_klant===1);
    res.json(rows);
  });
  router.post('/orders/:id/notes',(req,res)=>{
    const o=getOrder(req,res);if(!o)return;
    if(!safe(req.body?.tekst))return fail(res,400,'Opmerking ontbreekt');
    const zicht=req.user.rol==='klant'?1:(req.user.rol==='buitendienst'?0:(boolean(req.body.zichtbaar_voor_klant)?1:0));
    run('INSERT INTO opmerkingen(id,opdracht_id,gebruiker_id,naam,tekst,zichtbaar_voor_klant,tijd) VALUES(?,?,?,?,?,?,?)',crypto.randomUUID(),o.id,req.user.id,req.user.naam,safe(req.body.tekst,3000),zicht,now());
    audit(req.user.id,'NOTE_ADDED',o.id,zicht?'gedeeld':'intern');res.status(201).json({ok:true});
  });
  router.get('/orders/:id/audit',roles('werkvoorbereiding','binnendienst','management'),(req,res)=>{
    const o=getOrder(req,res);if(o)res.json(all('SELECT a.tijd,a.actie,a.details,u.naam FROM audit a JOIN gebruikers u ON a.gebruiker_id=u.id WHERE a.opdracht_id=? ORDER BY a.id DESC',o.id));
  });
  router.get('/kpis',roles('management'),(_req,res)=>{
    const perStatus=Object.fromEntries(all('SELECT status,COUNT(*) AS aantal FROM opdrachten GROUP BY status').map(x=>[x.status,x.aantal]));
    const totaal=q('SELECT COUNT(*) AS n FROM opdrachten').n;
    const gestart=q("SELECT COUNT(*) AS n FROM opdrachten WHERE status IN ('ingepland','in_uitvoering') AND datum BETWEEN date('now') AND date('now','+7 days')").n;
    const assetIssues=q("SELECT COUNT(*) AS n FROM middelen WHERE (keuring_tot IS NOT NULL AND keuring_tot<date('now')) OR status!='beschikbaar'").n;
    const hours=q('SELECT COALESCE(SUM(uren),0) AS n FROM werkbonnen').n;
    res.json({totaal,perStatus,geplandDezeWeek:gestart,materieelSignalen:assetIssues,geregistreerdeUren:hours});
  });
  router.get('/audit',roles('management'),(_req,res)=>res.json(all('SELECT a.tijd,a.actie,a.opdracht_id,a.details,u.naam FROM audit a JOIN gebruikers u ON a.gebruiker_id=u.id ORDER BY a.id DESC LIMIT 100')));
  router.close=()=>db.close();
  return router;
}
