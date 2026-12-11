import { Suspense } from "react";
import { ResetForm } from "@/components/auth/AuthForm";
import { PageSkeleton } from "@/components/ui";

export const metadata = { title: "Nieuw wachtwoord" };

export default function Page() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <ResetForm />
    </Suspense>
  );
}
