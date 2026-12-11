import { notFound } from "next/navigation";
import { Suspense } from "react";
import { PlanForm } from "@/components/plans/PlanForm";
import { Alert, PageSkeleton, PageTitle } from "@/components/ui";
import { activeRegion } from "@/config/pilot";
import { utcIsoToZoned } from "@/lib/format";
import { AppError } from "@/server/errors";
import { getPlanForViewer } from "@/server/services/plans";
import { requireUser } from "@/server/session";

export const metadata = { title: "Plan bewerken" };

export default function Page(props: PageProps<"/plannen/[id]/bewerken">) {
  return (
    <div className="mx-auto max-w-2xl">
      <PageTitle>Plan bewerken</PageTitle>
      <Suspense fallback={<PageSkeleton />}><Content params={props.params} /></Suspense>
    </div>
  );
}

async function Content({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await requireUser(`/plannen/${id}/bewerken`);
  const plan = await getPlanForViewer(user, id).catch((e) => { if (e instanceof AppError && e.status === 404) notFound(); throw e; });
  if (!plan.viewerIsOrganizer) return <Alert tone="error">Alleen de organisator kan dit plan bewerken.</Alert>;
  if (plan.status === "cancelled" || new Date(plan.startsAt) <= new Date()) {
    return <Alert tone="info">Dit plan is geannuleerd, begonnen of voorbij en kan niet meer worden bewerkt.</Alert>;
  }
  const s = utcIsoToZoned(plan.startsAt, plan.timezone);
  const e = utcIsoToZoned(plan.endsAt, plan.timezone);
  return (
    <PlanForm key={plan.id} places={activeRegion().places} planId={plan.id} isDraft={plan.status === "draft"} participantCount={plan.participantCount}
      initial={{
        title: plan.title, description: plan.description, category: plan.category, tags: plan.tags, date: s.date, startTime: s.time,
        endTime: e.time, placeId: plan.placeId, areaLabel: plan.areaLabel ?? "", meetingPoint: plan.meeting?.meetingPoint ?? "",
        practicalInfo: plan.meeting?.practicalInfo ?? "", capacity: plan.capacity, costType: plan.costType,
        firstTimerFriendly: plan.firstTimerFriendly, welcomeText: plan.welcomeText ?? "", hostCommitment: plan.hostCommitment, circleId: plan.circleId, visibility: plan.visibility,
        costAmount: plan.costAmountCents != null ? (plan.costAmountCents / 100).toFixed(2).replace(".", ",") : "", energyLevel: plan.energyLevel,
      }} />
  );
}
