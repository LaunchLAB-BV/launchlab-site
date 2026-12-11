import { Suspense } from "react";
import { ForgotForm } from "@/components/auth/AuthForm";
import { PageSkeleton } from "@/components/ui";

export const metadata = { title: "Wachtwoord vergeten" };

export default function Page() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <ForgotForm />
    </Suspense>
  );
}
