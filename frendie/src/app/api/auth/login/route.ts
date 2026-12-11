import { NextResponse } from "next/server";
import { handler, readJson } from "@/server/api";
import { clientIp } from "@/server/client-ip";
import { rateLimit } from "@/server/ratelimit";
import { login } from "@/server/services/auth";
import { withSession } from "../_cookie";

export const POST = handler(async (req) => {
  const body = await readJson(req);
  // Per address (credential stuffing over many accounts) and per account (guessing one password).
  await rateLimit(`login-ip:${clientIp(req)}`, 60, 900_000);
  await rateLimit(`login:${String(body.email ?? "").trim().toLowerCase()}`, 10, 900_000);
  const r = await login({ email: String(body.email ?? ""), password: String(body.password ?? "") });
  return withSession(NextResponse.json({ ok: true }), r.token, r.expiresAt);
});
