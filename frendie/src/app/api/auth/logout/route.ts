import { NextResponse } from "next/server";
import { handler } from "@/server/api";
import { deleteSession } from "@/server/services/auth";
import { SESSION_COOKIE, sessionCookieOptions } from "@/server/session";

export const POST = handler(async (req) => {
  const token = req.cookies.get(SESSION_COOKIE)?.value;
  if (token) await deleteSession(token);
  const res = NextResponse.json({ ok: true });
  res.cookies.set(SESSION_COOKIE, "", sessionCookieOptions(new Date(0)));
  // Vraag de browser om privédata van deze origin te wissen (cache/opslag).
  res.headers.set("Clear-Site-Data", '"cache", "storage"');
  return res;
});
