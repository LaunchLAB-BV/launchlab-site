"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { Button } from "@/components/ui";

type BIP = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: string }> };

/** Installatie als app (PWA). Op iOS tonen we uitleg, omdat Safari geen installatieknop aanbiedt. */
export function InstallPrompt() {
  const [evt, setEvt] = useState<BIP | null>(null);
  const noop = () => () => {};
  const ios = useSyncExternalStore(noop, () => /iphone|ipad|ipod/i.test(navigator.userAgent), () => false);
  const installed = useSyncExternalStore(noop, () => window.matchMedia("(display-mode: standalone)").matches, () => false);
  useEffect(() => {
    const h = (e: Event) => { e.preventDefault(); setEvt(e as BIP); };
    window.addEventListener("beforeinstallprompt", h);
    return () => window.removeEventListener("beforeinstallprompt", h);
  }, []);
  if (installed) return <p className="text-sm text-muted">Frendie is geïnstalleerd op dit apparaat.</p>;
  if (evt) return <Button variant="ghost" onClick={async () => { await evt.prompt(); setEvt(null); }}>Installeer Frendie als app</Button>;
  if (ios) return <p className="text-sm text-muted">Installeren op iPhone: tik in Safari op <strong>Deel</strong> en kies <strong>Zet op beginscherm</strong>.</p>;
  return <p className="text-sm text-muted">Je kunt Frendie via het menu van je browser installeren als app.</p>;
}
