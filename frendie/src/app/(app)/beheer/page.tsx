import Link from "next/link";
import { Suspense } from "react";
import { Alert, Badge, EmptyState, PageSkeleton, PageTitle, cx } from "@/components/ui";
import { REPORT_REASONS } from "@/config/catalog";
import { formatDateTimeShort } from "@/lib/format";
import { listReports } from "@/server/services/admin";
import { isModerator } from "@/server/services/guards";
import { requireUser } from "@/server/session";

export const metadata = { title: "Beheer" };
const FILTERS = [["", "Alles"], ["open", "Open"], ["in_review", "In behandeling"], ["resolved", "Afgehandeld"], ["dismissed", "Gesloten"]];

export default function Page(props: PageProps<"/beheer">) {
  return (
    <>
      <PageTitle sub="Meldingen beoordelen en afhandelen. Elke actie wordt vastgelegd.">Moderatie</PageTitle>
      <Suspense fallback={<PageSkeleton />}><Content searchParams={props.searchParams} /></Suspense>
    </>
  );
}

async function Content({ searchParams }: { searchParams: PageProps<"/beheer">["searchParams"] }) {
  const user = await requireUser("/beheer");
  if (!isModerator(user)) return <Alert tone="error" title="Geen toegang">Deze omgeving is alleen voor het Frendie-moderatieteam.</Alert>;
  const sp = await searchParams;
  const status = typeof sp.status === "string" && sp.status ? sp.status : null;
  const reports = await listReports(user, status);
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-4 text-sm font-bold text-petrol-700"><Link href="/beheer/operatie">Pilot & werking →</Link><Link href="/beheer/beroep">Herbeoordelingen →</Link></div>
      <div className="flex flex-wrap items-center gap-2">
        {FILTERS.map(([v, l]) => (
          <Link key={v} href={v ? `/beheer?status=${v}` : "/beheer"} aria-current={(status ?? "") === v ? "page" : undefined}
            className={cx("rounded-full border px-4 py-2 text-sm font-semibold", (status ?? "") === v ? "border-petrol-700 bg-petrol-700 text-white" : "border-line bg-white")}>{l}</Link>
        ))}
        <Link href="/beheer/log" className="ml-auto text-sm font-semibold text-petrol-700 underline">Beheerlog</Link>
      </div>
      {reports.length === 0 ? <EmptyState icon="🛡️" title="Geen meldingen" /> : (
        <ul className="divide-y divide-line overflow-hidden rounded-2xl border border-line bg-white">
          {reports.map((r) => (
            <li key={r.id}>
              <Link href={`/beheer/meldingen/${r.id}`} className="flex flex-wrap items-center gap-3 px-4 py-3 hover:bg-paper">
                <Badge tone={r.status === "open" ? "warn" : r.status === "in_review" ? "petrol" : "neutral"}>{r.status}</Badge>
                <span className="font-semibold">{REPORT_REASONS.find((x) => x.id === r.reason)?.label}</span>
                <span className="text-sm text-muted">{r.targetType} · {r.targetName ?? "—"}{r.planTitle ? ` · ${r.planTitle}` : ""}</span>
                <span className="text-xs text-muted">{r.assignedName?`Bij ${r.assignedName}`:"Niet toegewezen"}</span>
                <span className="ml-auto text-xs text-muted">{formatDateTimeShort(r.createdAt)}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
