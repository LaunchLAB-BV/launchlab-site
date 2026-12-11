import { NextResponse } from "next/server";
import { errorResponse, handler } from "@/server/api";
import { notFound } from "@/server/errors";
import { clientIp } from "@/server/client-ip";
import { rateLimit } from "@/server/ratelimit";
import { createDemoSession, demoEntryEnabled } from "@/server/services/demo";
import { withSession } from "../../auth/_cookie";

const postDemo = handler(async (req) => {
  await rateLimit(`demo-login:${clientIp(req)}`, 20, 600_000);
  const session = await createDemoSession();
  // Een vaste relatieve bestemming werkt ook achter de lokale previewproxy.
  return withSession(new NextResponse(null, { status: 303, headers: { Location: "/ontdekken" } }), session.token, session.expiresAt);
});

export const POST: typeof postDemo = async (req, ctx) => {
  // Buiten de expliciete ontwikkeldemo bestaat deze route niet, ook niet bij een ongeldige Origin.
  if (!demoEntryEnabled()) return errorResponse(notFound());
  return postDemo(req, ctx);
};
