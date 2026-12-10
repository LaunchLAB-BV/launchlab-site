import { test } from "node:test";
import assert from "node:assert/strict";
import { plr, behaaldPl, reken, risico } from "./calc.js";
import { toepasselijkheid, regime } from "./kennis.js";

test("PLr-risicograaf EN ISO 13849-1 bijlage A", () => {
  assert.equal(plr({ S: "S1", F: "F1", P: "P1" }), "a");
  assert.equal(plr({ S: "S1", F: "F2", P: "P2" }), "c");
  assert.equal(plr({ S: "S2", F: "F1", P: "P1" }), "c");
  assert.equal(plr({ S: "S2", F: "F2", P: "P1" }), "d");
  assert.equal(plr({ S: "S2", F: "F2", P: "P2" }), "e");
});

test("behaald PL vereenvoudigde methode", () => {
  assert.equal(behaaldPl({ categorie: "3", mttfd: 50, dc: 95, ccf: 70 }).pl, "d");
  assert.equal(behaaldPl({ categorie: "4", mttfd: 50, dc: 99, ccf: 70 }).pl, "e");
  assert.equal(behaaldPl({ categorie: "B", mttfd: 20, dc: 0, ccf: 0 }).pl, "b");
  assert.equal(behaaldPl({ categorie: "3", mttfd: 50, dc: 95, ccf: 40 }).pl, null); // CCF te laag
  assert.equal(behaaldPl({ categorie: "4", mttfd: 20, dc: 99, ccf: 80 }).pl, null); // cat 4 vraagt MTTFd hoog
});

test("ISO 13855 veiligheidsafstand", () => {
  assert.equal(reken("iso13855_afstand", { T: 0.2, d: 14 }).resultaat["S [mm]"], 400);
  assert.equal(reken("iso13855_afstand", { T: 0.3, d: 30 }).resultaat["S [mm]"], 608); // 2000*0.3+128=728>500 → 1600*0.3+128=608
  assert.equal(reken("iso13855_afstand", { T: 0.01, d: 14 }).resultaat["S [mm]"], 100);
  assert.equal(reken("iso13855_afstand", { T: 0.5, d: 300 }).resultaat["S [mm]"], 1650);
});

test("MTTFd uit B10D", () => {
  const r = reken("mttfd_b10d", { b10d: 2e6, dop: 220, hop: 16, tcyclus: 60 });
  assert.equal(r.resultaat.nop, 211200);
  assert.equal(r.resultaat["MTTFd [jaar]"], 94.7);
});

test("spanningsval en ligger", () => {
  const s = reken("iec60204_spanningsval", { U: 400, I: 32, L: 80, A: 6, cosphi: 0.85, materiaal: "cu" });
  assert.equal(s.oordeel, "voldoet"); assert.ok(s.resultaat["ΔU [%]"] > 3 && s.resultaat["ΔU [%]"] < 4);
  const l = reken("ligger_puntlast", { F: 10, L: 3000, W: 194, I: 1940, fy: 235, gammaM0: 1, grens: 250 }); // IPE 200
  assert.equal(l.resultaat["MEd [kNm]"], 7.5);
  assert.equal(l.oordeel, "voldoet");
});

test("PED-categorie indicatief", () => {
  assert.equal(reken("ped_categorie", { groep: "2", PS: 10, V: 200 }).resultaat.Categorie, "III");
  assert.equal(reken("ped_categorie", { groep: "2", PS: 8, V: 5 }).resultaat.Categorie, "Art. 4 lid 3");
  assert.match(reken("ped_categorie", { groep: "1", PS: 0.3, V: 500 }).resultaat.Categorie, /Buiten/);
});

test("risico-index", () => {
  assert.deepEqual(risico({ Se: 4, Fr: 2, Pr: 1, Av: 3 }), { CI: 6, R: 24, niveau: "middel" });
  assert.equal(risico({ Se: 4, Fr: 3, Pr: 2, Av: 3 }).niveau, "hoog");
  assert.equal(risico({ Se: 1, Fr: 2, Pr: 2, Av: 1 }).niveau, "laag");
  assert.equal(risico({}), null);
});

test("regime-overgang Machineverordening", () => {
  assert.equal(regime("2027-01-19"), "MRL");
  assert.equal(regime("2027-01-20"), "MVO");
  const t = toepasselijkheid({ drukapparatuur: true, atex: true, elektrisch: true }, "2027-06-01");
  assert.ok(t.wetgeving.some((w) => w.id === "PED") && t.wetgeving.some((w) => w.id === "ATEX"));
  assert.ok(t.normen.some((n) => n.code === "EN IEC 60079-serie"));
});
