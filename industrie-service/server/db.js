// Opslaglaag: SQLite (ingebouwd in Node, geen native build nodig).
// Elke collectie (aanvragen, bonnen, bezetting, ...) is één JSON-document met een versienummer.
// Daarnaast een activiteitenlog en een tabel voor foto's.
import { DatabaseSync } from "node:sqlite";
import fs from "node:fs";
import path from "node:path";

export const COLLECTIES = ["aanvragen", "bonnen", "bezetting", "reserveringen", "medewerkers", "materieel", "opdrachten", "klanten"];

export function openDb(dataDir) {
  fs.mkdirSync(dataDir, { recursive: true });
  const db = new DatabaseSync(path.join(dataDir, "industrie-service.db"));
  db.exec(`
    PRAGMA journal_mode = WAL;
    PRAGMA synchronous = NORMAL;
    CREATE TABLE IF NOT EXISTS collecties (
      naam TEXT PRIMARY KEY,
      data TEXT NOT NULL,
      versie INTEGER NOT NULL DEFAULT 1,
      gewijzigd TEXT NOT NULL DEFAULT (datetime('now'))
    );
    CREATE TABLE IF NOT EXISTS activiteit (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      tijd TEXT NOT NULL DEFAULT (datetime('now')),
      rol TEXT,
      tekst TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS bijlagen (
      id TEXT PRIMARY KEY,
      mime TEXT NOT NULL,
      naam TEXT NOT NULL,
      data BLOB NOT NULL,
      tijd TEXT NOT NULL DEFAULT (datetime('now'))
    );
    CREATE TABLE IF NOT EXISTS fotos (
      id TEXT PRIMARY KEY,
      mime TEXT NOT NULL,
      data BLOB NOT NULL,
      bon TEXT,
      soort TEXT,
      tijd TEXT NOT NULL DEFAULT (datetime('now'))
    );
  `);

  const qAlle = db.prepare("SELECT naam, data, versie FROM collecties");
  const qEen = db.prepare("SELECT data, versie FROM collecties WHERE naam = ?");
  const qZet = db.prepare(`INSERT INTO collecties (naam, data, versie) VALUES (?, ?, 1)
    ON CONFLICT(naam) DO UPDATE SET data = excluded.data, versie = collecties.versie + 1, gewijzigd = datetime('now')`);
  const qLog = db.prepare("INSERT INTO activiteit (rol, tekst) VALUES (?, ?)");
  const qLogLijst = db.prepare("SELECT id, tijd, rol, tekst FROM activiteit ORDER BY id DESC LIMIT ?");
  const qFotoZet = db.prepare("INSERT INTO fotos (id, mime, data, bon, soort) VALUES (?, ?, ?, ?, ?)");
  const qFoto = db.prepare("SELECT mime, data FROM fotos WHERE id = ?");
  const qBijlageZet = db.prepare("INSERT INTO bijlagen (id, mime, naam, data) VALUES (?, ?, ?, ?)");
  const qBijlage = db.prepare("SELECT mime, naam, data FROM bijlagen WHERE id = ?");

  return {
    alles() {
      const uit = {};
      const versies = {};
      for (const r of qAlle.all()) {
        uit[r.naam] = JSON.parse(r.data);
        versies[r.naam] = r.versie;
      }
      return { data: uit, versies };
    },
    zet(naam, waarde) {
      qZet.run(naam, JSON.stringify(waarde));
      return qEen.get(naam).versie;
    },
    log(rol, tekst) {
      const r = qLog.run(rol || null, String(tekst).slice(0, 500));
      return { id: Number(r.lastInsertRowid), tijd: new Date().toISOString(), rol, tekst };
    },
    activiteit(n = 50) {
      return qLogLijst.all(n).map((r) => ({ ...r, tijd: r.tijd.replace(" ", "T") + "Z" }));
    },
    zetFoto(id, mime, buf, bon, soort) { qFotoZet.run(id, mime, buf, bon || null, soort || null); },
    foto(id) { return qFoto.get(id); },
    zetBijlage(id,mime,naam,buf) { qBijlageZet.run(id,mime,naam,buf); },
    bijlage(id) { return qBijlage.get(id); },
    reset() {
      db.exec("DELETE FROM collecties; DELETE FROM activiteit; DELETE FROM fotos; DELETE FROM bijlagen;");
    },
    sluit() { db.close(); },
  };
}
