import { notFound } from "next/navigation";
import { Suspense } from "react";
import { config } from "@/server/config";
import { tx } from "@/server/db";
import { Alert, Card } from "@/components/ui";
import { connection } from "next/server";

export const metadata = { title: "Dev-postvak", robots: { index: false } };

/** Alleen voor ontwikkeling: mails die NIET verzonden zijn (MAIL_TRANSPORT=dev-outbox). */
export default function Page() {
  return (
    <main id="inhoud" className="mx-auto max-w-3xl space-y-4 px-4 py-8">
      <h1 className="text-2xl font-bold">Dev-postvak</h1>
      <Alert tone="warning">Deze mails zijn niet echt verzonden. Configureer SMTP voor echte verzending.</Alert>
      <Suspense fallback={<p>Laden…</p>}><Mails /></Suspense>
    </main>
  );
}

async function Mails() {
  await connection();
  if (!config.devOutboxEnabled()) notFound();
  const mails = await tx(null, async (db) => (await db.query("SELECT * FROM dev_outbox ORDER BY id DESC LIMIT 30")).rows);
  if (!mails.length) return <p className="text-muted">Nog geen mails.</p>;
  return (
    <>
      {mails.map((m) => {
        const link = /(https?:\/\/\S+)/.exec(m.body)?.[1];
        return (
          <Card key={m.id} className="p-4">
            <p className="text-sm text-muted">Aan: {m.to_email} · {new Date(m.created_at).toLocaleString("nl-NL")}</p>
            <p className="font-semibold">{m.subject}</p>
            <pre className="mt-2 whitespace-pre-wrap font-sans text-sm">{m.body}</pre>
            {link && <a href={link} className="mt-2 inline-block font-semibold text-petrol-700 underline">Open link</a>}
          </Card>
        );
      })}
    </>
  );
}
