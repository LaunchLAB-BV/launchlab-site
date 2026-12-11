import { config } from "@/server/config";
import { Suspense } from "react";
import { LoginForm } from "@/components/auth/AuthForm";
import { PageSkeleton } from "@/components/ui";

export const metadata = { title: "Inloggen" };

export default function Page() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <LoginForm />
      {process.env.NODE_ENV === "development" && config.demoMode() && (
        <form method="post" action="/api/dev/demo-session" className="mt-5 rounded-2xl border border-petrol-100 bg-petrol-50 p-4 text-center">
          <p className="mb-3 text-sm text-petrol-800">Even uitproberen met fictieve plannen en een voorbeeldprofiel?</p>
          <button type="submit" className="min-h-11 rounded-xl bg-white px-5 text-sm font-bold text-petrol-700 shadow-sm hover:bg-petrol-100">Bekijk de demo als Chantal</button>
        </form>
      )}
    </Suspense>
  );
}
