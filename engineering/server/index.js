// Clearwork Engineering — API + statische frontend in één proces.
import express from "express";
import path from "node:path";
import fs from "node:fs";
import crypto from "node:crypto";
import { fileURLToPath } from "node:url";
import { openDb, SOORTEN } from "./db.js";
import * as K from "./kennis.js";
import { modulesPubliek, reken, plr, behaaldPl, plVoldoet, risico } from "./calc.js";
import { FASE_IDS, analyse, criteria, gateKlaar, heropen, huidigeFase } from "./workflow.js";
import * as AI from "./ai.js";
import { dossierHtml, verklaringTekst } from "./dossier.js";
import { seedDemo } from "./demo.js";

export const VERSIE = "1.0.0";
const hier = path.dirname(fileURLToPath(import.meta.url));
const DIST = path.join(hier, "..", "dist");
const COOKIE = "cwe_sessie";
const SESSIE_UREN = 12;

const nu = () => new Date().toISOString();
const fout = (status, bericht) => Object.assign(new Error(bericht), { status });
const tekst = (v, n = 500) => String(v ?? "").trim().slice(0, n);
const hashPw = (pw, salt) => crypto.scryptSync(String(pw), salt, 64).toString("hex");
const hashToken = (t) => crypto.createHash("sha256").update(t).digest("hex");
const MAG_SCHRIJVEN = ["beheerder", "engineer", "reviewer"];
const MAG_KEUREN = ["beheerder", "reviewer"];
// Welke fase-gate bevriest welke soort item (configuratiebeheer).
const FASE_VAN = { eis: "eisen", gevaar: "risico", veiligheidsfunctie: "veiligheid", berekening: "detail", document: "dossier" };

function leesCookie(req) {
  for (const deel of String(req.headers.cookie || "").split(";")) {
    const i = deel.indexOf("=");
    if (i > 0 && deel.slice(0, i).trim() === COOKIE) return decodeURIComponent(deel.slice(i + 1).trim());
  }
  return "";
}

/** Server-side afgeleide velden, zodat berekende waarden nooit uit de client komen. */
export function afleiden(soort, d) {
  if (soort === "gevaar") {
    const voor = risico(d.risicoVoor), na = risico(d.risicoNa);
    return { ...d, niveauVoor: voor?.niveau || null, niveauNa: na?.niveau || null, Rvoor: voor?.R ?? null, Rna: na?.R ?? null };
  }
  if (soort === "veiligheidsfunctie") {
    const out = { ...d };
    if (d.S && d.F && d.P) out.plr = plr(d);
    if (d.categorie && d.mttfd !== undefined && d.mttfd !== "" && d.dc !== undefined && d.dc !== "") {
      const b = behaaldPl({ categorie: d.categorie, mttfd: Number(d.mttfd), dc: Number(d.dc), ccf: Number(d.ccf || 0) });
      out.plBehaald = b.pl; out.plFouten = b.fouten;
    }
    out.voldoet = plVoldoet(out.plBehaald, out.plr);
    return out;
  }
  return d;
}

export function maakApp({ dataDir = process.env.DATA_DIR || path.join(hier, "..", "data"), demo = process.env.DEMO_DATA === "1" } = {}) {
  const db = openDb(dataDir);

  /* ---------- Gebruikers ---------- */
  function maakGebruiker({ naam, email, rol, wachtwoord }) {
    if (!K.ROLLEN[rol]) throw fout(400, "Onbekende rol");
    if (String(wachtwoord || "").length < 12) throw fout(400, "Wachtwoord moet minimaal 12 tekens hebben");
    const id = crypto.randomUUID(), salt = crypto.randomBytes(16).toString("hex");
    db.run("INSERT INTO gebruikers(id,naam,email,rol,salt,hash,created_at) VALUES(?,?,?,?,?,?,?)", id, tekst(naam, 120), tekst(email, 200).toLowerCase(), rol, salt, hashPw(wachtwoord, salt), nu());
    return id;
  }
  const { ADMIN_EMAIL = "beheer@engineering.local", ADMIN_PASSWORD } = process.env;
  if (ADMIN_PASSWORD && !db.get("SELECT id FROM gebruikers WHERE rol='beheerder' LIMIT 1")) {
    maakGebruiker({ naam: "Beheerder", email: ADMIN_EMAIL, rol: "beheerder", wachtwoord: ADMIN_PASSWORD });
  }
  if (demo) seedDemo(db, maakGebruiker, afleiden);

  const app = express();
  app.disable("x-powered-by");
  app.set("trust proxy", "loopback");
  app.use(express.json({ limit: "2mb" }));
  app.use((req, res, next) => {
    res.set({ "X-Content-Type-Options": "nosniff", "Referrer-Policy": "strict-origin-when-cross-origin", "X-Frame-Options": "DENY", "Cross-Origin-Resource-Policy": "same-origin" });
    if (req.path.startsWith("/api/")) res.set("Cache-Control", "no-store");
    next();
  });

  app.get("/api/health", (req, res) => res.json({ ok: true, versie: VERSIE, ai: AI.AI_ACTIEF, model: AI.AI_ACTIEF ? AI.MODEL : null }));

  /* ---------- Inloggen ---------- */
  const pogingen = new Map();
  app.post("/api/login", (req, res) => {
    const email = tekst(req.body?.email, 200).toLowerCase();
    const sleutel = `${req.ip}|${email}`;
    const p = pogingen.get(sleutel) || { n: 0, t: Date.now() };
    if (Date.now() - p.t > 15 * 60e3) { p.n = 0; p.t = Date.now(); }
    if (p.n >= 10) return res.status(429).json({ fout: "Te veel pogingen. Probeer het over 15 minuten opnieuw." });
    const g = db.get("SELECT * FROM gebruikers WHERE email=? AND actief=1", email);
    const ok = g && crypto.timingSafeEqual(Buffer.from(hashPw(req.body?.wachtwoord || "", g.salt), "hex"), Buffer.from(g.hash, "hex"));
    if (!ok) { p.n++; pogingen.set(sleutel, p); return res.status(401).json({ fout: "Onjuiste inloggegevens" }); }
    pogingen.delete(sleutel);
    const token = crypto.randomBytes(32).toString("base64url");
    db.run("INSERT INTO sessies(token_hash,gebruiker_id,vervalt) VALUES(?,?,?)", hashToken(token), g.id, new Date(Date.now() + SESSIE_UREN * 3600e3).toISOString());
    db.run("DELETE FROM sessies WHERE vervalt < ?", nu());
    const secure = req.secure || req.headers["x-forwarded-proto"] === "https";
    res.set("Set-Cookie", `${COOKIE}=${token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${SESSIE_UREN * 3600}${secure ? "; Secure" : ""}`);
    res.json({ gebruiker: { id: g.id, naam: g.naam, email: g.email, rol: g.rol } });
  });
  app.post("/api/logout", (req, res) => {
    const t = leesCookie(req); if (t) db.run("DELETE FROM sessies WHERE token_hash=?", hashToken(t));
    res.set("Set-Cookie", `${COOKIE}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0`).json({ ok: true });
  });

  app.use("/api", (req, res, next) => {
    const t = leesCookie(req) || (req.headers.authorization || "").replace(/^Bearer\s+/i, "");
    const s = t && db.get(`SELECT g.id,g.naam,g.email,g.rol FROM sessies s JOIN gebruikers g ON g.id=s.gebruiker_id WHERE s.token_hash=? AND s.vervalt>? AND g.actief=1`, hashToken(t), nu());
    if (!s) return res.status(401).json({ fout: "Inloggen vereist" });
    req.user = s;
    // CSRF-bescherming: muterende verzoeken alleen vanaf dezelfde origin.
    if (!["GET", "HEAD"].includes(req.method)) {
      const origin = req.headers.origin;
      if (origin && new URL(origin).host !== req.headers.host) return res.status(403).json({ fout: "Ongeldige herkomst" });
    }
    next();
  });
  const schrijf = (req, res, next) => MAG_SCHRIJVEN.includes(req.user.rol) ? next() : res.status(403).json({ fout: "Je rol heeft alleen leesrechten" });
  const beheer = (req, res, next) => req.user.rol === "beheerder" ? next() : res.status(403).json({ fout: "Alleen voor beheerders" });
  const h = (fn) => async (req, res, next) => { try { await fn(req, res, next); } catch (e) { next(e); } };

  app.get("/api/ik", (req, res) => res.json({ gebruiker: req.user }));
  app.get("/api/kennis", (req, res) => res.json({
    wetgeving: K.WETGEVING, normen: K.NORMEN, kenmerken: K.KENMERKEN, gevarengroepen: K.GEVARENGROEPEN, levensfasen: K.LEVENSFASEN,
    maatregelstappen: K.MAATREGELSTAPPEN, fasen: K.FASEN, rollen: K.ROLLEN, modules: modulesPubliek(), peildatum: K.KENNIS_PEILDATUM,
    machineverordeningVanaf: K.MACHINEVERORDENING_VANAF, ai: { actief: AI.AI_ACTIEF, model: AI.AI_ACTIEF ? AI.MODEL : null },
  }));

  app.get("/api/gebruikers", (req, res) => res.json(db.all("SELECT id,naam,email,rol,actief FROM gebruikers ORDER BY naam")));
  app.post("/api/gebruikers", beheer, h((req, res) => {
    if (db.get("SELECT id FROM gebruikers WHERE email=?", tekst(req.body.email, 200).toLowerCase())) throw fout(409, "E-mailadres bestaat al");
    const id = maakGebruiker(req.body);
    db.audit(req.user.id, null, "gebruiker aangemaakt", `${req.body.email} (${req.body.rol})`);
    res.status(201).json({ id });
  }));
  app.patch("/api/gebruikers/:id", beheer, h((req, res) => {
    const g = db.get("SELECT * FROM gebruikers WHERE id=?", req.params.id); if (!g) throw fout(404, "Niet gevonden");
    if (req.body.rol && !K.ROLLEN[req.body.rol]) throw fout(400, "Onbekende rol");
    db.run("UPDATE gebruikers SET rol=?, actief=? WHERE id=?", req.body.rol || g.rol, req.body.actief === undefined ? g.actief : (req.body.actief ? 1 : 0), g.id);
    if (req.body.wachtwoord) { if (String(req.body.wachtwoord).length < 12) throw fout(400, "Wachtwoord moet minimaal 12 tekens hebben"); const salt = crypto.randomBytes(16).toString("hex"); db.run("UPDATE gebruikers SET salt=?,hash=? WHERE id=?", salt, hashPw(req.body.wachtwoord, salt), g.id); }
    if (req.body.actief === false) db.run("DELETE FROM sessies WHERE gebruiker_id=?", g.id);
    res.json({ ok: true });
  }));

  /* ---------- Projecten ---------- */
  const laad = (id) => { const p = db.project(id); if (!p) throw fout(404, "Project niet gevonden"); return p; };
  function volledig(p) {
    const items = db.items(p.id);
    const t = K.toepasselijkheid(p.kenmerken, p.datumInHandel);
    const pp = { ...p, regime: t.regime };
    return { project: pp, items, toepasselijkheid: t, criteria: criteria(pp, items), analyse: analyse(pp, items),
      dossier: K.dossierStructuur(t.regime, { nietVoltooid: p.kenmerken?.nietVoltooid }), baselines: db.baselines(p.id) };
  }
  const PROJECTVELDEN = ["machinetype", "omschrijving", "fabrikant", "fabrikantAdres", "beoogdGebruik", "misbruik", "grenzen", "conceptOmschrijving", "datumInHandel", "kenmerken", "kenmerkenIngevuld", "serienummer", "aangemeldeInstantie", "normenExtra", "ondertekenaar", "plaats"];
  const projectData = (body, basis = {}) => {
    const d = { ...basis };
    for (const k of PROJECTVELDEN) if (body[k] !== undefined) d[k] = k === "kenmerken" ? Object.fromEntries(K.KENMERKEN.map((x) => [x.id, Boolean(body.kenmerken?.[x.id])])) : k === "normenExtra" ? (Array.isArray(body[k]) ? body[k].slice(0, 50).map((n) => ({ code: tekst(n.code, 120), reden: tekst(n.reden, 300) })) : []) : typeof body[k] === "boolean" ? body[k] : tekst(body[k], 8000);
    return d;
  };

  app.get("/api/projecten", (req, res) => res.json(db.projecten().map((p) => {
    const items = db.items(p.id); const a = analyse({ ...p, regime: K.toepasselijkheid(p.kenmerken, p.datumInHandel).regime }, items);
    return { id: p.id, code: p.code, naam: p.naam, klant: p.klant, machinetype: p.machinetype, fase: p.fase, gates: p.gates, updated_at: p.updated_at, datumInHandel: p.datumInHandel,
      regime: K.regime(p.datumInHandel), kpi: { eisen: a.eisen.totaal, gevaren: a.gevaren.totaal, restHoog: a.gevaren.restHoog, sf: a.veiligheid.totaal, sfOk: a.veiligheid.voldoet, wijzigingenOpen: a.wijzigingen.open } };
  })));
  app.post("/api/projecten", schrijf, h((req, res) => {
    const naam = tekst(req.body.naam, 200); if (!naam) throw fout(400, "Geef het project een naam");
    const code = tekst(req.body.code, 40) || `ENG-${new Date().getFullYear()}-${String(db.projecten().length + 1).padStart(3, "0")}`;
    const p = db.maakProject({ code, naam, klant: tekst(req.body.klant, 200), data: projectData(req.body, { kenmerken: {} }), fase: "intake", eigenaarId: req.user.id });
    db.audit(req.user.id, p.id, "project aangemaakt", `${code} ${naam}`);
    res.status(201).json(volledig(p));
  }));
  app.get("/api/projecten/:id", h((req, res) => res.json(volledig(laad(req.params.id)))));
  app.patch("/api/projecten/:id", schrijf, h((req, res) => {
    const p = laad(req.params.id);
    if (req.body.versie && Number(req.body.versie) !== p.versie) throw fout(409, "Het project is intussen gewijzigd. Herlaad de pagina.");
    const { id: _i, code: _c, naam: _n, klant: _k, fase: _f, gates: _g, eigenaar_id: _e, created_at: _ca, updated_at: _u, versie: _v, ...basis } = p;
    // Na vrijgave van de intake-gate liggen scope en grenzen vast: alleen via een wijzigingsverzoek.
    if (p.gates.intake?.status === "goedgekeurd" && ["beoogdGebruik", "misbruik", "grenzen"].some((k) => req.body[k] !== undefined && req.body[k] !== p[k])) {
      throw fout(423, "Scope en grenzen zijn vrijgegeven. Dien een wijzigingsverzoek in om ze te wijzigen.");
    }
    const n = db.werkProjectBij(p.id, { naam: req.body.naam !== undefined ? tekst(req.body.naam, 200) : undefined, klant: req.body.klant !== undefined ? tekst(req.body.klant, 200) : undefined, code: req.body.code !== undefined ? tekst(req.body.code, 40) : undefined, data: projectData(req.body, basis) });
    db.audit(req.user.id, p.id, "project bijgewerkt", Object.keys(req.body).filter((k) => k !== "versie").join(", "));
    res.json(volledig(n));
  }));
  app.delete("/api/projecten/:id", beheer, h((req, res) => { const p = laad(req.params.id); db.verwijderProject(p.id); db.audit(req.user.id, null, "project verwijderd", `${p.code} ${p.naam}`); res.json({ ok: true }); }));

  /* ---------- Items ---------- */
  function controleerBevriezing(p, soort) {
    const fase = FASE_VAN[soort];
    if (fase && p.gates[fase]?.status === "goedgekeurd") throw fout(423, `De fase "${K.FASEN.find((f) => f.id === fase).naam}" is vrijgegeven (baseline). Dien een wijzigingsverzoek in om dit te wijzigen.`);
  }
  const itemData = (soort, d) => {
    if (!d || typeof d !== "object" || Array.isArray(d)) throw fout(400, "Ongeldige gegevens");
    if (JSON.stringify(d).length > 400000) throw fout(413, "Item is te groot");
    const schoon = { ...d }; for (const k of ["niveauVoor", "niveauNa", "Rvoor", "Rna", "plr", "plBehaald", "plFouten", "voldoet"]) delete schoon[k];
    if (soort === "berekening") { delete schoon.resultaat; delete schoon.oordeel; delete schoon.stappen; delete schoon.samenvatting; }
    return schoon;
  };
  app.post("/api/projecten/:id/items", schrijf, h((req, res) => {
    const p = laad(req.params.id); const soort = req.body.soort;
    if (!SOORTEN.includes(soort)) throw fout(400, "Onbekende soort");
    if (soort === "berekening") throw fout(400, "Gebruik de rekenmodule om een berekening vast te leggen");
    controleerBevriezing(p, soort);
    const basis = { status: soort === "wijziging" ? "ingediend" : soort === "actie" ? "open" : "concept", ...itemData(soort, req.body.data) };
    const it = db.maakItem(p.id, soort, afleiden(soort, basis), req.user.id);
    db.audit(req.user.id, p.id, `${soort} aangemaakt`, `${it.nummer} ${it.titel || it.tekst || it.omschrijving || it.naam || ""}`);
    res.status(201).json(it);
  }));
  app.post("/api/projecten/:id/items/bulk", schrijf, h((req, res) => {
    const p = laad(req.params.id); const soort = req.body.soort;
    if (!["eis", "gevaar"].includes(soort)) throw fout(400, "Bulk alleen voor eisen en gevaren");
    controleerBevriezing(p, soort);
    const lijst = (req.body.items || []).slice(0, 50);
    const gemaakt = db.tx(() => lijst.map((d) => db.maakItem(p.id, soort, afleiden(soort, { status: "concept", bronAi: true, ...itemData(soort, d) }), req.user.id)));
    db.audit(req.user.id, p.id, `${soort} overgenomen uit AI-voorstel`, gemaakt.map((x) => x.nummer).join(", "));
    res.status(201).json(gemaakt);
  }));
  app.patch("/api/items/:id", schrijf, h((req, res) => {
    const it = db.item(req.params.id); if (!it) throw fout(404, "Niet gevonden");
    const p = laad(db.itemProject(it.id));
    controleerBevriezing(p, it.soort);
    const data = itemData(it.soort, req.body.data);
    if (it.soort === "berekening" && data.review && data.review !== it.review) {
      if (!MAG_KEUREN.includes(req.user.rol)) throw fout(403, "Alleen een reviewer mag berekeningen beoordelen");
      if (it.created_by === req.user.id) throw fout(403, "Vier-ogenprincipe: beoordeel niet je eigen berekening");
      data.reviewDoor = req.user.naam; data.reviewOp = nu();
    }
    if (it.soort === "document" && data.status === "goedgekeurd" && it.status !== "goedgekeurd") {
      if (!MAG_KEUREN.includes(req.user.rol)) throw fout(403, "Alleen een reviewer mag documenten goedkeuren");
      if (it.created_by === req.user.id) throw fout(403, "Vier-ogenprincipe: keur niet je eigen document goed");
      data.goedgekeurdDoor = req.user.naam; data.goedgekeurdOp = nu();
    }
    if (it.soort === "document" && data.inhoud !== undefined && data.inhoud !== it.inhoud && it.status === "goedgekeurd") data.status = "concept";
    if (it.soort === "wijziging" && data.status && data.status !== it.status) throw fout(400, "Gebruik de besluitknop om de status van een wijziging te veranderen");
    const n = db.werkItemBij(it.id, afleiden(it.soort, { ...it, ...data }), req.user.id, req.body.versie);
    db.audit(req.user.id, p.id, `${it.soort} gewijzigd`, `${it.nummer}: ${Object.keys(data).join(", ")}`);
    res.json(n);
  }));
  app.delete("/api/items/:id", schrijf, h((req, res) => {
    const it = db.item(req.params.id); if (!it) throw fout(404, "Niet gevonden");
    const p = laad(db.itemProject(it.id)); controleerBevriezing(p, it.soort);
    db.verwijderItem(it.id); db.audit(req.user.id, p.id, `${it.soort} verwijderd`, it.nummer);
    res.json({ ok: true });
  }));
  app.get("/api/items/:id/revisies", h((req, res) => res.json(db.revisies(req.params.id))));

  /* ---------- Berekeningen ---------- */
  app.post("/api/reken", h((req, res) => res.json(reken(req.body.module, { ...(req.body.invoer || {}) }))));
  app.post("/api/projecten/:id/berekeningen", schrijf, h((req, res) => {
    const p = laad(req.params.id); controleerBevriezing(p, "berekening");
    const r = reken(req.body.module, { ...(req.body.invoer || {}) });
    const it = db.maakItem(p.id, "berekening", { titel: tekst(req.body.titel, 200) || r.naam, ...r, review: "open", koppeling: tekst(req.body.koppeling, 100) }, req.user.id);
    db.audit(req.user.id, p.id, "berekening vastgelegd", `${it.nummer} ${r.naam}: ${r.samenvatting}`);
    res.status(201).json(it);
  }));

  /* ---------- Gates ---------- */
  const faseOk = (f) => { if (!FASE_IDS.includes(f)) throw fout(400, "Onbekende fase"); return f; };
  function zetGates(p, gates, gebruiker, actie) {
    const n = db.werkProjectBij(p.id, { gates, fase: huidigeFase(gates) });
    db.audit(gebruiker.id, p.id, actie);
    return n;
  }
  app.post("/api/projecten/:id/gates/:fase/checklist", schrijf, h((req, res) => {
    const p = laad(req.params.id); const f = faseOk(req.params.fase);
    const items = K.FASEN.find((x) => x.id === f).checklist; if (!items.includes(req.body.tekst)) throw fout(400, "Onbekend checklistpunt");
    if (p.gates[f]?.status === "goedgekeurd") throw fout(423, "Fase is al vrijgegeven");
    const g = { ...(p.gates[f] || {}) }; g.checklist = { ...(g.checklist || {}), [req.body.tekst]: req.body.waarde ? { door: req.user.naam, op: nu() } : undefined };
    if (!req.body.waarde) delete g.checklist[req.body.tekst];
    res.json(volledig(zetGates(p, { ...p.gates, [f]: g }, req.user, `checklist ${f}: ${req.body.waarde ? "✓" : "✗"} ${req.body.tekst}`)));
  }));
  app.post("/api/projecten/:id/gates/:fase/aanvragen", schrijf, h((req, res) => {
    const p = laad(req.params.id); const f = faseOk(req.params.fase);
    const vorige = FASE_IDS[FASE_IDS.indexOf(f) - 1];
    if (vorige && p.gates[vorige]?.status !== "goedgekeurd") throw fout(409, "De vorige fase is nog niet vrijgegeven");
    const pp = { ...p, regime: K.regime(p.datumInHandel) };
    const k = gateKlaar(pp, db.items(p.id), f);
    if (!k.klaar) throw fout(409, `Nog niet gereed: ${k.open.join("; ")}`);
    const g = { ...(p.gates[f] || {}), status: "aangevraagd", aangevraagdDoor: req.user.id, aangevraagdNaam: req.user.naam, aangevraagdOp: nu(), opmerking: tekst(req.body.opmerking, 2000) };
    res.json(volledig(zetGates(p, { ...p.gates, [f]: g }, req.user, `gate ${f} ter goedkeuring aangeboden`)));
  }));
  app.post("/api/projecten/:id/gates/:fase/besluit", h((req, res) => {
    if (!MAG_KEUREN.includes(req.user.rol)) throw fout(403, "Alleen een reviewer of beheerder mag een gate vrijgeven");
    const p = laad(req.params.id); const f = faseOk(req.params.fase);
    const g = p.gates[f];
    if (g?.status !== "aangevraagd") throw fout(409, "Deze gate is niet ter goedkeuring aangeboden");
    if (g.aangevraagdDoor === req.user.id) throw fout(403, "Vier-ogenprincipe: een ander dan de aanvrager moet de gate beoordelen");
    const besluit = req.body.besluit === "goedgekeurd" ? "goedgekeurd" : "afgekeurd";
    if (besluit === "goedgekeurd") {
      const k = gateKlaar({ ...p, regime: K.regime(p.datumInHandel) }, db.items(p.id), f);
      if (!k.klaar) throw fout(409, `Criteria niet meer gehaald: ${k.open.join("; ")}`);
    }
    const ng = { ...g, status: besluit, besluitDoor: req.user.naam, besluitOp: nu(), besluitOpmerking: tekst(req.body.opmerking, 2000) };
    if (besluit === "goedgekeurd") ng.baseline = db.maakBaseline(p.id, f, { project: p, items: db.items(p.id) }, req.user.id);
    res.json(volledig(zetGates(p, { ...p.gates, [f]: ng }, req.user, `gate ${f} ${besluit}${ng.besluitOpmerking ? `: ${ng.besluitOpmerking}` : ""}`)));
  }));

  /* ---------- Wijzigingsbeheer ---------- */
  app.post("/api/items/:id/besluit", h((req, res) => {
    if (!MAG_KEUREN.includes(req.user.rol)) throw fout(403, "Alleen een reviewer of beheerder beslist over wijzigingen");
    const it = db.item(req.params.id); if (!it || it.soort !== "wijziging") throw fout(404, "Wijziging niet gevonden");
    const p = laad(db.itemProject(it.id));
    const besluit = req.body.besluit;
    const overgang = { ingediend: ["goedgekeurd", "afgewezen"], goedgekeurd: ["afgerond"] };
    if (!overgang[it.status]?.includes(besluit)) throw fout(409, `Van "${it.status}" naar "${besluit}" is niet toegestaan`);
    if (besluit === "goedgekeurd" && it.created_by === req.user.id) throw fout(403, "Vier-ogenprincipe: keur niet je eigen wijzigingsverzoek goed");
    const extra = { status: besluit, [`${besluit}Door`]: req.user.naam, [`${besluit}Op`]: nu(), besluitOpmerking: tekst(req.body.opmerking, 2000) };
    const n = db.werkItemBij(it.id, extra, req.user.id);
    if (besluit === "goedgekeurd") {
      // Vroegste van: fase die de indiener opgaf en fase uit de impactanalyse.
      const kandidaten = [it.impact?.vroegsteFase, it.vanafFase].filter((f) => FASE_IDS.includes(f));
      const vanaf = kandidaten.length ? kandidaten.sort((x, y) => FASE_IDS.indexOf(x) - FASE_IDS.indexOf(y))[0] : "detail";
      zetGates(p, heropen(p.gates, vanaf, `${it.nummer} ${it.titel}`), req.user, `wijziging ${it.nummer} goedgekeurd; fasen vanaf ${vanaf} heropend`);
      for (const a of (it.impact?.acties || []).slice(0, 15)) db.maakItem(p.id, "actie", { titel: a, status: "open", wijziging: it.nummer }, req.user.id);
    } else db.audit(req.user.id, p.id, `wijziging ${it.nummer} ${besluit}`);
    res.json(n);
  }));

  /* ---------- AI ---------- */
  const ctx = (id) => { const p = laad(id); return { p: { ...p, regime: K.regime(p.datumInHandel) }, items: db.items(id) }; };
  app.post("/api/projecten/:id/ai/eisen", schrijf, h(async (req, res) => { const { p, items } = ctx(req.params.id); res.json(await AI.eisenVoorstel(p, items)); }));
  app.post("/api/projecten/:id/ai/gevaren", schrijf, h(async (req, res) => { const { p, items } = ctx(req.params.id); const r = await AI.gevarenVoorstel(p, items); res.json({ ...r, gevaren: r.gevaren.map(AI.verrijkGevaar) }); }));
  app.post("/api/projecten/:id/ai/normen", schrijf, h(async (req, res) => { const { p, items } = ctx(req.params.id); res.json(await AI.normenAdvies(p, items)); }));
  app.post("/api/projecten/:id/ai/review/:fase", h(async (req, res) => { const { p, items } = ctx(req.params.id); const r = await AI.gateReview(p, items, faseOk(req.params.fase)); db.audit(req.user.id, p.id, `AI-review fase ${req.params.fase}`, `${r.bron}: ${r.oordeel}`); res.json(r); }));
  app.post("/api/projecten/:id/ai/document/:dossierId", schrijf, h(async (req, res) => {
    // De conformiteitsverklaring is juridische tekst: altijd uit een vast sjabloon, nooit door AI geformuleerd.
    if (req.params.dossierId === "verklaring") { const v = volledig(laad(req.params.id)); return res.json({ bron: "sjabloon", titel: v.dossier.find((d) => d.id === "verklaring").titel, inhoud: verklaringTekst(v, K) }); }
    const { p, items } = ctx(req.params.id); res.json(await AI.documentConcept(p, items, tekst(req.params.dossierId, 60)));
  }));
  app.post("/api/items/:id/ai/impact", schrijf, h(async (req, res) => {
    const it = db.item(req.params.id); if (!it || it.soort !== "wijziging") throw fout(404, "Wijziging niet gevonden");
    const { p, items } = ctx(db.itemProject(it.id));
    const r = await AI.wijzigingImpact(p, items, it);
    const n = db.werkItemBij(it.id, { impact: { ...r, op: nu() } }, req.user.id);
    db.audit(req.user.id, p.id, `impactanalyse ${it.nummer}`, r.bron);
    res.json(n);
  }));

  app.get("/api/projecten/:id/copilot", h((req, res) => { laad(req.params.id); res.json(db.chat(req.params.id)); }));
  app.delete("/api/projecten/:id/copilot", schrijf, h((req, res) => { db.wisChat(req.params.id); res.json({ ok: true }); }));
  app.post("/api/projecten/:id/copilot", h(async (req, res) => {
    const { p, items } = ctx(req.params.id);
    const vraag = tekst(req.body.vraag, 20000); if (!vraag) throw fout(400, "Stel een vraag");
    const historie = db.chat(p.id, 20);
    db.zetChat(p.id, req.user.id, "gebruiker", vraag);
    res.set({ "Content-Type": "text/event-stream; charset=utf-8", "Cache-Control": "no-store", "X-Accel-Buffering": "no" });
    res.flushHeaders();
    const stuur = (o) => res.write(`data: ${JSON.stringify(o)}\n\n`);
    try {
      const antwoord = await AI.copilot(p, items, historie, vraag, (d) => stuur({ d }));
      db.zetChat(p.id, null, "copilot", antwoord);
      stuur({ klaar: true });
    } catch (e) {
      console.error("[ai] copilot:", e.message);
      stuur({ fout: "De copilot is nu niet bereikbaar. Probeer het later opnieuw." });
    }
    res.end();
  }));

  /* ---------- Export, audit ---------- */
  app.get("/api/projecten/:id/audit", h((req, res) => { laad(req.params.id); res.json(db.auditLijst(req.params.id)); }));
  app.get("/api/projecten/:id/dossier.html", h((req, res) => {
    const v = volledig(laad(req.params.id));
    res.set("Content-Type", "text/html; charset=utf-8").set("Content-Security-Policy", "default-src 'none'; style-src 'unsafe-inline'; img-src 'self'").send(dossierHtml(v, K));
  }));
  app.get("/api/projecten/:id/export.json", h((req, res) => {
    const v = volledig(laad(req.params.id));
    res.set("Content-Disposition", `attachment; filename="${v.project.code}.json"`).json({ ...v, audit: db.auditLijst(v.project.id, 5000), geexporteerd: nu(), versie: VERSIE });
  }));

  /* ---------- Frontend ---------- */
  if (fs.existsSync(DIST)) {
    app.use(express.static(DIST, { index: false, maxAge: "1h" }));
    app.get(/^(?!\/api\/).*/, (req, res) => res.sendFile(path.join(DIST, "index.html")));
  }
  app.use("/api", (req, res) => res.status(404).json({ fout: "Onbekende route" }));
  // eslint-disable-next-line no-unused-vars
  app.use((e, req, res, next) => {
    const status = e.status || (e.type === "entity.parse.failed" ? 400 : 500);
    if (status >= 500) console.error(e);
    res.status(status).json({ fout: status >= 500 ? "Er ging iets mis op de server" : e.message });
  });
  app.locals.db = db;
  return app;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const PORT = Number(process.env.PORT || 8080);
  maakApp().listen(PORT, () => console.log(`Clearwork Engineering ${VERSIE} op poort ${PORT} — AI ${AI.AI_ACTIEF ? `aan (${AI.MODEL})` : "uit (regelgebaseerd)"}`));
}
