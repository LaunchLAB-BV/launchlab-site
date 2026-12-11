import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

const mocked = vi.hoisted(() => ({ login: vi.fn(), tx: vi.fn(), rateLimit: vi.fn() }));
vi.mock("@/server/db", () => ({ tx: mocked.tx }));
vi.mock("@/server/services/auth", () => ({ login: mocked.login, getSessionUser: vi.fn() }));
vi.mock("@/server/ratelimit", () => ({ rateLimit: mocked.rateLimit }));

import { POST } from "@/app/api/dev/demo-session/route";

function request(origin = "http://localhost:3000") {
  return new NextRequest("http://localhost:3000/api/dev/demo-session?next=https://example.com", {
    method: "POST",
    headers: { origin, host: "localhost:3000", "content-type": "application/x-www-form-urlencoded" },
    body: "email=beheer%40demo.frendie.eu&role=admin&next=https%3A%2F%2Fexample.com",
  });
}
const call = (req = request()) => POST(req, { params: Promise.resolve({}) });

beforeEach(() => {
  vi.clearAllMocks();
  vi.stubEnv("NODE_ENV", "development");
  vi.stubEnv("DEMO_MODE", "true");
  mocked.tx.mockResolvedValue(true);
  mocked.login.mockResolvedValue({ userId: "seed-user", token: "normal-session-token", expiresAt: new Date("2026-12-14T12:00:00Z") });
});
afterEach(() => vi.unstubAllEnvs());

describe("Demo-instap HTTP", () => {
  it.each(["production", "test"])("blijft onbereikbaar in %s, ook met DEMO_MODE=true", async (mode) => {
    vi.stubEnv("NODE_ENV", mode);
    const response = await call();
    expect(response.status).toBe(404);
    expect((await call(request("https://example.com"))).status).toBe(404);
    expect(mocked.tx).not.toHaveBeenCalled();
    expect(mocked.login).not.toHaveBeenCalled();
  });

  it("is in productie alleen bereikbaar met een expliciete openbare demo (DEMO_PUBLIC)", async () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("APP_URL", "https://frendie.example");
    vi.stubEnv("DEMO_PUBLIC", "true");
    expect((await call(request("https://frendie.example"))).status).toBe(303);
    vi.stubEnv("DEMO_MODE", "false");
    expect((await call(request("https://frendie.example"))).status).toBe(404);
  });

  it("blijft onbereikbaar zonder expliciete demomodus", async () => {
    vi.stubEnv("DEMO_MODE", "false");
    expect((await call()).status).toBe(404);
    expect(mocked.login).not.toHaveBeenCalled();
  });

  it("maakt geen sessie als het vaste seedaccount ontbreekt of niet geschikt is", async () => {
    mocked.tx.mockResolvedValue(false);
    expect((await call()).status).toBe(404);
    expect(mocked.login).not.toHaveBeenCalled();
  });

  it("negeert aangeleverde identiteit en bestemming, gebruikt normale login en cookie", async () => {
    const response = await call();
    expect(mocked.login).toHaveBeenCalledExactlyOnceWith({ email: "chantal@demo.frendie.eu", password: "frendie-demo-2026" });
    expect(mocked.rateLimit).toHaveBeenCalledOnce();
    expect(response.status).toBe(303);
    expect(response.headers.get("location")).toBe("/ontdekken");
    expect(response.headers.get("set-cookie")).toMatch(/frendie_session=normal-session-token/);
    expect(response.headers.get("set-cookie")).toMatch(/HttpOnly/i);
    expect(response.headers.get("set-cookie")).toMatch(/SameSite=lax/i);
    expect(await response.text()).toBe("");
  });

  it("weigert een POST van een andere origin voordat een sessie wordt gemaakt", async () => {
    expect((await call(request("https://example.com"))).status).toBe(403);
    expect(mocked.login).not.toHaveBeenCalled();
  });
});
