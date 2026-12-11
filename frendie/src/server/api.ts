import "server-only";
import { unstable_rethrow } from "next/navigation";
import { NextResponse, type NextRequest } from "next/server";
import { ZodError } from "zod";
import { AppError, unauthorized } from "./errors";
import { getSessionUser, type SessionUser } from "./services/auth";
import { SESSION_COOKIE } from "./session";
import { config } from "./config";

type Ctx<P> = { params: Promise<P> };

/**
 * Wrapper voor route handlers:
 *  - zet AppError/ZodError om in een JSON-fout met bruikbare melding;
 *  - controleert bij muterende verzoeken dat ze van dezelfde origin komen (CSRF-bescherming naast SameSite-cookies);
 *  - logt geen verzoekinhoud (geen privégegevens in logs).
 */
export function handler<P = Record<string, string>>(fn: (req: NextRequest, ctx: Ctx<P>) => Promise<Response>) {
  return async (req: NextRequest, ctx: Ctx<P>) => {
    try {
      if (req.method !== "GET" && req.method !== "HEAD") assertSameOrigin(req);
      return await fn(req, ctx);
    } catch (e) {
      unstable_rethrow(e); // interne Next.js-signalen (prerender/redirect) niet inslikken
      return errorResponse(e);
    }
  };
}

export function errorResponse(e: unknown) {
  if (e instanceof AppError) {
    return NextResponse.json({ error: { code: e.code, message: e.message, fields: e.fields } }, { status: e.status });
  }
  if (e instanceof ZodError) {
    const fields: Record<string, string> = {};
    for (const issue of e.issues) {
      const k = issue.path.join(".") || "_";
      fields[k] ??= issue.message;
    }
    const first = e.issues[0]?.message ?? "Controleer de ingevulde gegevens.";
    return NextResponse.json({ error: { code: "invalid_input", message: first, fields } }, { status: 400 });
  }
  // Provider/database messages can contain recipient addresses or connection details.
  console.error("[api] onverwachte fout:", e instanceof Error ? e.name : "onbekend");
  return NextResponse.json(
    { error: { code: "server_error", message: "Er ging iets mis aan onze kant. Probeer het zo nog eens." } },
    { status: 500 },
  );
}

function assertSameOrigin(req: NextRequest) {
  const origin = req.headers.get("origin");
  // Browsers still identify cross-site fetches when Origin is omitted. CLI clients
  // may omit both headers; they do not automatically carry a user's session cookie.
  if (req.headers.get("sec-fetch-site") === "cross-site") {
    throw new AppError(403, "bad_origin", "Dit verzoek is geweigerd.");
  }
  if (!origin) return;
  // Production has one configured public origin. Do not trust a caller-supplied
  // X-Forwarded-Host, and compare the protocol as well as the hostname and port.
  const expected = process.env.NODE_ENV === "production" ? config.appUrl() : req.nextUrl.origin;
  try {
    const supplied = new URL(origin);
    if (supplied.origin !== expected || supplied.username || supplied.password || supplied.pathname !== "/" || supplied.search || supplied.hash) {
      throw new AppError(403, "bad_origin", "Dit verzoek is geweigerd.");
    }
  } catch (e) {
    if (e instanceof AppError) throw e;
    throw new AppError(403, "bad_origin", "Dit verzoek is geweigerd.");
  }
}

export async function apiUser(req: NextRequest): Promise<SessionUser> {
  const user = await getSessionUser(req.cookies.get(SESSION_COOKIE)?.value);
  if (!user) throw unauthorized();
  return user;
}

export async function readJson(req: NextRequest): Promise<Record<string, unknown>> {
  try {
    const body = await req.json();
    return body && typeof body === "object" ? body : {};
  } catch {
    throw new AppError(400, "bad_json", "Het verzoek kon niet worden gelezen.");
  }
}

export const ok = (data: unknown = { ok: true }, status = 200) => NextResponse.json(data, { status });
