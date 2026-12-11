import Link from "next/link";
import { Suspense } from "react";
import { MarkAllRead } from "@/components/MarkAllRead";
import { EmptyState, PageSkeleton, PageTitle, cx } from "@/components/ui";
import { formatDateTimeShort } from "@/lib/format";
import { listNotifications, type NotificationDto } from "@/server/services/notifications";
import { requireUser } from "@/server/session";

export const metadata = { title: "Meldingen" };

export default function Page() {
  return (
    <>
      <PageTitle>Meldingen</PageTitle>
      <Suspense fallback={<PageSkeleton />}><Content /></Suspense>
    </>
  );
}

function describe(n: NotificationDto): { text: string; href: string | null; icon: string } {
  const d = n.data as Record<string, string | number | string[] | null>;
  const t = d.title ? `‘${d.title}’` : "een plan";
  const plan = n.planId ? `/plannen/${n.planId}` : null;
  switch (n.type) {
    case "participant_joined": return { icon: "🙌", text: `${d.name ?? "Iemand"} doet mee met ${t}.`, href: plan };
    case "participant_left": return { icon: "👋", text: `${d.name ?? "Iemand"} heeft zich uitgeschreven voor ${t}. Er is weer een plek vrij.`, href: plan };
    case "removed_from_plan": return { icon: "ℹ️", text: `De organisator heeft je uit ${t} verwijderd.`, href: null };
    case "plan_changed": return { icon: "✏️", text: `${t} is gewijzigd: ${(d.fields as string[] | undefined)?.join(" en ") ?? "details"}.`, href: plan };
    case "plan_cancelled": return { icon: "❌", text: `${t} is geannuleerd.${d.reason ? ` Toelichting: ${d.reason}` : ""}`, href: plan };
    case "chat_activity": return { icon: "💬", text: `${d.count ?? 1} ${Number(d.count) === 1 ? "nieuw bericht" : "nieuwe berichten"} in ${t}.`, href: n.planId ? `/plannen/${n.planId}/chat` : null };
    case "feedback_request": return { icon: "⭐", text: `Was je bij ${t}? Vertel privé of je nog eens wilt afspreken.`, href: plan };
    case "waitlist_offer": return {icon:"🙌",text:`Er is een plek voor je vrijgekomen bij ${t}. Open het plan om je aanbod op tijd te accepteren.`,href:plan};
    case "waitlist_expired": return {icon:"⌛",text:`Je aanbod voor ${t} is verlopen. Bekijk het plan voor de actuele beschikbaarheid.`,href:plan};
    case "participation_confirmed": return {icon:"✅",text:`${d.name??"Een deelnemer"} heeft bevestigd erbij te zijn bij ${t}.`,href:plan};
    case "plan_reminder": return {icon:"📅",text:`Binnenkort: ${t}. Controleer de ontmoetingsplek en bevestig dat je komt.`,href:plan};
    case "circle_created": return {icon:"💜",text:"Jullie willen nog eens afspreken. Je privékring staat klaar.",href:typeof d.circleId==="string"?`/kring/${d.circleId}`:"/kring"};
    case "circle_poll": return {icon:"🗓️",text:`Er is een nieuwe datumprikker in ${d.title??"jullie kring"}: ${d.question??"wanneer past het?"}`,href:typeof d.circleId==="string"?`/kring/${d.circleId}`:"/kring"};
    case "appeal_update": return {icon:"🛡️",text:"Er is een update over je bezwaar. Bekijk de toelichting.",href:"/instellingen/bezwaar"};
    case "report_update": return { icon: "🛡️", text: `Je melding is ${d.status === "resolved" ? "afgehandeld" : "beoordeeld en gesloten"}. Bedankt.`, href: "/instellingen#meldingen" };
    default: return { icon: "🔔", text: "Nieuwe melding", href: plan };
  }
}

async function Content() {
  const user = await requireUser("/meldingen");
  const list = await listNotifications(user.id);
  if (list.length === 0) return <EmptyState icon="🔔" title="Geen meldingen">Hier zie je wanneer iemand meedoet, een plan wijzigt of er nieuwe berichten zijn.</EmptyState>;
  return (
    <>
      <MarkAllRead hasUnread={list.some((n) => !n.read)} />
      <ul className="divide-y divide-line overflow-hidden rounded-2xl border border-line bg-white">
        {list.map((n) => {
          const d = describe(n);
          const inner = (
            <>
              <span className="text-xl" aria-hidden>{d.icon}</span>
              <span className="flex-1">
                <span className={cx("block", !n.read && "font-semibold")}>{d.text}</span>
                <span className="block text-xs text-muted">{formatDateTimeShort(n.at)}</span>
              </span>
              {!n.read && <span className="size-2.5 rounded-full bg-ember-600" aria-label="Ongelezen" />}
            </>
          );
          return (
            <li key={n.id}>
              {d.href ? <Link href={d.href} className="flex items-center gap-3 px-4 py-3.5 hover:bg-paper">{inner}</Link>
                : <div className="flex items-center gap-3 px-4 py-3.5">{inner}</div>}
            </li>
          );
        })}
      </ul>
    </>
  );
}
