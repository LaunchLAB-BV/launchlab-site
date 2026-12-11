import { Suspense } from "react";
import { VerifyEmail } from "@/components/auth/AuthForm";
import { PageSkeleton } from "@/components/ui";

export const metadata = { title: "E-mail bevestigen" };

export default function Page() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <VerifyEmail />
    </Suspense>
  );
}
