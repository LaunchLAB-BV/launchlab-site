import Link from "next/link";
import {PlanExperience} from "@/components/nextlevel/PlanExperience";
import { activityImage } from "@/config/activity-visuals";
import { Icon } from "@/components/Icons";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { PlanActions, RemoveParticipant } from "@/components/plans/PlanActions";
import { SpotsLabel } from "@/components/plans/PlanCard";
import { ReportButton } from "@/components/SafetyActions";
import { Alert, Avatar, Badge, Card, PageSkeleton } from "@/components/ui";
import { categoryEmoji, categoryLabel, energyLabel, interestLabel } from "@/config/catalog";
import { formatCost, formatDateTimeShort, formatPlanWhen, relativeDay } from "@/lib/format";
import { AppError } from "@/server/errors";
import { getPlanForViewer } from "@/server/services/plans";
import { currentUser } from "@/server/session";

export default function Page(props: PageProps<"/plannen/[id]">) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <Content params={props.params} searchParams={props.searchParams} />
    </Suspense>
  );
}

async function Content({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: PageProps<"/plannen/[id]">["searchParams"] }) {
  const { id } = await params;
  const sp = await searchParams;
  const user = await currentUser();
  const plan = await getPlanForViewer(user, id).catch((e) => {
    if (e instanceof AppError && e.status === 404) notFound();
    throw e;
  });
  const started = new Date(plan.startsAt) <= new Date();
  const blockedNames = plan.participants?.filter((p) => plan.viewer.blockedMemberIds.includes(p.id)).map((p) => p.displayName) ?? [];

  return (
    <div className="mx-auto max-w-3xl space-y-5 animate-fade-up">
      <Link href="/ontdekken" className="inline-flex items-center gap-2 text-sm font-semibold text-muted hover:text-petrol-700"><Icon name="compass" size={17}/>Alle plannen</Link>
      {sp.nieuw && (
        <Alert tone="success" title="Je plan staat online!">
          Deel de link met mensen die je kent. Zodra iemand meedoet krijg je een melding, en kunnen jullie in de chat afstemmen.
        </Alert>
      )}
      {sp.concept && <Alert tone="info" title="Opgeslagen als concept">Alleen jij ziet dit plan. Publiceer het via ‘Plan bewerken’.</Alert>}
      {sp.bijgewerkt && <Alert tone="success">Je wijzigingen zijn opgeslagen.</Alert>}
      {plan.status === "cancelled" && (
        <Alert tone="error" title="Dit plan is geannuleerd">{plan.cancelReason ? `Toelichting: ${plan.cancelReason}` : "Kijk of er een ander plan is dat je leuk vindt."}</Alert>
      )}
      {plan.hidden && <Alert tone="warning" title="Verborgen door het Frendie-team">Dit plan is niet meer zichtbaar voor anderen.</Alert>}
      {plan.viewerIsMember && !plan.viewerIsOrganizer && plan.materialChange && plan.status === "published" && (
        <Alert tone="warning" title="Dit plan is gewijzigd">
          Gewijzigd: {plan.materialChange.fields.join(" en ")} (op {formatDateTimeShort(plan.materialChange.at, plan.timezone)}). Controleer de details hieronder.
        </Alert>
      )}
      {blockedNames.length > 0 && (
        <Alert tone="warning" title="Je hebt iemand in dit plan geblokkeerd">
          Je ziet geen berichten meer van {blockedNames.join(", ")}. Diegene doet nog wel mee. Je kunt het plan verlaten of een melding maken.
          Eerder gedeelde informatie, zoals de ontmoetingsplek, kan niet worden teruggenomen.
        </Alert>
      )}

      <Card className="overflow-hidden">
        <div className="plan-detail-cover">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={activityImage(plan.category)} alt="Sfeerbeeld bij deze activiteit" width={1000} height={420}/>
          <div className="flex flex-wrap items-center gap-2 text-white">
          <span className="text-2xl" aria-hidden>{categoryEmoji(plan.category)}</span>
          <span className="font-semibold">{categoryLabel(plan.category)}</span>
          <span className="ml-auto flex flex-wrap gap-1.5">
            {plan.isDemo && <Badge tone="petrol">Demo</Badge>}
            {plan.status === "draft" && <Badge tone="warn">Concept</Badge>}
            {plan.status === "completed" && <Badge>Afgelopen</Badge>}
            {plan.viewerIsOrganizer ? <Badge tone="ember">Jouw plan</Badge> : plan.viewerIsMember ? <Badge tone="ok">Je doet mee</Badge> : null}
          </span>
        </div>
        </div>
        <div className="space-y-6 p-6 sm:p-8">
          <div>
            <h1 className="text-3xl font-extrabold leading-tight tracking-[-.04em] sm:text-4xl">{plan.title}</h1>
            <p className="mt-2 text-lg font-semibold text-petrol-700">
              {relativeDay(plan.startsAt, plan.timezone)} · {formatPlanWhen(plan.startsAt, plan.endsAt, plan.timezone)}
            </p>
          </div>
          <dl className="grid gap-3 text-[0.95rem] sm:grid-cols-2">
            <Info label="Waar">{plan.areaLabel ? `${plan.areaLabel}, ` : ""}{plan.placeName}</Info>
            <Info label="Wie"><SpotsLabel plan={plan} /></Info>
            <Info label="Kosten">{formatCost(plan.costType, plan.costAmountCents)}</Info>
            <Info label="Energie">{energyLabel(plan.energyLevel)}</Info>
          </dl>
          <p className="whitespace-pre-line leading-relaxed">{plan.description}</p>
          {plan.tags.length > 0 && (
            <ul className="flex flex-wrap gap-2" aria-label="Interesses">
              {plan.tags.map((t) => <li key={t}><Badge tone="petrol">{interestLabel(t)}</Badge></li>)}
            </ul>
          )}
          <PlanActions key={plan.id} planId={plan.id} title={plan.title} isMember={plan.viewerIsMember} isOrganizer={plan.viewerIsOrganizer}
            canJoin={plan.viewer.canJoin} joinBlockedReason={plan.viewer.joinBlockedReason} status={plan.status} started={started} loggedIn={plan.viewer.loggedIn} />
        </div>
      </Card>

      {user&&<PlanExperience key={plan.id} planId={plan.id} isMember={plan.viewerIsMember} isOrganizer={plan.viewerIsOrganizer} started={started} spotsLeft={plan.spotsLeft} status={plan.status}/>}
      {plan.firstTimerFriendly&&plan.hostCommitment&&plan.welcomeText&&<Card className="space-y-3 border-petrol-100 bg-petrol-50 p-5 sm:p-6"><div className="flex items-center gap-2 text-petrol-800"><Icon name="heart" size={21}/><h2 className="text-lg font-bold">Fijn voor je eerste keer</h2></div><p className="text-sm text-petrol-800">Een kleine groep, een openbare plek en een organisator die iedereen persoonlijk ontvangt.</p><h3 className="pt-2 text-sm font-bold">Zo begint het eerste kwartier</h3><p className="whitespace-pre-line leading-relaxed">{plan.welcomeText}</p></Card>}
      {plan.circleId&&plan.visibility==="circle"&&plan.viewerIsMember&&<Link href={`/kring/${plan.circleId}`} className="flex items-center gap-3 rounded-2xl border border-line bg-white p-5 font-semibold text-petrol-700"><Icon name="users" size={22}/>Bekijk jullie kring</Link>}

      <Card className="p-5 sm:p-6">
        <h2 className="text-lg font-bold">Ontmoetingsplek</h2>
        {plan.meeting ? (
          <div className="mt-2 space-y-2">
            <p className="text-[1.05rem] font-semibold">{plan.meeting.meetingPoint || "Nog te bepalen. Vul een openbare plek in voordat je dit plan publiceert."}</p>
            {plan.meeting.practicalInfo && <p className="whitespace-pre-line text-muted">{plan.meeting.practicalInfo}</p>}
            <p className="text-sm text-muted">Spreek af op een openbare plek en laat iemand weten waar je bent.</p>
          </div>
        ) : (
          <p className="mt-2 text-muted">🔒 De exacte openbare ontmoetingsplek zie je zodra je meedoet.</p>
        )}
      </Card>

      <Card className="p-5 sm:p-6">
        <h2 className="text-lg font-bold">Wie doen er mee</h2>
        {plan.participants ? (
          <ul className="mt-3 divide-y divide-line">
            {plan.participants.map((p) => (
              <li key={p.id} className="flex flex-wrap items-center gap-3 py-2.5">
                <Avatar userId={p.id} name={p.displayName} hasAvatar={p.hasAvatar} />
                <Link href={user && p.id === user.id ? "/profiel" : `/mensen/${p.id}`} className="min-w-0 max-w-[13rem] break-words font-semibold hover:underline">
                  {p.displayName}{user && p.id === user.id ? " (jij)" : ""}
                </Link>
                {p.role === "organizer" && <Badge tone="ember">Organisator</Badge>}
                {plan.viewerIsOrganizer&&p.firstTime&&<Badge tone="petrol">Eerste keer</Badge>}
                {plan.viewerIsOrganizer&&p.confirmedAt&&<Badge tone="ok">Komt · bevestigd</Badge>}
                {plan.viewer.blockedMemberIds.includes(p.id) && <Badge tone="err">Geblokkeerd</Badge>}
                {plan.viewerIsOrganizer && p.role !== "organizer" && plan.status === "published" && (
                  <div className="ml-auto"><RemoveParticipant planId={plan.id} userId={p.id} name={p.displayName} /></div>
                )}
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-2 text-muted">
            {plan.participantCount === 1 ? "Er doet nog niemand anders mee; jij kunt de eerste zijn." : `${plan.participantCount} mensen doen mee.`} Namen zie je zodra je meedoet.
          </p>
        )}
        {plan.viewerIsOrganizer && plan.participantCount === 1 && plan.status === "published" && (
          <p className="mt-3 rounded-xl bg-petrol-50 p-3 text-sm text-petrol-800">
            Nog niemand aangesloten? Dat is heel normaal in het begin. Deel de link met vrienden, buren of collega&apos;s; zij kunnen zich met een eigen account aanmelden.
          </p>
        )}
        {plan.organizer && !plan.participants && (
          <p className="mt-3 text-sm">Georganiseerd door <Link href={`/mensen/${plan.organizer.id}`} className="font-semibold text-petrol-700 underline">{plan.organizer.displayName}</Link></p>
        )}
      </Card>

      {user && !plan.viewerIsOrganizer && (
        <div className="text-center"><ReportButton targetType="plan" targetId={plan.id} label="Dit plan melden" /></div>
      )}
    </div>
  );
}

function Info({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="rounded-xl bg-paper px-4 py-3">
      <dt className="text-xs font-bold uppercase tracking-[.08em] text-muted">{label}</dt>
      <dd className="mt-0.5 font-medium">{children}</dd>
    </div>
  );
}
