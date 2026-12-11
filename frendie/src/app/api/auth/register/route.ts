import { NextResponse } from "next/server";
import { handler, readJson } from "@/server/api";
import { clientIp } from "@/server/client-ip";
import { rateLimit } from "@/server/ratelimit";
import { register } from "@/server/services/auth";
import { withSession } from "../_cookie";

export const POST = handler(async (req) => {
  await rateLimit(`register:${clientIp(req)}`, 10, 3600_000);
  const body = await readJson(req);
  const r = await register({ email: String(body.email ?? ""), password: String(body.password ?? "") });
  return withSession(NextResponse.json({ ok: true }, { status: 201 }), r.token, r.expiresAt);
});
