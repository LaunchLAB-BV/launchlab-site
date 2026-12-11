import { Suspense } from "react";
import { ProfileEditor } from "@/components/profile/ProfileEditor";
import { PageSkeleton, PageTitle } from "@/components/ui";
import { activeRegion } from "@/config/pilot";
import { getOwnProfile } from "@/server/services/profile";
import { requireUser } from "@/server/session";

export const metadata = { title: "Profiel bewerken" };

export default function Page() {
  return (
    <div className="mx-auto max-w-2xl">
      <PageTitle>Profiel bewerken</PageTitle>
      <Suspense fallback={<PageSkeleton />}><Content /></Suspense>
    </div>
  );
}

async function Content() {
  const user = await requireUser("/profiel/bewerken");
  const profile = (await getOwnProfile(user.id))!;
  const region = activeRegion();
  return <ProfileEditor profile={profile} places={region.places} regionName={region.name} />;
}
