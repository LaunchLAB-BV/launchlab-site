"use client";

import { useState } from "react";
import { clearClientData } from "@/lib/client";
import { Alert, Button } from "@/components/ui";

/** Best-effort ontkoppeling vóór de sessie verdwijnt. Een netwerkfout blokkeert uitloggen niet. */
async function detachPush(): Promise<boolean> {
  if (!("serviceWorker" in navigator)) return true;
  try {
    const registration = await navigator.serviceWorker.getRegistration();
    const subscription = await registration?.pushManager.getSubscription();
    if (!subscription) return true;
    let removedFromAccount = false;
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 3000);
    try {
      const response = await fetch("/api/push", { method: "DELETE", credentials: "same-origin", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ endpoint: subscription.endpoint }), signal: controller.signal });
      removedFromAccount = response.ok;
    } catch { /* Ook zonder serververbinding proberen we de browserkoppeling te beëindigen. */ }
    finally { clearTimeout(timeout); }
    const removedFromBrowser = await subscription.unsubscribe().catch(() => false);
    return removedFromAccount || removedFromBrowser;
  } catch { return false; }
}

export function LogoutButton() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  async function logout() {
    if (busy) return;
    setBusy(true);
    setError(null);
    const detached = await detachPush();
    try {
      const response = await fetch("/api/auth/logout", { method: "POST", credentials: "same-origin" });
      if (!response.ok) throw new Error("logout_failed");
      await clearClientData();
      // Een volledige herlaadbeurt wist alle client-state na uitloggen.
      // eslint-disable-next-line @next/next/no-location-assign-relative-destination
      location.assign(detached ? "/inloggen" : "/inloggen?push=controleer");
    } catch {
      setError("Uitloggen is niet gelukt. Controleer je verbinding en probeer het opnieuw; je sessie is nog niet bevestigd afgemeld.");
      setBusy(false);
    }
  }
  return <><Button type="button" variant="ghost" busy={busy} onClick={logout}>Uitloggen</Button>{error && <Alert tone="error" className="w-full">{error}</Alert>}</>;
}
