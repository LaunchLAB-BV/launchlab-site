// Industrie Service — API + statische frontend in één proces.
import express from "express";
import path from "node:path";
import crypto from "node:crypto";
import { fileURLToPath } from "node:url";
import { openDb, COLLECTIES } from "./db.js";
import { intake, directieRapport, AI_ACTIEF } from "./ai.js";
import { workspaceRouter } from "./workspace.js";

const hier = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT || 8080);
const DATA_DIR = process.env.DATA_DIR || path.join(hier, "..", "data");
const DIST = path.join(hier, "..", "dist");

export function maakApp({ dataDir = DATA_DIR } = {}) {
  const db = openDb(dataDir);
  const app = express();
  app.disable("x-powered-by");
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
  app.use('/api/workspace', workspace);
  if(process.env.WORKSPACE_ONLY==='1'){
    app.use('/api',(req,res,next)=>req.path==='/health'?next():res.status(403).json({fout:'Legacy demo API is uitgeschakeld. Gebruik /api/workspace.'}));
    app.get('/',(req,res)=>res.redirect('/workspace'));
  }

  /* ---------- Live-updates via Server-Sent Events ---------- */
  const luisteraars = new Set();
  const zend = (bericht) => {
    const regel = `data: ${JSON.stringify(bericht)}\n\n`;
    for (const res of luisteraars) res.write(regel);
  };
  const hartslag = setInterval(() => { for (const res of luisteraars) res.write(": hb\n\n"); }, 25000);
  hartslag.unref();

  app.get("/api/events", (req, res) => {
    res.set({ "Content-Type": "text/event-stream", "Cache-Control": "no-cache, no-transform", Connection: "keep-alive", "X-Accel-Buffering": "no" });
    res.flushHeaders();
    res.write(`data: ${JSON.stringify({ type: "hallo", verbonden: luisteraars.size + 1 })}\n\n`);
    luisteraars.add(res);
    zend({ type: "aanwezig", aantal: luisteraars.size });
    req.on("close", () => { luisteraars.delete(res); zend({ type: "aanwezig", aantal: luisteraars.size }); });
  });

  app.get("/api/health", (req, res) => res.json({ ok: true, ai: AI_ACTIEF, versie: "5.0.1" }));

  app.get("/api/state", (req, res) => {
    const { data, versies } = db.alles();
    res.json({ data, versies, ai: AI_ACTIEF, activiteit: db.activiteit(30), aanwezig: luisteraars.size });
  });

  app.put("/api/state/:naam", express.json({ limit: "15mb" }), (req, res) => {
    const { naam } = req.params;
    if (!COLLECTIES.includes(naam)) return res.status(404).json({ fout: `Onbekende collectie ${naam}` });
    if (!req.body || !("data" in req.body)) return res.status(400).json({ fout: "data ontbreekt" });
    const versie = db.zet(naam, req.body.data);
    zend({ type: "collectie", naam, data: req.body.data, versie, clientId: req.body.clientId });
    res.json({ ok: true, versie });
  });

  app.post("/api/meld", express.json(), (req, res) => {
    if (!req.body?.tekst) return res.status(400).json({ fout: "tekst ontbreekt" });
    const item = db.log(req.body.rol, req.body.tekst);
    zend({ type: "activiteit", item, clientId: req.body.clientId });
    res.json(item);
  });

  app.get("/api/activiteit", (req, res) => res.json(db.activiteit(Math.min(500, Number(req.query.n) || 100))));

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

  app.post("/api/ai/rapport", express.json(), async (req, res, next) => {
    try { res.json(await directieRapport(req.body?.kpis || {})); } catch (e) { next(e); }
  });

  /* ---------- Beheer ---------- */
  app.get("/api/export", (req, res) => {
    const { data } = db.alles();
    res.set("Content-Disposition", `attachment; filename="industrie-service-export-${new Date().toISOString().slice(0, 10)}.json"`);
    res.json({ geexporteerd: new Date().toISOString(), data, activiteit: db.activiteit(500) });
  });

  app.post("/api/reset", (req, res) => {
    if (process.env.RESET_UIT === "1") return res.status(403).json({ fout: "Reset is uitgeschakeld op deze omgeving" });
    db.reset();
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

  app.locals.sluit = () => { clearInterval(hartslag); for (const r of luisteraars) r.end(); workspace.close(); db.sluit(); };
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
