import { safeReturnPath } from "@/lib/navigation";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { Onboarding } from "@/components/profile/Onboarding";
import { PageSkeleton } from "@/components/ui";
import { Wordmark } from "@/components/Wordmark";
import { activeRegion } from "@/config/pilot";
import { requireUser } from "@/server/session";

export const metadata = { title: "Welkom" };

export default function Page(props: PageProps<"/onboarding">) {
  return (
    <div className="min-h-dvh px-4 py-6">
      <div className="mx-auto max-w-xl">
        <Wordmark size={26} />
        <main id="inhoud" className="mt-6">
          <Suspense fallback={<PageSkeleton />}>
            <Content searchParams={props.searchParams} />
          </Suspense>
        </main>
      </div>
    </div>
  );
}

async function Content({ searchParams }: { searchParams: PageProps<"/onboarding">["searchParams"] }) {
  const user = await requireUser("/onboarding", { allowNotOnboarded: true });
  const v = (await searchParams).volgende;
  const next = typeof v === "string" ? safeReturnPath(v) : null;
  if (user.onboarded) redirect(next ?? "/voor-jou");
  const region = activeRegion();
  return <Onboarding places={region.places} regionName={region.name} emailVerified={user.emailVerified} next={next} />;
}
