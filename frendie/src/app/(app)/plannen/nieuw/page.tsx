import { Suspense } from "react";
import { PlanForm } from "@/components/plans/PlanForm";
import { Alert, LinkButton, PageSkeleton, PageTitle } from "@/components/ui";
import { activeRegion } from "@/config/pilot";
import { daysFromNowKey } from "@/lib/format";
import { getOwnProfile } from "@/server/services/profile";
import { requireUser } from "@/server/session";

export const metadata = { title: "Maak een plan" };

export default function Page() {
  return (
    <div className="mx-auto max-w-2xl">
      <PageTitle sub="Kleine, concrete plannen werken het best. Je bent zelf automatisch deelnemer.">Maak een plan</PageTitle>
      <Suspense fallback={<PageSkeleton />}><Content /></Suspense>
    </div>
  );
}

async function Content() {
  const user = await requireUser("/plannen/nieuw");
  if (!user.emailVerified) {
    return (
      <Alert tone="warning" title="Bevestig eerst je e-mailadres">
        <p>Om een plan te maken moet je e-mailadres bevestigd zijn. Klik op de link in je mail of vraag een nieuwe aan.</p>
        <LinkButton href="/profiel" variant="ghost" className="mt-3">Naar mijn profiel</LinkButton>
      </Alert>
    );
  }
  if (user.restricted) return <Alert tone="error">Je account is tijdelijk beperkt. Je kunt nu geen plannen maken.</Alert>;
  const profile = await getOwnProfile(user.id);
  const tomorrow = daysFromNowKey(1, "Europe/Amsterdam");
  return (
    <PlanForm places={activeRegion().places} initial={{
      title: "", description: "", category: "", tags: [], date: tomorrow, startTime: "14:00", endTime: "16:00",
      placeId: profile?.placeId ?? "", areaLabel: "", meetingPoint: "", practicalInfo: "", capacity: 4,
      costType: "own", costAmount: "", energyLevel: "medium",
    }} />
  );
}
