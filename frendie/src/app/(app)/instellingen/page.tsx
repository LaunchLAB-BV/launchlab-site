import Link from "next/link";
import {NotificationPreferences} from "@/components/nextlevel/NotificationPreferences";
import { Suspense } from "react";
import { DeleteAccount, UnblockButton } from "@/components/profile/DeleteAccount";
import { LogoutButton } from "@/components/profile/LogoutButton";
import { Badge, Card, PageSkeleton, PageTitle } from "@/components/ui";
import { REPORT_REASONS } from "@/config/catalog";
import { formatDateTimeShort } from "@/lib/format";
import { config } from "@/server/config";
import { listBlocks, listMyReports } from "@/server/services/safety";
import { requireUser } from "@/server/session";

export const metadata = { title: "Instellingen" };

const STATUS: Record<string, { label: string; tone: "warn" | "petrol" | "ok" | "neutral" }> = {
  open: { label: "Ontvangen", tone: "warn" }, in_review: { label: "In behandeling", tone: "petrol" },
  resolved: { label: "Afgehandeld", tone: "ok" }, dismissed: { label: "Gesloten", tone: "neutral" },
};

export default function Page() {
  return (
    <div className="mx-auto max-w-2xl">
      <PageTitle>Instellingen en privacy</PageTitle>
      <Suspense fallback={<PageSkeleton />}><Content /></Suspense>
    </div>
  );
}

async function Content() {
  const user = await requireUser("/instellingen");
  const [blocks, reports] = await Promise.all([listBlocks(user), listMyReports(user)]);
  return (
    <div className="space-y-5">
      <NotificationPreferences/>
      <Card className="space-y-3 p-5 sm:p-6">
        <h2 className="text-lg font-bold">Geblokkeerde personen</h2>
        {blocks.length === 0 ? <p className="text-muted">Je hebt niemand geblokkeerd.</p> : (
          <ul className="divide-y divide-line">
            {blocks.map((b) => (
              <li key={b.userId} className="flex items-center justify-between gap-3 py-2">
                <span className="font-medium">{b.displayName}</span>
                <UnblockButton userId={b.userId} />
              </li>
            ))}
          </ul>
        )}
      </Card>
      <Card id="meldingen" className="space-y-3 p-5 sm:p-6">
        <h2 className="text-lg font-bold">Mijn meldingen</h2>
        {reports.length === 0 ? <p className="text-muted">Je hebt nog niets gemeld.</p> : (
          <ul className="divide-y divide-line">
            {reports.map((r) => (
              <li key={r.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
                <span>
                  <span className="block font-medium">{REPORT_REASONS.find((x) => x.id === r.reason)?.label}</span>
                  <span className="text-xs text-muted">{formatDateTimeShort(r.createdAt)}</span>
                </span>
                <Badge tone={STATUS[r.status].tone}>{STATUS[r.status].label}</Badge>
              </li>
            ))}
          </ul>
        )}
      </Card>
      <Card className="space-y-3 p-5 sm:p-6">
        <h2 className="text-lg font-bold">Je gegevens</h2>
        <p className="text-muted">Download een kopie van alles wat Frendie over je bewaart (JSON-bestand).</p>
        <a href="/api/me/export" className="inline-flex min-h-12 items-center rounded-full border border-petrol-700/30 px-5 font-semibold text-petrol-700 hover:bg-petrol-50" download>
          Mijn gegevens downloaden
        </a>
        <p className="text-sm text-muted">
          Chatberichten worden {config.chatRetentionDays()} dagen na afloop van een plan automatisch verwijderd.
          Lees meer in de <Link href="/privacy" className="underline">privacyverklaring (concept)</Link>.
        </p>
      </Card>
      <Card className="space-y-3 p-5 sm:p-6"><h2 className="text-lg font-bold">Vragen over een moderatiebesluit?</h2><p className="text-sm text-muted">Geef je toelichting als je het niet eens bent met een maatregel of de afhandeling van een melding.</p><Link href="/instellingen/bezwaar" className="inline-flex min-h-11 items-center rounded-xl px-1 text-sm font-bold text-petrol-700 hover:underline">Een bezwaar indienen</Link></Card>
      <Card className="space-y-3 p-5 sm:p-6">
        <h2 className="text-lg font-bold">Account</h2>
        <div className="flex flex-wrap gap-3"><LogoutButton /><DeleteAccount /></div>
      </Card>
    </div>
  );
}
