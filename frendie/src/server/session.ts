import "server-only";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { getSessionUser, type SessionUser } from "./services/auth";
import { config } from "./config";

export const SESSION_COOKIE = "frendie_session";

export function sessionCookieOptions(expires: Date) {
  return {
    httpOnly: true,
    sameSite: "lax" as const,
    secure: config.secureCookies(),
    path: "/",
    expires,
  };
}

/** Huidige gebruiker voor Server Components (leest de cookie). */
export async function currentUser(): Promise<SessionUser | null> {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  return getSessionUser(token);
}

/** Vereist een ingelogde gebruiker met afgeronde onboarding; stuurt anders door. */
export async function requireUser(nextPath: string, opts: { allowNotOnboarded?: boolean } = {}): Promise<SessionUser> {
  const user = await currentUser();
  if (!user) redirect(`/inloggen?volgende=${encodeURIComponent(nextPath)}`);
  if (!user.onboarded && !opts.allowNotOnboarded) redirect("/onboarding");
  return user;
}
