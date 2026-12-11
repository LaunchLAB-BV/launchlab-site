import { connection } from "next/server";
import { Suspense } from "react";
import { LoginForm } from "@/components/auth/AuthForm";
import { PageSkeleton } from "@/components/ui";
import { demoEntryEnabled } from "@/server/services/demo";

export const metadata = { title: "Inloggen" };

/** Per verzoek bepaald, zodat de knop de runtime-instelling volgt en niet die van de build. */
async function DemoEntry() {
  await connection();
  if (!demoEntryEnabled()) return null;
  return (
    <form method="post" action="/api/dev/demo-session" className="mt-5 rounded-2xl border border-petrol-100 bg-petrol-50 p-4 text-center">
      <p className="mb-3 text-sm text-petrol-800">Even uitproberen met fictieve plannen en een voorbeeldprofiel?</p>
      <button type="submit" className="min-h-11 rounded-xl bg-white px-5 text-sm font-bold text-petrol-700 shadow-sm hover:bg-petrol-100">Bekijk de demo als Chantal</button>
    </form>
  );
}

export default function Page() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <LoginForm />
      <Suspense fallback={null}>
        <DemoEntry />
      </Suspense>
    </Suspense>
  );
}
