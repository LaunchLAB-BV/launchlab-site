"use client";

import { Button } from "@/components/ui";
import { useTransition } from "react";

export default function ErrorPage({ retry }: { error: unknown; retry: () => void }) {
  const [pending, startTransition] = useTransition();
  return (
    <main id="inhoud" className="mx-auto max-w-md px-4 py-16 text-center">
      <h1 className="text-2xl font-bold">Er ging iets mis</h1>
      <p className="mt-2 text-muted">Dat ligt aan ons, niet aan jou. Probeer het opnieuw; lukt het niet, kom dan zo terug.</p>
      <Button className="mt-6" busy={pending} onClick={() => startTransition(retry)}>Opnieuw proberen</Button>
    </main>
  );
}
