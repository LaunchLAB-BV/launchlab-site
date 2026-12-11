import { Suspense } from "react";
import { Alert, PageSkeleton, PageTitle } from "@/components/ui";
import { formatDateTimeShort } from "@/lib/format";
import { listAuditLog } from "@/server/services/admin";
import { isModerator } from "@/server/services/guards";
import { requireUser } from "@/server/session";

export const metadata = { title: "Beheerlog" };

export default function Page() {
  return (
    <>
      <PageTitle>Beheerlog</PageTitle>
      <Suspense fallback={<PageSkeleton />}><Content /></Suspense>
    </>
  );
}

async function Content() {
  const user = await requireUser("/beheer/log");
  if (!isModerator(user)) return <Alert tone="error">Geen toegang.</Alert>;
  const log = await listAuditLog(user);
  return (
    <div className="overflow-x-auto rounded-2xl border border-line bg-white">
      <table className="w-full text-left text-sm">
        <thead className="bg-sand"><tr><th className="px-3 py-2">Tijd</th><th className="px-3 py-2">Wie</th><th className="px-3 py-2">Actie</th><th className="px-3 py-2">Doel</th></tr></thead>
        <tbody className="divide-y divide-line">
          {log.map((l) => (
            <tr key={l.id}><td className="px-3 py-2 whitespace-nowrap">{formatDateTimeShort(l.at)}</td><td className="px-3 py-2">{l.actor}</td><td className="px-3 py-2 font-semibold">{l.action}</td><td className="px-3 py-2 font-mono text-xs">{l.targetType}:{l.targetId.slice(0, 8)}</td></tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
