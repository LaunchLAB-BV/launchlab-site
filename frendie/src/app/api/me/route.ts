import { NextResponse } from "next/server";
import { apiUser, handler, readJson } from "@/server/api";
import { deleteAccount } from "@/server/services/account";
import { SESSION_COOKIE, sessionCookieOptions } from "@/server/session";

export const DELETE = handler(async (req) => {
  const user = await apiUser(req);
  const body = await readJson(req);
  await deleteAccount(user, String(body.password ?? ""));
  const res = NextResponse.json({ ok: true });
  res.cookies.set(SESSION_COOKIE, "", sessionCookieOptions(new Date(0)));
  res.headers.set("Clear-Site-Data", '"cache", "storage"');
  return res;
});
