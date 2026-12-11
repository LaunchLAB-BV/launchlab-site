import { NextResponse } from "next/server";
import { handler, readJson } from "@/server/api";
import { resetPassword } from "@/server/services/auth";
import { withSession } from "../_cookie";

export const POST = handler(async (req) => {
  const body = await readJson(req);
  const r = await resetPassword(String(body.token ?? ""), String(body.password ?? ""));
  return withSession(NextResponse.json({ ok: true }), r.token, r.expiresAt);
});
