import { test, after } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { maakApp } from "./index.js";
import { intakeZonderAi } from "./ai.js";

const dir = fs.mkdtempSync(path.join(os.tmpdir(), "is-test-"));
const app = maakApp({ dataDir: dir });
const server = app.listen(0);
const basis = `http://127.0.0.1:${server.address().port}`;
after(() => { app.locals.sluit(); server.close(); fs.rmSync(dir, { recursive: true, force: true }); });

test("collectie opslaan en teruglezen, versie loopt op", async () => {
  const zet = (data) => fetch(`${basis}/api/state/aanvragen`, { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ data }) }).then((r) => r.json());
  assert.equal((await zet([{ nr: "AV-1" }])).versie, 1);
  assert.equal((await zet([{ nr: "AV-1" }, { nr: "AV-2" }])).versie, 2);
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
  assert.equal(lijst[0].tekst, "WB-1 getekend");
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

test("reset leegt alles", async () => {
  await fetch(`${basis}/api/reset`, { method: "POST" });
  const s = await fetch(`${basis}/api/state`).then((r) => r.json());
  assert.deepEqual(s.data, {});
});
