import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { spawn } from "node:child_process";
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { owner, teardown } from "../helpers";

const source = resolve("scripts/migrate.ts");
const tsx = resolve("node_modules/tsx/dist/loader.mjs");
const fixture = mkdtempSync(join(tmpdir(), "frendie-migrations-"));
const migration = join(fixture, "db/migrations/900_release_probe.sql");
const sql = "CREATE TABLE release_migration_probe (id integer PRIMARY KEY);\nSELECT pg_sleep(0.1);";

function run(args: string[] = [], env: Record<string, string> = {}) {
  return new Promise<{ code: number | null; output: string }>((resolveRun, reject) => {
    const child = spawn(process.execPath, ["--import", tsx, source, ...args], {
      cwd: fixture, env: { ...process.env, ...env }, stdio: ["ignore", "pipe", "pipe"],
    });
    let output = "";
    child.stdout.on("data", (value) => { output += value; });
    child.stderr.on("data", (value) => { output += value; });
    child.on("error", reject);
    child.on("close", (code) => resolveRun({ code, output }));
  });
}

beforeAll(async () => {
  cpSync(resolve("db/migrations"), join(fixture, "db/migrations"), { recursive: true });
  await owner.query("DROP TABLE IF EXISTS release_migration_probe");
  await owner.query("DELETE FROM schema_migrations WHERE name='900_release_probe.sql'");
});
afterAll(async () => {
  await owner.query("DROP TABLE IF EXISTS release_migration_probe");
  await owner.query("DELETE FROM schema_migrations WHERE name='900_release_probe.sql'");
  rmSync(fixture, { recursive: true, force: true });
  await teardown();
});

describe("Veilige migraties bij containerstarts", () => {
  it("serialiseert twee gelijktijdige starts en past SQL precies eenmaal toe", async () => {
    writeFileSync(migration, sql);
    const results = await Promise.all([run(), run()]);
    expect(results.map((result) => ({ code: result.code, error: result.code ? result.output : "" }))).toEqual([
      { code: 0, error: "" }, { code: 0, error: "" },
    ]);
    const row = (await owner.query("SELECT checksum_sha256 FROM schema_migrations WHERE name='900_release_probe.sql'")).rows;
    expect(row).toHaveLength(1);
    expect(row[0].checksum_sha256).toMatch(/^[a-f0-9]{64}$/);
    expect((await run()).code).toBe(0);
  });

  it("weigert wijzigingen aan toegepaste SQL en ontbrekende migratiehistorie", async () => {
    writeFileSync(migration, `${sql}\nSELECT 2;`);
    const modified = await run();
    expect(modified.code).toBe(1);
    expect(modified.output).toContain("Toegepaste migratie is gewijzigd");
    rmSync(migration);
    const missing = await run();
    expect(missing.code).toBe(1);
    expect(missing.output).toContain("Toegepaste migratie ontbreekt");
    writeFileSync(migration, sql);
    expect((await run()).code).toBe(0);
  });

  it("legt bestaande historie zonder checksum vast zonder SQL opnieuw uit te voeren", async () => {
    await owner.query("UPDATE schema_migrations SET checksum_sha256=NULL WHERE name='900_release_probe.sql'");
    const result = await run();
    expect(result.code, result.output).toBe(0);
    expect(result.output).toContain("Controlewaarde vastgelegd voor bestaande migratie");
  });

  it("negeert alleen Windows-regeleinden bij de controlewaarde", async () => {
    const text = readFileSync(migration, "utf8");
    writeFileSync(migration, text.replace(/\n/g, "\r\n"));
    expect((await run()).code).toBe(0);
  });

  it("laat de beperkte webrol geen migraties uitvoeren", async () => {
    const result = await run([], { MIGRATION_DATABASE_URL: process.env.DATABASE_URL! });
    expect(result.code).toBe(1);
    expect(result.output).toContain("afzonderlijke frendie_owner-rol");
  });

  it("weigert reset van productie en van een database zonder _test-suffix vóór enige wijziging", async () => {
    const production = await run(["--reset"], { NODE_ENV: "production" });
    expect(production.code).toBe(1);
    expect(production.output).toContain("--reset is alleen toegestaan");
    const app = new URL(process.env.MIGRATION_DATABASE_URL!);
    app.pathname = "/frendie";
    const wrongDatabase = await run(["--reset"], { NODE_ENV: "development", MIGRATION_DATABASE_URL: app.toString() });
    expect(wrongDatabase.code).toBe(1);
    expect(wrongDatabase.output).toContain("--reset is alleen toegestaan");
    expect((await owner.query("SELECT to_regclass('public.users') IS NOT NULL AS ok")).rows[0].ok).toBe(true);
  });
});
