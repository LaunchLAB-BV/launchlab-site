import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ChatRoom } from "@/components/chat/ChatRoom";
import { Alert, LinkButton, PageSkeleton } from "@/components/ui";
import { config } from "@/server/config";
import { AppError } from "@/server/errors";
import { listMessages } from "@/server/services/chat";
import { requireUser } from "@/server/session";

export const metadata = { title: "Planchat" };

export default function Page(props: PageProps<"/plannen/[id]/chat">) {
  return <Suspense fallback={<PageSkeleton />}><Content params={props.params} /></Suspense>;
}

async function Content({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await requireUser(`/plannen/${id}/chat`);
  let data;
  try {
    data = await listMessages(user, id);
  } catch (e) {
    if (e instanceof AppError && e.status === 404) notFound();
    if (e instanceof AppError && e.status === 403) {
      return (
        <div className="mx-auto max-w-xl space-y-4">
          <Alert tone="info" title="Alleen voor deelnemers">Deze chat is alleen te lezen voor mensen die meedoen aan het plan.</Alert>
          <LinkButton href={`/plannen/${id}`} variant="ghost">Bekijk het plan</LinkButton>
        </div>
      );
    }
    throw e;
  }
  return (
    <div className="mx-auto max-w-3xl">
      <div className="mb-3 flex items-center gap-3">
        <Link href={`/plannen/${id}`} className="rounded-full px-2 py-1 text-sm font-semibold text-petrol-700 hover:bg-petrol-50">Plan bekijken</Link>
        <h1 className="truncate text-lg font-bold">{data.access.planTitle}</h1>
      </div>
      <ChatRoom key={id} planId={id} meId={user.id} meName={user.displayName ?? "Ik"} initial={data.messages} initialHasMoreOlder={data.hasMoreOlder}
        initialAccess={{ write: data.access.write, reason: data.access.reason }} timezone={data.access.timezone} />
      <p className="mt-2 text-xs text-muted">Chatberichten worden {config.chatRetentionDays()} dagen na afloop van het plan verwijderd. Deel geen gevoelige gegevens.</p>
    </div>
  );
}
