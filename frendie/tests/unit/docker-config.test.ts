import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { config, validateRuntimeConfiguration } from "@/server/config";
import { handler } from "@/server/api";
import { sessionCookieOptions } from "@/server/session";

beforeEach(() => {
  vi.stubEnv("NODE_ENV", "production");
  vi.stubEnv("APP_URL", "http://localhost:3000");
  vi.stubEnv("MAIL_TRANSPORT", "dev-outbox");
  vi.stubEnv("ALLOW_DEV_OUTBOX_IN_PRODUCTION", "true");
  for (const key of ["DEMO_MODE", "DEMO_PUBLIC", "SMTP_HOST", "SMTP_USER", "SMTP_PASS", "SMTP_PORT", "SMTP_SECURE", "VAPID_SUBJECT", "VAPID_PUBLIC_KEY", "VAPID_PRIVATE_KEY", "OPENAI_API_KEY", "OPENAI_MODEL", "SESSION_DAYS", "CHAT_RETENTION_DAYS", "REPORT_EVIDENCE_RETENTION_DAYS"]) {
    vi.stubEnv(key, "");
  }
});
afterEach(() => vi.unstubAllEnvs());

describe("Docker runtime configuration", () => {
  it("supports a production build on localhost without a mail provider", () => {
    expect(() => validateRuntimeConfiguration()).not.toThrow();
    expect(config.devOutboxEnabled()).toBe(true);
    expect(sessionCookieOptions(new Date()).secure).toBe(false);
    expect(sessionCookieOptions(new Date())).toMatchObject({ httpOnly: true, sameSite: "lax", path: "/" });
  });

  it.each(["http://127.0.0.1:3100", "http://[::1]:3000"])("permits the explicit loopback origin %s", (url) => {
    vi.stubEnv("APP_URL", url);
    expect(() => validateRuntimeConfiguration()).not.toThrow();
  });

  it("requires explicit permission even for the local development mailbox", () => {
    vi.stubEnv("ALLOW_DEV_OUTBOX_IN_PRODUCTION", "false");
    expect(config.devOutboxEnabled()).toBe(false);
    expect(() => validateRuntimeConfiguration()).toThrow(/ontwikkelpostvak/);
  });

  it("keeps the development mailbox closed on a public HTTPS origin despite an accidental opt-in", () => {
    vi.stubEnv("APP_URL", "https://frendie.example");
    expect(config.devOutboxEnabled()).toBe(false);
    expect(() => validateRuntimeConfiguration()).toThrow(/ontwikkelpostvak/);
  });

  it.each(["http://frendie.example", "http://192.168.1.10:3000", "http://localhost.attacker.example"])("rejects an insecure deployment origin: %s", (url) => {
    vi.stubEnv("APP_URL", url);
    expect(() => config.appUrl()).toThrow(/HTTPS/);
    expect(() => sessionCookieOptions(new Date())).toThrow(/HTTPS/);
  });

  it.each(["", "not-a-url", "ftp://localhost", "https://frendie.example/subpath", "https://user:secret@frendie.example", "https://frendie.example?token=secret"])("does not silently replace an invalid production APP_URL: %s", (url) => {
    vi.stubEnv("APP_URL", url);
    expect(() => config.appUrl()).toThrow();
  });

  it("supports SMTP and secure cookies behind a public HTTPS proxy", () => {
    vi.stubEnv("APP_URL", "https://frendie.example/");
    vi.stubEnv("MAIL_TRANSPORT", "smtp");
    vi.stubEnv("SMTP_HOST", "mail.example");
    vi.stubEnv("ALLOW_DEV_OUTBOX_IN_PRODUCTION", "false");
    expect(() => validateRuntimeConfiguration()).not.toThrow();
    expect(config.appUrl()).toBe("https://frendie.example");
    expect(sessionCookieOptions(new Date()).secure).toBe(true);
  });

  it("reports a broken SMTP setup before registration can appear usable", () => {
    vi.stubEnv("MAIL_TRANSPORT", "smtp");
    expect(() => validateRuntimeConfiguration()).toThrow(/SMTP_HOST/);
    vi.stubEnv("SMTP_HOST", "mail.example");
    vi.stubEnv("SMTP_USER", "sender");
    expect(() => validateRuntimeConfiguration()).toThrow(/SMTP_USER/);
  });

  it("does not silently accept a typo in a retention policy", () => {
    vi.stubEnv("CHAT_RETENTION_DAYS", "30days");
    expect(() => validateRuntimeConfiguration()).toThrow(/CHAT_RETENTION_DAYS/);
  });

  it("allows a public HTTPS demo without SMTP only with explicit DEMO_PUBLIC", () => {
    vi.stubEnv("APP_URL", "https://frendie.example");
    vi.stubEnv("MAIL_TRANSPORT", "none");
    expect(() => validateRuntimeConfiguration()).toThrow(/DEMO_PUBLIC/);
    vi.stubEnv("DEMO_PUBLIC", "true");
    expect(() => validateRuntimeConfiguration()).not.toThrow();
    expect(config.devOutboxEnabled()).toBe(false);
  });

  it("rejects unknown mail transports rather than accidentally trying SMTP", () => {
    vi.stubEnv("MAIL_TRANSPORT", "dev-outbbox");
    expect(() => config.mailTransport()).toThrow(/MAIL_TRANSPORT/);
  });
});

describe("Mutating request origin behind a Docker proxy", () => {
  const action = vi.fn(async () => Response.json({ ok: true }));
  const route = handler(action);
  function call(headers: Record<string, string>) {
    return route(new NextRequest("http://web:3000/api/plans", { method: "POST", headers }), { params: Promise.resolve({}) });
  }
  beforeEach(() => {
    action.mockClear();
    vi.stubEnv("APP_URL", "https://frendie.example");
  });

  it("accepts the configured public HTTPS origin despite the internal Docker hostname", async () => {
    expect((await call({ origin: "https://frendie.example", host: "web:3000" })).status).toBe(200);
    expect(action).toHaveBeenCalledOnce();
  });

  it("does not trust a forged forwarded host", async () => {
    const response = await call({ origin: "https://attacker.example", "x-forwarded-host": "attacker.example", host: "frendie.example" });
    expect(response.status).toBe(403);
    expect(action).not.toHaveBeenCalled();
  });

  it("rejects HTTP requests with the correct hostname but the wrong protocol", async () => {
    expect((await call({ origin: "http://frendie.example", host: "frendie.example" })).status).toBe(403);
    expect(action).not.toHaveBeenCalled();
  });

  it("rejects a browser cross-site fetch even when it lacks Origin", async () => {
    expect((await call({ "sec-fetch-site": "cross-site" })).status).toBe(403);
    expect(action).not.toHaveBeenCalled();
  });

  it("keeps command-line clients without browser origin headers usable", async () => {
    expect((await call({})).status).toBe(200);
  });
});
