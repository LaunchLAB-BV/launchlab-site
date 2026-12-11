import { describe, expect, it } from "vitest";
import { NextRequest } from "next/server";
import { clientIp } from "@/server/client-ip";

const req = (headers: Record<string, string>) => new NextRequest("http://localhost/api/auth/login", { headers });

describe("clientIp", () => {
  it("gebruikt het laatste X-Forwarded-For-adres (toegevoegd door de proxy)", () => {
    expect(clientIp(req({ "x-forwarded-for": "1.2.3.4, 203.0.113.9" }))).toBe("203.0.113.9");
  });
  it("valt terug op X-Real-IP en daarna op local", () => {
    expect(clientIp(req({ "x-real-ip": "198.51.100.7" }))).toBe("198.51.100.7");
    expect(clientIp(req({}))).toBe("local");
  });
});
