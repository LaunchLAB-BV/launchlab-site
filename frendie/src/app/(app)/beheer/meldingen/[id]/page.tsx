import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ReportActions } from "@/components/admin/ReportActions";
import { Alert, Badge, Card, PageSkeleton } from "@/components/ui";
import { REPORT_REASONS } from "@/config/catalog";
import { formatDateTimeShort } from "@/lib/format";
import { AppError } from "@/server/errors";
import { getReport } from "@/server/services/admin";
import { isModerator } from "@/server/services/guards";
import { requireUser } from "@/server/session";

export const metadata = { title: "Melding" };

export default function Page(props: PageProps<"/beheer/meldingen/[id]">) {
  return <Suspense fallback={<PageSkeleton />}><Content params={props.params} /></Suspense>;
}

async function Content({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await requireUser(`/beheer/meldingen/${id}`);
  if (!isModerator(user)) return <Alert tone="error" title="Geen toegang">Deze omgeving is alleen voor het Frendie-moderatieteam.</Alert>;
  const r = await getReport(user, id).catch((e) => { if (e instanceof AppError && e.status === 404) notFound(); throw e; });
  const ev = r.evidence as Record<string, string> | null;
  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <Link href="/beheer" className="text-sm font-semibold text-petrol-700">← Alle meldingen</Link>
      <Card className="space-y-3 p-5 sm:p-6">
        <div className="flex flex-wrap items-center gap-2">
          <h1 className="text-xl font-bold">{REPORT_REASONS.find((x) => x.id === r.reason)?.label}</h1>
          <Badge tone="petrol">{r.status}</Badge>
        </div>
        <p className="text-sm text-muted">Gemeld op {formatDateTimeShort(r.createdAt)} door {r.reporterName} (nooit zichtbaar voor de gemelde persoon)</p>
        {r.details && <p className="whitespace-pre-line rounded-xl bg-paper p-3">{r.details}</p>}
        <h2 className="pt-2 font-bold">Bewijs (momentopname)</h2>
        {r.evidencePurged ? <p className="text-muted">Bewijs is gewist volgens de bewaartermijn.</p> : ev ? (
          <div className="rounded-xl border border-line p-3 text-sm">
            {ev.kind === "message" && <><p className="text-muted">Bericht verstuurd op {ev.sentAt && formatDateTimeShort(ev.sentAt)}:</p><p className="mt-1 whitespace-pre-line">{ev.body}</p></>}
            {ev.kind === "plan" && <><p className="font-semibold">{ev.title}</p><p className="mt-1 whitespace-pre-line">{ev.description}</p></>}
            {ev.kind === "profile" && <><p className="font-semibold">{ev.displayName}</p><p className="mt-1">{ev.bio ?? "(geen introductie)"}</p></>}
          </div>
        ) : <p className="text-muted">Geen momentopname.</p>}
        <h2 className="pt-2 font-bold">Betrokken</h2>
        <ul className="space-y-1 text-sm">
          <li>Gemelde persoon: {r.target.name ?? "Verwijderd account"} {r.target.restricted && <Badge tone="err">Beperkt</Badge>} · totaal {r.target.reportsAgainst} melding(en) over deze persoon</li>
          {r.plan && <li>Plan: <Link href={`/plannen/${r.plan.id}`} className="underline">{r.plan.title}</Link> ({r.plan.status}{r.plan.hidden ? ", verborgen" : ""})</li>}
        </ul>
        <p className="text-xs text-muted">Eén melding is geen oordeel. Beoordeel de context en kies de lichtste passende maatregel.</p>
      </Card>
      <Card className="p-5 sm:p-6">
        <h2 className="mb-3 font-bold">Acties</h2>
        <p className="mb-4 text-sm text-muted">Behandelaar: {r.assignedName ?? "Nog niet toegewezen"}</p>
        <ReportActions reportId={r.id} hasPlan={Boolean(r.plan)} planHidden={Boolean(r.plan?.hidden)} hasUser={Boolean(r.target.userId)}
          userRestricted={r.target.restricted} closed={r.status === "resolved" || r.status === "dismissed"} assignedToMe={r.assignedTo===user.id} unassigned={!r.assignedTo} />
      </Card>
      <Card className="p-5 sm:p-6">
        <h2 className="mb-3 font-bold">Geschiedenis</h2>
        {r.log.length === 0 ? <p className="text-muted">Nog geen acties.</p> : (
          <ul className="space-y-2 text-sm">{r.log.map((l, i) => <li key={i}><span className="text-muted">{formatDateTimeShort(l.at)}</span> · {l.actor}: <strong>{l.action}</strong></li>)}</ul>
        )}
      </Card>
    </div>
  );
}
