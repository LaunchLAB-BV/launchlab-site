import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

delete process.env.ANTHROPIC_API_KEY; delete process.env.ANTHROPIC_AUTH_TOKEN;
process.env.DEMO_PASSWORD = "DemoWachtwoord2026!";
const { maakApp } = await import("./index.js");

let server, base, dir;
const jar = {};
async function api(wie, method, url, body) {
  const r = await fetch(base + url, { method, headers: { "content-type": "application/json", ...(jar[wie] ? { cookie: jar[wie] } : {}) }, body: body ? JSON.stringify(body) : undefined });
  const sc = r.headers.get("set-cookie"); if (sc) jar[wie] = sc.split(";")[0];
  const t = await r.text(); let j; try { j = JSON.parse(t); } catch { j = t; }
  return { status: r.status, body: j };
}
const login = (wie, email) => api(wie, "POST", "/api/login", { email, wachtwoord: "DemoWachtwoord2026!" });

before(async () => {
  dir = fs.mkdtempSync(path.join(os.tmpdir(), "eng-"));
  const app = maakApp({ dataDir: dir, demo: true });
  server = app.listen(0); await new Promise((r) => server.once("listening", r));
  base = `http://127.0.0.1:${server.address().port}`;
  assert.equal((await login("eng", "engineer@demo.local")).status, 200);
  assert.equal((await login("rev", "reviewer@demo.local")).status, 200);
});
after(() => { server.close(); fs.rmSync(dir, { recursive: true, force: true }); });

test("zonder sessie geen toegang", async () => {
  assert.equal((await api("anoniem", "GET", "/api/projecten")).status, 401);
  assert.equal((await api("anoniem", "GET", "/api/health")).status, 200);
  assert.equal((await api("x", "POST", "/api/login", { email: "engineer@demo.local", wachtwoord: "fout-wachtwoord" })).status, 401);
});

test("kennisbank en toepasselijkheid", async () => {
  const k = await api("eng", "GET", "/api/kennis");
  assert.ok(k.body.normen.length > 30);
  assert.ok(k.body.fasen.length === 9);
  const p = (await api("eng", "GET", "/api/projecten")).body[0];
  const v = (await api("eng", "GET", `/api/projecten/${p.id}`)).body;
  assert.equal(v.toepasselijkheid.regime, "MVO");
  const codes = v.toepasselijkheid.normen.map((n) => n.code);
  assert.ok(codes.includes("EN ISO 13849-1:2023") && codes.includes("EN ISO 10218-1:2025 / -2:2025"));
  assert.ok(v.toepasselijkheid.wetgeving.some((w) => w.id === "CRA"));
});

test("volledige gate-flow met vier-ogenprincipe en bevriezing", async () => {
  const p = (await api("eng", "POST", "/api/projecten", { naam: "Testmachine", klant: "Test", beoogdGebruik: "Zagen van hout", misbruik: "Zagen van metaal", grenzen: "1 bediener", datumInHandel: "2026-12-31" })).body.project;
  assert.equal(p.regime, "MRL");
  for (const t of ["Klantspecificatie / URS ontvangen en beoordeeld", "Leveringsgrenzen (scope en interfaces) afgesproken", "Projectteam en verantwoordelijkheden bekend"])
    await api("eng", "POST", `/api/projecten/${p.id}/gates/intake/checklist`, { tekst: t, waarde: true });
  // vorige fase niet vrij → eisen-gate kan nog niet
  assert.equal((await api("eng", "POST", `/api/projecten/${p.id}/gates/eisen/aanvragen`, {})).status, 409);
  assert.equal((await api("eng", "POST", `/api/projecten/${p.id}/gates/intake/aanvragen`, {})).status, 200);
  // aanvrager mag niet zelf keuren; engineer mag sowieso niet keuren
  assert.equal((await api("eng", "POST", `/api/projecten/${p.id}/gates/intake/besluit`, { besluit: "goedgekeurd" })).status, 403);
  const ok = await api("rev", "POST", `/api/projecten/${p.id}/gates/intake/besluit`, { besluit: "goedgekeurd" });
  assert.equal(ok.status, 200); assert.equal(ok.body.project.fase, "eisen");
  assert.equal(ok.body.baselines.length, 1);
  // scope ligt vast
  assert.equal((await api("eng", "PATCH", `/api/projecten/${p.id}`, { grenzen: "anders" })).status, 423);

  // eisen-fase: eis toevoegen, gate aanvragen, goedkeuren → eisen bevroren
  await api("eng", "PATCH", `/api/projecten/${p.id}`, { kenmerkenIngevuld: true, kenmerken: { bewegendeDelen: true } });
  const eis = (await api("eng", "POST", `/api/projecten/${p.id}/items`, { soort: "eis", data: { tekst: "Noodstop aanwezig", bron: "EN ISO 13850", verificatie: "beproeving" } })).body;
  assert.equal(eis.nummer, "REQ-001");
  for (const t of ["Toepasselijke wetgeving bevestigd door verantwoordelijke engineer", "Klanteisen en wettelijke eisen zijn traceerbaar vastgelegd"])
    await api("eng", "POST", `/api/projecten/${p.id}/gates/eisen/checklist`, { tekst: t, waarde: true });
  assert.equal((await api("eng", "POST", `/api/projecten/${p.id}/gates/eisen/aanvragen`, {})).status, 200);
  assert.equal((await api("rev", "POST", `/api/projecten/${p.id}/gates/eisen/besluit`, { besluit: "goedgekeurd" })).status, 200);
  assert.equal((await api("eng", "PATCH", `/api/items/${eis.id}`, { data: { tekst: "gewijzigd" } })).status, 423);

  // wijzigingsverzoek → impact → goedkeuring door reviewer → eisen-gate heropend → bewerken mag weer
  const w = (await api("eng", "POST", `/api/projecten/${p.id}/items`, { soort: "wijziging", data: { titel: "Extra noodstop", omschrijving: "Tweede noodstop bij uitvoer", vanafFase: "eisen" } })).body;
  const imp = await api("eng", "POST", `/api/items/${w.id}/ai/impact`);
  assert.equal(imp.status, 200); assert.equal(imp.body.impact.bron, "regels");
  assert.equal((await api("eng", "POST", `/api/items/${w.id}/besluit`, { besluit: "goedgekeurd" })).status, 403);
  assert.equal((await api("rev", "POST", `/api/items/${w.id}/besluit`, { besluit: "goedgekeurd" })).status, 200);
  const na = (await api("eng", "GET", `/api/projecten/${p.id}`)).body;
  assert.notEqual(na.project.gates.eisen.status, "goedgekeurd");
  assert.equal((await api("eng", "PATCH", `/api/items/${eis.id}`, { data: { tekst: "Twee noodstops aanwezig" }, versie: 1 })).status, 200);
  // optimistische vergrendeling
  assert.equal((await api("eng", "PATCH", `/api/items/${eis.id}`, { data: { tekst: "x" }, versie: 1 })).status, 409);
  const rev = (await api("eng", "GET", `/api/items/${eis.id}/revisies`)).body;
  assert.equal(rev.length, 2);
});

test("risico en veiligheidsfunctie worden server-side afgeleid", async () => {
  const p = (await api("eng", "POST", `/api/projecten`, { naam: "Pers" })).body.project;
  const g = (await api("eng", "POST", `/api/projecten/${p.id}/items`, { soort: "gevaar", data: { omschrijving: "Pers", risicoVoor: { Se: 4, Fr: 5, Pr: 4, Av: 5 }, niveauVoor: "laag" } })).body;
  assert.equal(g.niveauVoor, "hoog"); assert.equal(g.Rvoor, 56);
  const sf = (await api("eng", "POST", `/api/projecten/${p.id}/items`, { soort: "veiligheidsfunctie", data: { naam: "Tweehand", S: "S2", F: "F2", P: "P2", categorie: "3", mttfd: 50, dc: 95, ccf: 70, plBehaald: "e" } })).body;
  assert.equal(sf.plr, "e"); assert.equal(sf.plBehaald, "d"); assert.equal(sf.voldoet, false);
});

test("berekening vastleggen en beoordelen (vier ogen)", async () => {
  const p = (await api("eng", "POST", `/api/projecten`, { naam: "Lichtscherm" })).body.project;
  const c = await api("eng", "POST", `/api/projecten/${p.id}/berekeningen`, { module: "iso13855_afstand", invoer: { T: 0.2, d: 14 } });
  assert.equal(c.status, 201); assert.equal(c.body.resultaat["S [mm]"], 400);
  assert.equal((await api("eng", "PATCH", `/api/items/${c.body.id}`, { data: { review: "goedgekeurd" } })).status, 403);
  const r = await api("rev", "PATCH", `/api/items/${c.body.id}`, { data: { review: "goedgekeurd" } });
  assert.equal(r.status, 200); assert.equal(r.body.reviewDoor, "Ruben Reviewer");
});

test("AI-terugval levert voorstellen zonder API-sleutel", async () => {
  const p = (await api("eng", "GET", "/api/projecten")).body.find((x) => x.code === "ENG-2026-001");
  const g = await api("eng", "POST", `/api/projecten/${p.id}/ai/gevaren`);
  assert.equal(g.body.bron, "regels"); assert.ok(g.body.gevaren.length > 0);
  const e = await api("eng", "POST", `/api/projecten/${p.id}/ai/eisen`);
  assert.ok(e.body.eisen.length > 0);
  const d = await api("eng", "POST", `/api/projecten/${p.id}/ai/document/handleiding`);
  assert.match(d.body.inhoud, /Restrisico/);
  const html = await api("eng", "GET", `/api/projecten/${p.id}/dossier.html`);
  assert.match(html.body, /Technisch dossier/); assert.match(html.body, /EU-conformiteitsverklaring/);
  const chat = await fetch(`${base}/api/projecten/${p.id}/copilot`, { method: "POST", headers: { "content-type": "application/json", cookie: jar.eng }, body: JSON.stringify({ vraag: "Wat staat er open?" }) });
  assert.match(await chat.text(), /klaar/);
});

test("rol lezer en CSRF", async () => {
  const b = await api("beh", "POST", "/api/login", { email: "beheer@demo.local", wachtwoord: "DemoWachtwoord2026!" });
  assert.equal(b.status, 200);
  assert.equal((await api("beh", "POST", "/api/gebruikers", { naam: "L", email: "lezer@demo.local", rol: "lezer", wachtwoord: "LeesWachtwoord2026" })).status, 201);
  await api("lez", "POST", "/api/login", { email: "lezer@demo.local", wachtwoord: "LeesWachtwoord2026" });
  assert.equal((await api("lez", "POST", "/api/projecten", { naam: "x" })).status, 403);
  const r = await fetch(`${base}/api/projecten`, { method: "POST", headers: { "content-type": "application/json", cookie: jar.eng, origin: "https://kwaad.example" }, body: "{}" });
  assert.equal(r.status, 403);
});
