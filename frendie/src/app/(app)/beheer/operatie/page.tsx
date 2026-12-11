import Link from "next/link";
import { Suspense } from "react";
import { requireUser } from "@/server/session";
import { isModerator } from "@/server/services/guards";
import { operationalDashboard } from "@/server/services/operations";
import { PageTitle, PageSkeleton, Alert, Badge, Card } from "@/components/ui";
import { formatDateTimeShort } from "@/lib/format";

export const metadata = { title: "Pilot en werking" };
const eventLabels: Record<string, string> = { plan_created: "Plan aangemaakt", plan_joined: "Deelname gestart", plan_left: "Deelname beëindigd" };
const deliveryLabels: Record<string, string> = { pending: "In de wachtrij", sending: "Wordt verwerkt", sent: "Verzonden", failed: "Niet bezorgd", skipped: "Overgeslagen", preview: "Alleen testpostvak" };
const jobLabels: Record<string, string> = { running: "Bezig", success: "Geslaagd", failed: "Mislukt" };

export default function Page() {
  return <><PageTitle sub="Echte deelname, herhaald contact en de werking van de app.">Pilot & werking</PageTitle><Suspense fallback={<PageSkeleton />}><Content /></Suspense></>;
}

async function Content() {
  const user = await requireUser("/beheer/operatie");
  if (!isModerator(user)) return <Alert tone="error">Alleen het moderatieteam heeft toegang.</Alert>;
  const d = await operationalDashboard(user);
  const f = d.funnel;
  const repeatPercentage = f.mature_cohort > 0 ? Math.round(100 * f.repeated_with_same_person / f.mature_cohort) : null;
  const statistics = [
    { label: "Productmeting toegestaan", value: f.consenting_users },
    { label: "Minstens één aanwezigheid bevestigd", value: f.first_attendees },
    { label: "Binnen 30 dagen dezelfde persoon gezien", value: f.repeated_with_same_person },
  ];
  const configuration = [
    { label: "E-mail", value: d.configuration.email ? "SMTP geconfigureerd" : `Nog activeren (${d.configuration.mailMode})` },
    { label: "Push", value: d.configuration.push ? "Geconfigureerd" : "Nog activeren" },
    { label: "AI-planhulp", value: d.configuration.ai ? "Beschikbaar na toestemming" : "Planhulp met zoekregels" },
    { label: "Demodata", value: d.configuration.demo ? "Aan, fictieve deelnemers" : "Uit" },
  ];

  return (
    <div className="space-y-6">
      <Link href="/beheer" className="inline-flex min-h-10 items-center text-sm font-bold text-petrol-700 hover:underline">Terug naar moderatie</Link>
      <Card className="p-5 sm:p-6">
        <h2 className="text-xl font-bold tracking-tight">Ontstaat er herhaald contact?</h2>
        <p className="mt-2 text-sm leading-relaxed text-muted">Alleen mensen die productmeting toestaan tellen mee. Demoplannen tellen niet mee. Aanwezigheid is hun eigen terugblik; voor herhaald contact moeten beide personen bij beide plannen hebben aangegeven dat ze erbij waren.</p>
        <dl className="mt-5 grid gap-4 sm:grid-cols-3">
          {statistics.map((s) => <div key={s.label} className="flex flex-col rounded-2xl bg-paper p-5"><dt className="order-2 mt-2 text-sm text-muted">{s.label}</dt><dd className="text-3xl font-bold tabular-nums">{s.value}</dd></div>)}
        </dl>
        <p className="mt-5 text-sm leading-relaxed"><strong>{f.mature_cohort}</strong> deelnemers hebben sinds hun eerste bevestigde aanwezigheid een volledige periode van 30 dagen doorlopen. {repeatPercentage !== null && <>Van die groep ontmoette <strong>{repeatPercentage}%</strong> binnen die periode minstens éénzelfde persoon opnieuw.</>}</p>
        {repeatPercentage === null && <p className="mt-2 text-sm text-muted">Zodra een eerste groep 30 dagen heeft doorlopen, kan dit aandeel worden berekend.</p>}
        <p className="mt-3 text-xs leading-relaxed text-muted">Dit zijn optionele pilotmetingen, geen complete telling van alle vriendschappen. Er zijn geen openbare persoonscores. Productgebeurtenissen bevatten geen chatinhoud of exacte ontmoetingsplek. Uitschakelen wist die gebeurtenissen; het account blijft bruikbaar.</p>
      </Card>
      <div className="grid gap-5 md:grid-cols-2">
        <Card className="p-5 sm:p-6">
          <h2 className="text-lg font-bold">Aansluitingen</h2>
          <dl className="mt-4 space-y-3">{configuration.map((c) => <div key={c.label} className="flex justify-between gap-3 text-sm"><dt>{c.label}</dt><dd className="text-right font-semibold">{c.value}</dd></div>)}</dl>
          <p className="mt-4 text-xs leading-relaxed text-muted">Geconfigureerd betekent dat instellingen aanwezig zijn. Dit bevestigt nog geen succesvolle aflevering op een echt apparaat of bij een e-mailprovider.</p>
        </Card>
        <Card className="p-5 sm:p-6">
          <h2 className="text-lg font-bold">Gebeurtenissen · laatste 30 dagen</h2>
          {d.events.length ? <ul className="mt-4 space-y-3 text-sm">{d.events.map((e) => <li key={e.event_type} className="flex items-start justify-between gap-4"><span>{eventLabels[e.event_type] ?? e.event_type}</span><strong className="tabular-nums">{e.count}</strong></li>)}</ul> : <p className="mt-4 text-sm text-muted">Nog geen gebeurtenissen met toestemming geregistreerd.</p>}
        </Card>
      </div>
      <Card className="p-5 sm:p-6">
        <h2 className="mb-4 text-lg font-bold">Meldingsbezorging</h2>
        {d.deliveries.length ? <div role="region" aria-label="Overzicht meldingsbezorging" tabIndex={0} className="overflow-x-auto rounded-xl border border-line">
          <table className="w-full text-left text-sm"><caption className="sr-only">Aantal opgeslagen bezorgingen per kanaal en status</caption><thead className="bg-paper"><tr><th scope="col" className="p-3">Kanaal</th><th scope="col" className="p-3">Status</th><th scope="col" className="p-3 text-right">Aantal</th></tr></thead><tbody>
            {d.deliveries.map((r) => <tr key={`${r.channel}-${r.status}`} className="border-t border-line"><td className="p-3">{r.channel === "email" ? "E-mail" : r.channel === "push" ? "Push" : r.channel}</td><td className="p-3">{deliveryLabels[r.status] ?? r.status}</td><td className="p-3 text-right font-semibold tabular-nums">{r.count}</td></tr>)}
          </tbody></table>
        </div> : <p className="text-sm text-muted">Er zijn nog geen bezorgingen geregistreerd.</p>}
        <p className="mt-3 text-xs leading-relaxed text-muted">‘Verzonden’ betekent dat de verzenddienst de melding heeft aangenomen. ‘Alleen testpostvak’ is geen verzonden e-mail. Een overgeslagen melding kan bijvoorbeeld al gelezen zijn of niet meer passen bij iemands voorkeuren.</p>
      </Card>
      <Card className="p-5 sm:p-6">
        <h2 className="mb-4 text-lg font-bold">Achtergrondtaken</h2>
        {d.jobs.length ? <ul className="space-y-3">{d.jobs.map((j) => <li key={j.id} className="space-y-2 rounded-xl border border-line p-4 text-sm"><div className="flex flex-wrap items-center justify-between gap-2"><Badge tone={j.status === "failed" ? "err" : j.status === "success" ? "ok" : "petrol"}>{jobLabels[j.status] ?? j.status}</Badge><time dateTime={j.started_at} className="text-xs text-muted">Gestart {formatDateTimeShort(j.started_at)}</time></div>{j.finished_at && <p className="text-xs text-muted">Afgerond {formatDateTimeShort(j.finished_at)}</p>}{j.error_code && <Alert tone="warning">Controleer de achtergrondworker en de bijbehorende technische foutmelding.</Alert>}</li>)}</ul> : <Alert tone="warning">De achtergrondworker heeft nog niet gedraaid. Start hem voor herinneringen, bezorging en het verlopen van wachtlijstaanbiedingen.</Alert>}
      </Card>
    </div>
  );
}
