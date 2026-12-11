import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import { BlockButton, ReportButton } from "@/components/SafetyActions";
import { Alert, Avatar, Badge, Card, PageSkeleton } from "@/components/ui";
import { interestLabel } from "@/config/catalog";
import { AppError } from "@/server/errors";
import { getPublicProfile } from "@/server/services/profile";
import { requireUser } from "@/server/session";

export const metadata = { title: "Profiel" };

export default function Page(props: PageProps<"/mensen/[id]">) {
  return <Suspense fallback={<PageSkeleton />}><Content params={props.params} /></Suspense>;
}

async function Content({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await requireUser(`/mensen/${id}`);
  if (id === user.id) redirect("/profiel");
  const p = await getPublicProfile(user.id, id).catch((e) => { if (e instanceof AppError && e.status === 404) notFound(); throw e; });
  const since = new Intl.DateTimeFormat("nl-NL", { month: "long", year: "numeric" }).format(new Date(p.memberSince));
  return (
    <div className="mx-auto max-w-2xl space-y-5">
      {p.blockedByMe && <Alert tone="warning">Je hebt {p.displayName} geblokkeerd. Je ziet geen nieuwe berichten van deze persoon.</Alert>}
      <Card className="p-5 sm:p-6">
        <div className="flex items-center gap-4">
          <Avatar userId={p.userId} name={p.displayName} hasAvatar={p.hasAvatar} size={72} />
          <div>
            <h1 className="text-2xl font-bold">{p.displayName}</h1>
            <p className="text-muted">{p.placeName ?? ""} · lid sinds {since}</p>
          </div>
        </div>
        {p.bio && <p className="mt-4 whitespace-pre-line">{p.bio}</p>}
        {p.interests.length > 0 && (
          <div className="mt-4 flex flex-wrap gap-2">{p.interests.map((i) => <Badge key={i} tone="petrol">{interestLabel(i)}</Badge>)}</div>
        )}
        {[...p.musicGenres, ...p.musicArtists].length > 0 && (
          <div className="mt-3 flex flex-wrap gap-2">{[...p.musicGenres, ...p.musicArtists].map((g) => <Badge key={g}>{g}</Badge>)}</div>
        )}
      </Card>
      <Card className="space-y-3 p-5 sm:p-6">
        <h2 className="font-bold">Veiligheid</h2>
        <p className="text-sm text-muted">Iets niet in orde? Je kunt deze persoon melden of blokkeren. {p.displayName} ziet niet wie er meldt.</p>
        <div className="flex flex-wrap items-center gap-3">
          <BlockButton userId={p.userId} name={p.displayName} blocked={p.blockedByMe} />
          <ReportButton targetType="user" targetId={p.userId} label={`${p.displayName} melden`} className="inline-flex min-h-12 items-center rounded-full px-5 font-semibold text-err-700 hover:bg-err-50" />
        </div>
      </Card>
    </div>
  );
}
