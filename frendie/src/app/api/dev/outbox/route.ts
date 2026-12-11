import { connection } from "next/server";
import { handler, ok } from "@/server/api";
import { config } from "@/server/config";
import { tx } from "@/server/db";
import { notFound } from "@/server/errors";

// Alleen beschikbaar met MAIL_TRANSPORT=dev-outbox buiten productie (of expliciet toegestaan voor lokale e2e-tests).
export const GET = handler(async (req) => {
  await connection(); // altijd per verzoek, nooit geprerenderd
  if (!config.devOutboxEnabled()) throw notFound();
  const to = req.nextUrl.searchParams.get("to");
  const rows = await tx(null, async (db) =>
    (await db.query(
      "SELECT id, to_email, subject, body, created_at FROM dev_outbox WHERE ($1::text IS NULL OR to_email = $1) ORDER BY id DESC LIMIT 50",
      [to])).rows);
  return ok({ mails: rows });
});
