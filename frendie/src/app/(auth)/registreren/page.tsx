import { Suspense } from "react";
import { RegisterForm } from "@/components/auth/AuthForm";
import { PageSkeleton } from "@/components/ui";

export const metadata = { title: "Aanmelden" };

export default function Page() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <RegisterForm />
    </Suspense>
  );
}
