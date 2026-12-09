import { test, after } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { maakApp } from "./index.js";
import { intakeZonderAi } from "./ai.js";

process.env.DEMO_ACCOUNTS = "1";
const dir = fs.mkdtempSync(path.join(os.tmpdir(), "is-test-"));
const app = maakApp({ dataDir: dir });
const server = app.listen(0);
const basis = `http://127.0.0.1:${server.address().port}`;
after(() => { app.locals.sluit(); server.close(); fs.rmSync(dir, { recursive: true, force: true }); });

// Alle legacy-routes vereisen nu een sessie; de tests loggen in als management.
const tokens = {};
async function inlog(email) {
  if (tokens[email]) return tokens[email];
  const r = await globalThis.fetch(`${basis}/api/workspace/login`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email, password: "ClearworkDemo2026!" }) });
  assert.equal(r.status, 200, `login ${email}`);
  return (tokens[email] = (await r.json()).token);
}
const alsRol = (email) => async (url, opts = {}) => globalThis.fetch(url, { ...opts, headers: { ...(opts.headers || {}), Authorization: `Bearer ${await inlog(email)}` } });
const fetch = alsRol("management@demo.clearwork.local");
const klantFetch = alsRol("klant@demo.clearwork.local");
const deltaFetch = alsRol("klant.delta-coatings@demo.clearwork.local");
const ploegFetch = alsRol("buitendienst@demo.clearwork.local");
const json = (data) => ({ method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ data }) });

test("zonder sessie geen toegang tot de gedeelde data", async () => {
  assert.equal((await globalThis.fetch(`${basis}/api/state`)).status, 401);
  assert.equal((await globalThis.fetch(`${basis}/api/export`)).status, 401);
  assert.equal((await globalThis.fetch(`${basis}/api/health`)).status, 200);
});

test("klantenbestand wordt met fabriekspaspoorten geseed", async () => {
  const s = await fetch(`${basis}/api/state`).then((r) => r.json());
  assert.ok(s.data.klanten.length >= 8);
  const nc = s.data.klanten.find((k) => k.id === "noordchem");
  assert.equal(nc.toegang.poort, "Poort 3");
  assert.ok(nc.producten.some((p) => p.asn));
  assert.equal(s.seeden, true);
});

test("klant ziet alleen eigen bedrijf en kan andermans aanvragen niet overschrijven", async () => {
  await fetch(`${basis}/api/state/aanvragen`, json([{ nr: "AV-2026-0400", klant: "Delta Coatings", status: "nieuw" }, { nr: "AV-2026-0401", klant: "NoordChem B.V.", status: "ingepland" }]));
  await fetch(`${basis}/api/state/medewerkers`, json([{ id: "x", naam: "Geheim" }]));
  const s = await klantFetch(`${basis}/api/state`).then((r) => r.json());
  assert.deepEqual(s.data.aanvragen.map((a) => a.nr), ["AV-2026-0401"]);
  assert.deepEqual(s.data.klanten.map((k) => k.id), ["noordchem"]);
  assert.deepEqual(s.data.medewerkers, []);
  assert.equal(s.seeden, false);
  // Klant voegt een aanvraag toe met een nummer dat al bij een andere klant hoort en probeert status te wijzigen.
  const r = await klantFetch(`${basis}/api/state/aanvragen`, json([{ nr: "AV-2026-0400", klant: "NoordChem B.V.", status: "ingepland" }, { nr: "AV-2026-0401", klant: "NoordChem B.V.", status: "afgewezen" }])).then((x) => x.json());
  assert.equal(r.data.length, 2);
  const nieuw = r.data.find((a) => a.nr !== "AV-2026-0401");
  assert.notEqual(nieuw.nr, "AV-2026-0400");
  assert.equal(nieuw.status, "nieuw");
  assert.equal(r.data.find((a) => a.nr === "AV-2026-0401").status, "ingepland");
  const intern = await fetch(`${basis}/api/state`).then((x) => x.json());
  assert.ok(intern.data.aanvragen.some((a) => a.nr === "AV-2026-0400" && a.klant === "Delta Coatings"));
  assert.equal((await klantFetch(`${basis}/api/state/medewerkers`, json([]))).status, 403);
  assert.equal((await klantFetch(`${basis}/api/export`)).status, 403);
  const d = await deltaFetch(`${basis}/api/state`).then((x) => x.json());
  assert.deepEqual(d.data.aanvragen.map((a) => a.nr), ["AV-2026-0400"]);
});

test("klant beheert eigen fabriekspaspoort, maar niet naam of andere klanten", async () => {
  const s = await klantFetch(`${basis}/api/state`).then((r) => r.json());
  const eigen = { ...s.data.klanten[0], naam: "Gekaapt", toegang: { ...s.data.klanten[0].toegang, poort: "Poort 5" } };
  await klantFetch(`${basis}/api/state/klanten`, json([eigen, { id: "delta-coatings", naam: "X" }]));
  const intern = await fetch(`${basis}/api/state`).then((x) => x.json());
  const nc = intern.data.klanten.find((k) => k.id === "noordchem");
  assert.equal(nc.toegang.poort, "Poort 5");
  assert.equal(nc.naam, "NoordChem B.V.");
  assert.equal(intern.data.klanten.find((k) => k.id === "delta-coatings").naam, "Delta Coatings B.V.");
});

test("buitendienst mag bonnen schrijven maar geen planning of reset", async () => {
  assert.equal((await ploegFetch(`${basis}/api/state/bonnen`, json([]))).status, 200);
  assert.equal((await ploegFetch(`${basis}/api/state/bezetting`, json({}))).status, 403);
  assert.equal((await ploegFetch(`${basis}/api/reset`, { method: "POST" })).status, 403);
});

test("collectie opslaan en teruglezen, versie loopt op", async () => {
  const zet = (data) => fetch(`${basis}/api/state/aanvragen`, { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ data }) }).then((r) => r.json());
  const v1 = (await zet([{ nr: "AV-1" }])).versie;
  assert.equal((await zet([{ nr: "AV-1" }, { nr: "AV-2" }])).versie, v1 + 1);
  const s = await fetch(`${basis}/api/state`).then((r) => r.json());
  assert.deepEqual(s.data.aanvragen.map((a) => a.nr), ["AV-1", "AV-2"]);
});

test("onbekende collectie wordt geweigerd", async () => {
  const r = await fetch(`${basis}/api/state/hack`, { method: "PUT", headers: { "Content-Type": "application/json" }, body: "{\"data\":1}" });
  assert.equal(r.status, 404);
});

test("foto uploaden en ophalen", async () => {
  const jpeg = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3, 0xff, 0xd9]);
  const r = await fetch(`${basis}/api/fotos?bon=WB-1&soort=voor`, { method: "POST", headers: { "Content-Type": "image/jpeg" }, body: jpeg }).then((x) => x.json());
  const terug = await fetch(basis + r.url);
  assert.equal(terug.headers.get("content-type"), "image/jpeg");
  assert.deepEqual(Buffer.from(await terug.arrayBuffer()), jpeg);
});

test("veiligheidsbijlage upload, ophalen en content-validatie", async () => {
  const bestand = Buffer.from('%PDF-1.6\n% test bijlage\n');
  const up = await fetch(`${basis}/api/bijlagen`, {method: 'POST', headers: {'Content-Type':'application/pdf','X-Bestandsnaam':'veiligheidsblad.pdf'},body:bestand});
  assert.equal(up.status,201);
  const info=await up.json();
  assert.equal(info.naam,'veiligheidsblad.pdf');
  const gehaald=await fetch(basis+info.url);
  assert.equal(gehaald.headers.get('x-content-type-options'),'nosniff');
  assert.equal(gehaald.headers.get('content-type'),'application/pdf');
  assert.deepEqual(Buffer.from(await gehaald.arrayBuffer()),bestand);
  const vervalst=await fetch(`${basis}/api/bijlagen`,{method:'POST',headers:{'Content-Type':'application/pdf'},body:Buffer.from('NOT A REAL PDF')});
  assert.equal(vervalst.status,415);
});

test("intake herkent aanvullende diensten van Industrie Service",()=> {
  assert.equal(intakeZonderAi('Kunnen jullie onze filters vervangen tijdens de stop?').werksoort,'filter');
  assert.equal(intakeZonderAi('Wij zoeken een veegmachine voor het bedrijfsterrein').werksoort,'vegen');
  assert.equal(intakeZonderAi('Graag sneeuwruimen en gladheid bestrijden').werksoort,'winter');
  assert.equal(intakeZonderAi('Vuurvastwerkzaamheden in oven 3').werksoort,'vuurvast');
  assert.equal(intakeZonderAi('Hulp bij slopen en sorteren').werksoort,'sloop');
});

test("activiteit wordt gelogd", async () => {
  await fetch(`${basis}/api/meld`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ rol: "ploeg", tekst: "WB-1 getekend" }) });
  const lijst = await fetch(`${basis}/api/activiteit`).then((r) => r.json());
  assert.match(lijst[0].tekst, /WB-1 getekend$/);
});

test("intake zonder AI herkent spoed, installatie, product en telefoon", async () => {
  const r = await fetch(`${basis}/api/ai/intake`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ tekst: "Spoed, TK-101 lekt natronloog, mangat open. Bel Jan Veldkamp 06 12 34 56 78" }) }).then((x) => x.json());
  assert.equal(r.velden.mode, "spoed");
  assert.equal(r.velden.asset, "TK-101");
  assert.equal(r.velden.product, "Natronloog 50% (NaOH)");
  assert.equal(r.velden.besloten, "ja");
  assert.equal(r.velden.goedkeurderTel, "06 12 34 56 78");
  assert.equal(intakeZonderAi("Hendriks van Eemsport Chemicals: riool verstopt").werksoort, "riool");
});

test("reset leegt alles en zet het klantenbestand terug", async () => {
  await fetch(`${basis}/api/reset`, { method: "POST" });
  const s = await fetch(`${basis}/api/state`).then((r) => r.json());
  assert.deepEqual(Object.keys(s.data), ["klanten"]);
  assert.equal(s.data.klanten.find((k) => k.id === "noordchem").toegang.poort, "Poort 3");
});
