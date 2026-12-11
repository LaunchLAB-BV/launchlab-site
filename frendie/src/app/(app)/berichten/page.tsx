import Link from "next/link";
import { Suspense } from "react";
import { EmptyState, LinkButton, PageSkeleton, PageTitle } from "@/components/ui";
import { categoryEmoji } from "@/config/catalog";
import { formatDateTimeShort, formatPlanWhen } from "@/lib/format";
import { listChats } from "@/server/services/chat";
import { requireUser } from "@/server/session";

export const metadata = { title: "Berichten" };

export default function Page() {
  return (
    <>
      <PageTitle sub="Elke activiteit heeft een eigen groepschat voor de deelnemers.">Berichten</PageTitle>
      <Suspense fallback={<PageSkeleton />}><Content /></Suspense>
    </>
  );
}

async function Content() {
  const user = await requireUser("/berichten");
  const chats = await listChats(user);
  if (chats.length === 0) {
    return (
      <EmptyState icon="💬" title="Nog geen chats" actions={<LinkButton href="/ontdekken">Ontdek plannen</LinkButton>}>
        Zodra je meedoet aan een plan, verschijnt de groepschat hier.
      </EmptyState>
    );
  }
  return (
    <ul className="divide-y divide-line overflow-hidden rounded-2xl border border-line bg-white">
      {chats.map((c) => (
        <li key={c.planId}>
          <Link href={`/plannen/${c.planId}/chat`} className="flex items-center gap-3 px-4 py-3.5 hover:bg-paper">
            <span className="flex size-12 shrink-0 items-center justify-center rounded-xl bg-sand text-2xl" aria-hidden>{categoryEmoji(c.category)}</span>
            <span className="min-w-0 flex-1">
              <span className="flex items-center gap-2">
                <span className="truncate font-semibold">{c.title}</span>
                {c.status !== "published" && <span className="shrink-0 text-xs text-muted">{c.status === "cancelled" ? "geannuleerd" : "afgelopen"}</span>}
              </span>
              <span className="block truncate text-sm text-muted">
                {c.last ? `${c.last.name}: ${c.last.body}` : formatPlanWhen(c.startsAt, c.endsAt, c.timezone)}
              </span>
            </span>
            <span className="flex shrink-0 flex-col items-end gap-1">
              {c.last && <span className="text-xs text-muted">{formatDateTimeShort(c.last.at, c.timezone)}</span>}
              {c.unread > 0 && <span className="min-w-6 rounded-full bg-ember-600 px-1.5 text-center text-xs font-bold leading-6 text-white">{c.unread}<span className="sr-only"> nieuwe berichten</span></span>}
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
