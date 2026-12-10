// Industrie Service — API + statische frontend in één proces.
import express from "express";
import path from "node:path";
import crypto from "node:crypto";
import { fileURLToPath } from "node:url";
import { openDb, COLLECTIES } from "./db.js";
import { intake, directieRapport, AI_ACTIEF } from "./ai.js";
import { workspaceRouter } from "./workspace.js";
import { KLANTEN_SEED, klantMatch } from "../src/klanten.js";

export const VERSIE = "6.0.0";
const INTERN = ["werkvoorbereiding", "binnendienst", "management"];
// Welke collecties mag een rol wegschrijven (volledige PUT)?
const SCHRIJF = {
  management: null, binnendienst: null, werkvoorbereiding: null,   // null = alles
  buitendienst: ["bonnen", "opdrachten"],
  klant: ["aanvragen", "klanten"],                                // alleen eigen records, server voegt samen
};
const KLANT_COLLECTIES = ["aanvragen", "bonnen", "opdrachten", "klanten"];

const hier = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT || 8080);
const DATA_DIR = process.env.DATA_DIR || path.join(hier, "..", "data");
const DIST = path.join(hier, "..", "dist");

export function maakApp({ dataDir = DATA_DIR } = {}) {
  const db = openDb(dataDir);
  const seedKlanten = () => { if (db.alles().data.klanten === undefined) db.zet("klanten", KLANTEN_SEED); };
  seedKlanten();
  const app = express();
  app.disable("x-powered-by");
  // Achter Caddy/nginx (zelfde server of Docker-netwerk): echte bezoekers-IP en https uit X-Forwarded-* halen.
  app.set("trust proxy", "loopback, linklocal, uniquelocal");
  app.use((req,res,next)=>{
    res.set({
      "X-Content-Type-Options": "nosniff",
      "Referrer-Policy": "strict-origin-when-cross-origin",
      "X-Frame-Options": "DENY",
      "Permissions-Policy": "camera=(self), microphone=(), geolocation=()",
      "Cross-Origin-Resource-Policy": "same-origin",
    });
    if(req.path.startsWith('/api/') && !req.path.startsWith('/api/fotos/'))res.set('Cache-Control','no-store');
    next();
  });

  // Optionele basic auth voor als de app publiek bereikbaar staat.
  const { APP_USER, APP_PASSWORD } = process.env;
  if (APP_PASSWORD) {
    app.use((req, res, next) => {
      if (req.path === "/api/health") return next();
      const [soort, cred] = (req.headers.authorization || "").split(" ");
      if (soort === "Basic" && cred) {
        const [u, p] = Buffer.from(cred, "base64").toString().split(":");
        const h = (x) => crypto.createHash("sha256").update(String(x)).digest();
        const ok = crypto.timingSafeEqual(h(p), h(APP_PASSWORD))
          && (!APP_USER || u === APP_USER);
        if (ok) return next();
      }
      res.set("WWW-Authenticate", 'Basic realm="Industrie Service"').status(401).send("Inloggen vereist");
    });
  }

  // Production-ready direction: role-scoped API isolated from the legacy demo API.
  const workspace = workspaceRouter({dataDir});
  // Klantcodes uit het klantenbestand ook in de werkruimte zetten, zodat klantaccounts direct gekoppeld kunnen worden.
  workspace.syncKlanten(db.alles().data.klanten);
  app.use('/api/workspace', workspace);
  if(process.env.WORKSPACE_ONLY==='1'){
    app.use('/api',(req,res,next)=>req.path==='/health'?next():res.status(403).json({fout:'Legacy demo API is uitgeschakeld. Gebruik /api/workspace.'}));
    app.get('/',(req,res)=>res.redirect('/workspace'));
  }

  /* ---------- Eén inlog voor alle modules ---------- */
  // Alle API-routes (behalve health) vereisen een geldige sessie: cookie of Bearer-token.
  app.use("/api", (req, res, next) => {
    if (req.path === "/health") return next();
    const s = workspace.sessieGebruiker(req);
    if (!s) return res.status(401).json({ fout: "Inloggen vereist" });
    req.user = s.user;
    next();
  });
  const rolMag = (...rollen) => (req, res, next) => (rollen.includes(req.user.rol) ? next() : res.status(403).json({ fout: "Geen toegang voor deze rol" }));
  const klantVan = (user, data = db.alles().data) => (data.klanten || []).find((k) => k.id === user.klant_id) || null;

  /** Beperk de gedeelde state tot wat deze gebruiker mag zien. */
  function zichtVoor(user, naam, waarde, alles) {
    if (user.rol !== "klant") return waarde;
    if (!KLANT_COLLECTIES.includes(naam)) return undefined;
    const klant = klantVan(user, alles);
    if (!klant) return [];
    if (naam === "klanten") return (waarde || []).filter((k) => k.id === klant.id);
    return (waarde || []).filter((x) => klantMatch(x.klant, klant));
  }
  function stateVoor(user) {
    const { data, versies } = db.alles();
    const uit = {};
    for (const [naam, waarde] of Object.entries(data)) {
      const z = zichtVoor(user, naam, waarde, data);
      if (z !== undefined) uit[naam] = z;
    }
    if (user.rol === "klant") for (const n of ["bezetting"]) uit[n] = {};
    if (user.rol === "klant") for (const n of ["reserveringen", "medewerkers", "materieel"]) uit[n] = [];
    return { data: uit, versies };
  }

  /* ---------- Live-updates via Server-Sent Events ---------- */
  const luisteraars = new Map();   // res -> user
  const zend = (bericht) => {
    const alles = bericht.type === "collectie" ? db.alles().data : null;
    for (const [res, user] of luisteraars) {
      let b = bericht;
      if (user.rol === "klant") {
        if (bericht.type === "activiteit") continue;
        if (bericht.type === "collectie") {
          const z = zichtVoor(user, bericht.naam, bericht.data, alles);
          if (z === undefined) continue;
          b = { ...bericht, data: z };
        }
      }
      res.write(`data: ${JSON.stringify(b)}\n\n`);
    }
  };
  const hartslag = setInterval(() => { for (const res of luisteraars.keys()) res.write(": hb\n\n"); }, 25000);
  hartslag.unref();

  app.get("/api/events", (req, res) => {
    res.set({ "Content-Type": "text/event-stream", "Cache-Control": "no-cache, no-transform", Connection: "keep-alive", "X-Accel-Buffering": "no" });
    res.flushHeaders();
    res.write(`data: ${JSON.stringify({ type: "hallo", verbonden: luisteraars.size + 1 })}\n\n`);
    luisteraars.set(res, req.user);
    zend({ type: "aanwezig", aantal: luisteraars.size });
    req.on("close", () => { luisteraars.delete(res); zend({ type: "aanwezig", aantal: luisteraars.size }); });
  });

  app.get("/api/health", (req, res) => res.json({ ok: true, ai: AI_ACTIEF, versie: VERSIE }));

  app.get("/api/state", (req, res) => {
    const { data, versies } = stateVoor(req.user);
    const klant = req.user.rol === "klant";
    // Hoogste aanvraagnummer over alle klanten, zodat een klant geen bestaand nummer hergebruikt.
    const hoogsteNr = (db.alles().data.aanvragen || []).reduce((m, a) => Math.max(m, Number(String(a.nr).match(/(\d+)$/)?.[1] || 0)), 0);
    res.json({ data, versies, ai: AI_ACTIEF, activiteit: klant ? [] : db.activiteit(30), aanwezig: luisteraars.size, hoogsteNr,
      gebruiker: workspace.gebruikerView(req.user), seeden: INTERN.includes(req.user.rol) });
  });

  /** Klant schrijft alleen de eigen records; de rest van de collectie blijft ongemoeid. */
  function voegKlantSamen(user, naam, inkomend) {
    const alles = db.alles().data;
    const klant = klantVan(user, alles);
    if (!klant) { const e = new Error("Klantaccount is niet gekoppeld aan het klantenbestand"); e.status = 403; throw e; }
    if (!Array.isArray(inkomend)) { const e = new Error("Ongeldige data"); e.status = 400; throw e; }
    const huidig = alles[naam] || [];
    if (naam === "klanten") {
      const eigen = inkomend.find((k) => k?.id === klant.id);
      if (!eigen) return huidig;
      // Naam, id en aliassen bepaalt Industrie Service; de klant beheert de rest van het paspoort.
      const bijgewerkt = { ...eigen, id: klant.id, naam: klant.naam, aliassen: klant.aliassen, status: klant.status, contract: klant.contract, bijgewerkt: new Date().toISOString().slice(0, 10) };
      return huidig.map((k) => (k.id === klant.id ? bijgewerkt : k));
    }
    // aanvragen
    const vreemd = huidig.filter((a) => !klantMatch(a.klant, klant));
    const nrsVreemd = new Set(vreemd.map((a) => a.nr));
    let hoogste = huidig.reduce((m, a) => Math.max(m, Number(String(a.nr).match(/(\d+)$/)?.[1] || 0)), 0);
    const eigenHuidig = new Map(huidig.filter((a) => klantMatch(a.klant, klant)).map((a) => [a.nr, a]));
    const eigen = [];
    for (const a of inkomend) {
      if (!a || typeof a !== "object") continue;
      let item = { ...a };
      if (!klantMatch(item.klant, klant)) item.klant = klant.naam;
      if (!eigenHuidig.has(item.nr)) {
        // Nieuwe aanvraag van de klant: altijd status nieuw en een uniek nummer.
        item.status = "nieuw";
        if (!item.nr || nrsVreemd.has(item.nr)) item.nr = String(item.nr || "AV-").replace(/\d+$/, "") .replace(/-?$/, "-") + String(++hoogste).padStart(4, "0");
      } else {
        // Bestaande aanvraag: klant mag de planningstatus niet wijzigen.
        item.status = eigenHuidig.get(item.nr).status;
      }
      eigen.push(item);
    }
    const nieuweNrs = new Set(eigen.map((a) => a.nr).filter((nr) => !eigenHuidig.has(nr)));
    const nieuw = eigen.filter((a) => nieuweNrs.has(a.nr));
    const bestaand = new Map(eigen.filter((a) => !nieuweNrs.has(a.nr)).map((a) => [a.nr, a]));
    return [...nieuw, ...huidig.flatMap((a) => (klantMatch(a.klant, klant) ? (bestaand.has(a.nr) ? [bestaand.get(a.nr)] : []) : [a]))];
  }

  app.put("/api/state/:naam", express.json({ limit: "15mb" }), (req, res) => {
    const { naam } = req.params;
    if (!COLLECTIES.includes(naam)) return res.status(404).json({ fout: `Onbekende collectie ${naam}` });
    if (!req.body || !("data" in req.body)) return res.status(400).json({ fout: "data ontbreekt" });
    const mag = SCHRIJF[req.user.rol];
    if (mag && !mag.includes(naam)) return res.status(403).json({ fout: `Uw rol mag ${naam} niet wijzigen` });
    let data = req.body.data;
    if (req.user.rol === "klant") data = voegKlantSamen(req.user, naam, data);
    if (naam === "klanten") {
      if (!Array.isArray(data) || data.some((k) => !k || typeof k.id !== "string" || !/^[a-zA-Z0-9_-]{1,70}$/.test(k.id) || !String(k.naam || "").trim())) return res.status(400).json({ fout: "Elke klant heeft een geldige klantcode en naam nodig" });
      workspace.syncKlanten(data);
    }
    const versie = db.zet(naam, data);
    zend({ type: "collectie", naam, data, versie, clientId: req.body.clientId });
    // Klant krijgt het eigen (samengevoegde) zicht terug, bv. met een toegekend aanvraagnummer.
    res.json({ ok: true, versie, ...(req.user.rol === "klant" ? { data: zichtVoor(req.user, naam, data, db.alles().data) } : {}) });
  });

  app.post("/api/meld", express.json(), (req, res) => {
    if (!req.body?.tekst) return res.status(400).json({ fout: "tekst ontbreekt" });
    const item = db.log(req.body.rol || req.user.rol, `${req.user.naam}: ${String(req.body.tekst)}`);
    zend({ type: "activiteit", item, clientId: req.body.clientId });
    res.json(item);
  });

  app.get("/api/activiteit", rolMag("werkvoorbereiding", "binnendienst", "management", "buitendienst"), (req, res) => res.json(db.activiteit(Math.min(500, Number(req.query.n) || 100))));

  /* ---------- Foto's (werkbon) ---------- */
  app.post("/api/fotos", express.raw({ type: ["image/*"], limit: "12mb" }), (req, res) => {
    if (!Buffer.isBuffer(req.body) || !req.body.length) return res.status(400).json({ fout: "Geen afbeelding ontvangen" });
    const mime = req.headers["content-type"];
    if (!/^image\/(jpeg|png|webp)$/.test(mime)) return res.status(415).json({ fout: "Alleen JPEG, PNG of WebP" });
    const id = crypto.randomUUID();
    db.zetFoto(id, mime, req.body, req.query.bon, req.query.soort);
    res.status(201).json({ id, url: `/api/fotos/${id}` });
  });

  app.get("/api/fotos/:id", (req, res) => {
    const f = db.foto(req.params.id);
    if (!f) return res.status(404).end();
    res.set({ "Content-Type": f.mime, "Cache-Control": "public, max-age=31536000, immutable" }).send(Buffer.from(f.data));
  });

  /* ---------- Bijlagen: MSDS / werksituatie; echte bestanden, veilig opgeslagen ---------- */
  const bijlageMimes = { "application/pdf": ".pdf", "image/jpeg": ".jpg", "image/png": ".png", "image/webp": ".webp" };
  app.post("/api/bijlagen", express.raw({ type: Object.keys(bijlageMimes), limit: "10mb" }), (req,res)=>{
    const mime=(req.headers['content-type']||'').split(';')[0].trim().toLowerCase();
    if(!Object.hasOwn(bijlageMimes,mime))return res.status(415).json({fout:'Alleen PDF, JPEG, PNG of WebP is toegestaan.'});
    const b=req.body;
    if(!Buffer.isBuffer(b)||b.length<8)return res.status(400).json({fout:'Leeg of ongeldig bestand.'});
    const geldig= mime==='application/pdf'?b.subarray(0,5).toString()==='%PDF-':
      mime==='image/jpeg'?b[0]===0xff&&b[1]===0xd8:
      mime==='image/png'?b.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10])):
      b.subarray(0,4).toString()==='RIFF' && b.subarray(8,12).toString()==='WEBP';
    if(!geldig)return res.status(415).json({fout:'Bestandsinhoud komt niet overeen met het opgegeven type.'});
    const naam=String(req.headers['x-bestandsnaam']||'bijlage').replace(/[^a-zA-Z0-9._ -]/g,'_').slice(0,110);
    const id=crypto.randomUUID();
    db.zetBijlage(id,mime,naam,b);
    res.status(201).json({id,naam,url:`/api/bijlagen/${id}`,mime});
  });
  app.get("/api/bijlagen/:id",(req,res)=>{
    const b=db.bijlage(req.params.id);
    if(!b)return res.status(404).end();
    res.set({'Content-Type':b.mime,'Cache-Control':'private, no-store',
      'Content-Disposition':`attachment; filename="${b.naam.replace(/[\"\\]/g,'_')}"`});
    res.send(Buffer.from(b.data));
  });

  /* ---------- AI ---------- */
  app.post("/api/ai/intake", express.json({ limit: "1mb" }), async (req, res, next) => {
    try { res.json(await intake(req.body?.tekst)); } catch (e) { next(e); }
  });

  app.post("/api/ai/rapport", rolMag("management"), express.json(), async (req, res, next) => {
    try { res.json(await directieRapport(req.body?.kpis || {})); } catch (e) { next(e); }
  });

  /* ---------- Beheer ---------- */
  app.get("/api/export", rolMag("management"), (req, res) => {
    const { data } = db.alles();
    res.set("Content-Disposition", `attachment; filename="industrie-service-export-${new Date().toISOString().slice(0, 10)}.json"`);
    res.json({ geexporteerd: new Date().toISOString(), data, activiteit: db.activiteit(500) });
  });

  app.post("/api/reset", rolMag("management"), (req, res) => {
    if (process.env.RESET_UIT === "1") return res.status(403).json({ fout: "Reset is uitgeschakeld op deze omgeving" });
    db.reset();
    seedKlanten();
    workspace.syncKlanten(KLANTEN_SEED);
    zend({ type: "reset" });
    res.json({ ok: true });
  });

  /* ---------- Frontend ---------- */
  app.use(express.static(DIST, { index: false, maxAge: "1h", setHeaders: (res, p) => { if (p.includes(`${path.sep}assets${path.sep}`)) res.set("Cache-Control", "public, max-age=31536000, immutable"); } }));
  app.get(/^(?!\/api\/).*/, (req, res, next) => res.sendFile(path.join(DIST, "index.html"), (e) => e && next()));

  app.use("/api", (req, res) => res.status(404).json({ fout: "Niet gevonden" }));
  app.use((err, req, res, next) => {
    console.error(err);
    res.status(err.status || 500).json({ fout: err.message || "Serverfout" });
  });

  app.locals.sluit = () => { clearInterval(hartslag); for (const r of luisteraars.keys()) r.end(); workspace.close(); db.sluit(); };
  return app;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const app = maakApp();
  const server = app.listen(PORT, () => {
    console.log(`Industrie Service draait op http://localhost:${PORT}  (AI: ${AI_ACTIEF ? "Claude actief" : "uit — regelgebaseerde terugval"})`);
  });
  const stop = () => { app.locals.sluit(); server.close(() => process.exit(0)); setTimeout(() => process.exit(0), 3000).unref(); };
  process.on("SIGTERM", stop);
  process.on("SIGINT", stop);
}
