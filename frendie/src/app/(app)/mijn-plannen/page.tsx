import Link from "next/link";
import { Suspense } from "react";
import { PlanCard } from "@/components/plans/PlanCard";
import { EmptyState, LinkButton, PageSkeleton, PageTitle } from "@/components/ui";
import { myPlans } from "@/server/services/plans";
import { requireUser } from "@/server/session";

export const metadata = { title: "Mijn plannen" };

export default function Page() {
  return (
    <>
      <PageTitle action={<div className="hidden sm:block md:hidden"><LinkButton href="/plannen/nieuw">Maak een plan</LinkButton></div>}>Mijn plannen</PageTitle>
      <Suspense fallback={<PageSkeleton />}><Content /></Suspense>
    </>
  );
}

async function Content() {
  const user = await requireUser("/mijn-plannen");
  const { upcoming, drafts, past } = await myPlans(user);
  return (
    <div className="space-y-10">
      <section aria-labelledby="h-upcoming">
        <h2 id="h-upcoming" className="mb-3 text-lg font-bold">Binnenkort</h2>
        {upcoming.length === 0 ? (
          <EmptyState icon="📅" title="Je hebt nog geen plannen"
            actions={<><LinkButton href="/ontdekken">Ontdek plannen</LinkButton><LinkButton href="/plannen/nieuw" variant="ghost">Maak een plan</LinkButton></>}>
            Doe mee met een plan dat je leuk vindt, of organiseer zelf iets kleins.
          </EmptyState>
        ) : (
          <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {upcoming.map((p) => (
              <li key={p.id}><PlanCard plan={p} showReasons={false}
                extra={<Link href={`/plannen/${p.id}/chat`} className="inline-flex min-h-11 items-center rounded-full bg-petrol-50 px-4 text-sm font-semibold text-petrol-800 hover:bg-petrol-100">Bekijk de chat</Link>} /></li>
            ))}
          </ul>
        )}
      </section>
      {drafts.length > 0 && (
        <section aria-labelledby="h-drafts">
          <h2 id="h-drafts" className="mb-3 text-lg font-bold">Concepten</h2>
          <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{drafts.map((p) => <li key={p.id}><PlanCard plan={p} showReasons={false} /></li>)}</ul>
        </section>
      )}
      {past.length > 0 && (
        <section aria-labelledby="h-past">
          <h2 id="h-past" className="mb-3 text-lg font-bold">Afgelopen en geannuleerd</h2>
          <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {past.map((p) => (
              <li key={p.id}><PlanCard plan={p} showReasons={false}
                extra={p.feedbackDue ? <Link href={`/plannen/${p.id}`} className="inline-flex min-h-11 items-center rounded-full bg-ember-50 px-4 text-sm font-semibold text-ember-700">Nog eens afspreken?</Link> : undefined} /></li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
