import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { appPool, owner, teardown } from "../helpers";
import { assertReady } from "@/server/readiness";

beforeAll(async () => {
  const result = await owner.query<{ name: string }>("SELECT current_database() AS name");
  if (!result.rows[0].name.endsWith("_test")) throw new Error("Readiness regression tests require a dedicated _test database.");
});
afterAll(teardown);

describe("Database readiness using the actual application role", () => {
  it("accepts the migrated database with the restricted app role", async () => {
    await expect(assertReady(appPool)).resolves.toBeUndefined();
  });

  it("refuses the database owner as a web connection", async () => {
    await expect(assertReady(owner)).rejects.toThrow("readiness_database_role");
  });

  it("prevents the web role from changing migration history", async () => {
    await expect(appPool.query("UPDATE schema_migrations SET name=name WHERE false")).rejects.toMatchObject({ code: "42501" });
    await expect(appPool.query("DELETE FROM schema_migrations WHERE false")).rejects.toMatchObject({ code: "42501" });
    expect((await appPool.query("SELECT name FROM schema_migrations WHERE name='005_operational_safety.sql'")).rowCount).toBe(1);
  });

  it("detects a disabled row-security policy instead of reporting a healthy app", async () => {
    try {
      await owner.query("ALTER TABLE messages DISABLE ROW LEVEL SECURITY");
      await expect(assertReady(appPool)).rejects.toThrow("readiness_row_security");
    } finally {
      await owner.query("ALTER TABLE messages ENABLE ROW LEVEL SECURITY");
    }
    await expect(assertReady(appPool)).resolves.toBeUndefined();
  });

  it("detects accidentally granted migration write privileges", async () => {
    try {
      await owner.query("GRANT UPDATE ON schema_migrations TO frendie_app");
      await expect(assertReady(appPool)).rejects.toThrow("readiness_permissions");
    } finally {
      await owner.query("REVOKE UPDATE ON schema_migrations FROM frendie_app");
    }
    await expect(assertReady(appPool)).resolves.toBeUndefined();
  });
});
