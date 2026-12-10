// Opslag: SQLite (ingebouwd in Node 22, geen native build nodig).
// Projecten en gebruikers hebben eigen tabellen; alle engineering-objecten (eisen, gevaren,
// veiligheidsfuncties, berekeningen, documenten, wijzigingen) staan in één tabel `items`
// met een JSON-payload, een versienummer en een volledige revisiegeschiedenis.
import { DatabaseSync } from "node:sqlite";
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";

export const SOORTEN = ["eis", "gevaar", "veiligheidsfunctie", "berekening", "document", "wijziging", "actie"];
const nu = () => new Date().toISOString();

export function openDb(dataDir) {
  fs.mkdirSync(dataDir, { recursive: true });
  const db = new DatabaseSync(path.join(dataDir, "engineering.db"));
  db.exec(`
    PRAGMA journal_mode = WAL;
    PRAGMA synchronous = NORMAL;
    PRAGMA foreign_keys = ON;
    CREATE TABLE IF NOT EXISTS gebruikers(
      id TEXT PRIMARY KEY, naam TEXT NOT NULL, email TEXT NOT NULL UNIQUE, rol TEXT NOT NULL,
      salt TEXT NOT NULL, hash TEXT NOT NULL, actief INTEGER NOT NULL DEFAULT 1, created_at TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS sessies(token_hash TEXT PRIMARY KEY, gebruiker_id TEXT NOT NULL, vervalt TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS projecten(
      id TEXT PRIMARY KEY, code TEXT NOT NULL, naam TEXT NOT NULL, klant TEXT, data TEXT NOT NULL,
      fase TEXT NOT NULL, gates TEXT NOT NULL DEFAULT '{}', eigenaar_id TEXT,
      created_at TEXT NOT NULL, updated_at TEXT NOT NULL, versie INTEGER NOT NULL DEFAULT 1);
    CREATE TABLE IF NOT EXISTS items(
      id TEXT PRIMARY KEY, project_id TEXT NOT NULL REFERENCES projecten(id) ON DELETE CASCADE,
      soort TEXT NOT NULL, nummer TEXT NOT NULL, data TEXT NOT NULL, versie INTEGER NOT NULL DEFAULT 1,
      created_by TEXT, created_at TEXT NOT NULL, updated_at TEXT NOT NULL, verwijderd INTEGER NOT NULL DEFAULT 0);
    CREATE TABLE IF NOT EXISTS revisies(
      id INTEGER PRIMARY KEY AUTOINCREMENT, item_id TEXT NOT NULL, versie INTEGER NOT NULL,
      data TEXT NOT NULL, gebruiker_id TEXT, tijd TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS baselines(
      id TEXT PRIMARY KEY, project_id TEXT NOT NULL REFERENCES projecten(id) ON DELETE CASCADE,
      fase TEXT NOT NULL, snapshot TEXT NOT NULL, gebruiker_id TEXT, tijd TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS audit(
      id INTEGER PRIMARY KEY AUTOINCREMENT, tijd TEXT NOT NULL, gebruiker_id TEXT, project_id TEXT,
      actie TEXT NOT NULL, details TEXT);
    CREATE TABLE IF NOT EXISTS chats(
      id INTEGER PRIMARY KEY AUTOINCREMENT, project_id TEXT NOT NULL REFERENCES projecten(id) ON DELETE CASCADE,
      gebruiker_id TEXT, rol TEXT NOT NULL, tekst TEXT NOT NULL, tijd TEXT NOT NULL);
    CREATE INDEX IF NOT EXISTS idx_items_project ON items(project_id, soort);
    CREATE INDEX IF NOT EXISTS idx_rev_item ON revisies(item_id);
    CREATE INDEX IF NOT EXISTS idx_audit_project ON audit(project_id);
    CREATE INDEX IF NOT EXISTS idx_chats_project ON chats(project_id);
  `);
  const get = (sql, ...p) => db.prepare(sql).get(...p);
  const all = (sql, ...p) => db.prepare(sql).all(...p);
  const run = (sql, ...p) => db.prepare(sql).run(...p);

  const project = (r) => r && ({
    id: r.id, code: r.code, naam: r.naam, klant: r.klant, fase: r.fase, versie: r.versie,
    gates: JSON.parse(r.gates), eigenaar_id: r.eigenaar_id, created_at: r.created_at, updated_at: r.updated_at,
    ...JSON.parse(r.data),
  });
  const item = (r) => r && ({ id: r.id, soort: r.soort, nummer: r.nummer, versie: r.versie, created_at: r.created_at, updated_at: r.updated_at, ...JSON.parse(r.data) });
  const PREFIX = { eis: "REQ", gevaar: "HAZ", veiligheidsfunctie: "SF", berekening: "CALC", document: "DOC", wijziging: "ECR", actie: "ACT" };
  const KERN = ["id", "soort", "nummer", "versie", "created_at", "updated_at"];
  const schoon = (d) => { const o = { ...d }; for (const k of KERN) delete o[k]; return o; };

  return {
    raw: db, get, all, run,
    tx(fn) { db.exec("BEGIN"); try { const r = fn(); db.exec("COMMIT"); return r; } catch (e) { db.exec("ROLLBACK"); throw e; } },
    audit(gebruikerId, projectId, actie, details = "") {
      run("INSERT INTO audit(tijd,gebruiker_id,project_id,actie,details) VALUES(?,?,?,?,?)", nu(), gebruikerId || null, projectId || null, actie, String(details).slice(0, 2000));
    },
    auditLijst(projectId, n = 200) {
      return all(`SELECT a.tijd,a.actie,a.details,g.naam FROM audit a LEFT JOIN gebruikers g ON g.id=a.gebruiker_id
        WHERE a.project_id=? ORDER BY a.id DESC LIMIT ?`, projectId, n);
    },

    /* ---------- projecten ---------- */
    projecten() { return all("SELECT * FROM projecten ORDER BY updated_at DESC").map(project); },
    project(id) { return project(get("SELECT * FROM projecten WHERE id=?", id)); },
    maakProject({ code, naam, klant, data, fase, eigenaarId }) {
      const id = crypto.randomUUID(), t = nu();
      run("INSERT INTO projecten(id,code,naam,klant,data,fase,gates,eigenaar_id,created_at,updated_at) VALUES(?,?,?,?,?,?,?,?,?,?)",
        id, code, naam, klant || "", JSON.stringify(data || {}), fase, "{}", eigenaarId || null, t, t);
      return this.project(id);
    },
    werkProjectBij(id, { naam, klant, data, fase, gates, code }) {
      const p = get("SELECT * FROM projecten WHERE id=?", id);
      if (!p) return null;
      run(`UPDATE projecten SET naam=?,klant=?,code=?,data=?,fase=?,gates=?,updated_at=?,versie=versie+1 WHERE id=?`,
        naam ?? p.naam, klant ?? p.klant, code ?? p.code, data ? JSON.stringify(data) : p.data, fase ?? p.fase,
        gates ? JSON.stringify(gates) : p.gates, nu(), id);
      return this.project(id);
    },
    verwijderProject(id) { run("DELETE FROM projecten WHERE id=?", id); },
    raakProjectAan(id) { run("UPDATE projecten SET updated_at=? WHERE id=?", nu(), id); },

    /* ---------- items ---------- */
    items(projectId, soort) {
      const rows = soort
        ? all("SELECT * FROM items WHERE project_id=? AND soort=? AND verwijderd=0 ORDER BY nummer", projectId, soort)
        : all("SELECT * FROM items WHERE project_id=? AND verwijderd=0 ORDER BY soort, nummer", projectId);
      return rows.map(item);
    },
    item(id) { return item(get("SELECT * FROM items WHERE id=? AND verwijderd=0", id)); },
    itemProject(id) { return get("SELECT project_id FROM items WHERE id=?", id)?.project_id; },
    maakItem(projectId, soort, data, gebruikerId) {
      const id = crypto.randomUUID(), t = nu();
      const n = get("SELECT COUNT(*) AS n FROM items WHERE project_id=? AND soort=?", projectId, soort).n + 1;
      const nummer = `${PREFIX[soort]}-${String(n).padStart(3, "0")}`;
      const d = JSON.stringify(schoon(data));
      run("INSERT INTO items(id,project_id,soort,nummer,data,created_by,created_at,updated_at) VALUES(?,?,?,?,?,?,?,?)", id, projectId, soort, nummer, d, gebruikerId || null, t, t);
      run("INSERT INTO revisies(item_id,versie,data,gebruiker_id,tijd) VALUES(?,?,?,?,?)", id, 1, d, gebruikerId || null, t);
      this.raakProjectAan(projectId);
      return this.item(id);
    },
    werkItemBij(id, data, gebruikerId, verwachteVersie) {
      const r = get("SELECT * FROM items WHERE id=? AND verwijderd=0", id);
      if (!r) return null;
      if (verwachteVersie && Number(verwachteVersie) !== r.versie) {
        throw Object.assign(new Error(`Iemand anders heeft dit item intussen gewijzigd (versie ${r.versie}). Herlaad en probeer opnieuw.`), { status: 409 });
      }
      const samen = JSON.stringify({ ...JSON.parse(r.data), ...schoon(data) });
      const t = nu();
      run("UPDATE items SET data=?,versie=versie+1,updated_at=? WHERE id=?", samen, t, id);
      run("INSERT INTO revisies(item_id,versie,data,gebruiker_id,tijd) VALUES(?,?,?,?,?)", id, r.versie + 1, samen, gebruikerId || null, t);
      this.raakProjectAan(r.project_id);
      return this.item(id);
    },
    verwijderItem(id) { run("UPDATE items SET verwijderd=1, updated_at=? WHERE id=?", nu(), id); },
    revisies(itemId) {
      return all(`SELECT r.versie,r.tijd,r.data,g.naam FROM revisies r LEFT JOIN gebruikers g ON g.id=r.gebruiker_id
        WHERE r.item_id=? ORDER BY r.versie DESC`, itemId).map((r) => ({ ...r, data: JSON.parse(r.data) }));
    },

    /* ---------- baselines (bevroren stand bij vrijgave van een fase) ---------- */
    maakBaseline(projectId, fase, snapshot, gebruikerId) {
      const id = crypto.randomUUID();
      run("INSERT INTO baselines(id,project_id,fase,snapshot,gebruiker_id,tijd) VALUES(?,?,?,?,?,?)", id, projectId, fase, JSON.stringify(snapshot), gebruikerId || null, nu());
      return id;
    },
    baselines(projectId) {
      return all(`SELECT b.id,b.fase,b.tijd,g.naam FROM baselines b LEFT JOIN gebruikers g ON g.id=b.gebruiker_id WHERE b.project_id=? ORDER BY b.tijd DESC`, projectId);
    },

    /* ---------- copilot-gesprekken ---------- */
    chat(projectId, n = 40) { return all("SELECT rol,tekst,tijd FROM chats WHERE project_id=? ORDER BY id DESC LIMIT ?", projectId, n).reverse(); },
    zetChat(projectId, gebruikerId, rol, tekst) { run("INSERT INTO chats(project_id,gebruiker_id,rol,tekst,tijd) VALUES(?,?,?,?,?)", projectId, gebruikerId || null, rol, tekst, nu()); },
    wisChat(projectId) { run("DELETE FROM chats WHERE project_id=?", projectId); },

    sluit() { db.close(); },
  };
}
