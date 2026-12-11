"use client";

import { useEffect, useState } from "react";
import { api } from "@/lib/client";
import { Alert, Button } from "@/components/ui";

type Status = { enabled: boolean; publicKey: string | null; subscribed: boolean };

async function readyWorker() {
  const registration = await navigator.serviceWorker.register("/sw.js");
  if (registration.active) return registration;
  let timeout: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      navigator.serviceWorker.ready,
      new Promise<never>((_, reject) => { timeout = setTimeout(() => reject(new Error("Het koppelen duurt te lang. Herlaad de pagina en probeer het opnieuw.")), 15000); }),
    ]);
  } finally { if (timeout) clearTimeout(timeout); }
}

export function PushOptIn() {
  const [status, setStatus] = useState<Status | null>(null);
  const [supported, setSupported] = useState<boolean | null>(null);
  const [subscribed, setSubscribed] = useState(false);
  const [hasBrowserSubscription, setHasBrowserSubscription] = useState(false);
  const [denied, setDenied] = useState(false);
  const [checking, setChecking] = useState(true);
  const [revision, setRevision] = useState(0);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ error: boolean; text: string } | null>(null);

  useEffect(() => {
    let mounted = true;
    const controller = new AbortController();
    const ok = window.isSecureContext && "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
    async function check() {
      try {
        const registration = ok ? await navigator.serviceWorker.getRegistration() : undefined;
        const local = await registration?.pushManager.getSubscription();
        const response = await api<Status>(`/api/push${local ? `?endpoint=${encodeURIComponent(local.endpoint)}` : ""}`, { signal: controller.signal });
        if (!mounted) return;
        setStatus(response);
        setHasBrowserSubscription(Boolean(local));
        setSubscribed(Boolean(local && response.subscribed));
      } catch {
        if (mounted) { setStatus(null); setMessage({ error: true, text: "De koppeling van dit apparaat kon niet worden gecontroleerd. Probeer het opnieuw voordat je een instelling wijzigt." }); }
      } finally {
        if (mounted) {
          setSupported(ok);
          setDenied(ok && Notification.permission === "denied");
          setChecking(false);
        }
      }
    }
    void check();
    return () => { mounted = false; controller.abort(); };
  }, [revision]);

  function recheck() {
    setChecking(true);
    setMessage(null);
    setRevision((value) => value + 1);
  }

  async function change(action: "connect" | "disconnect") {
    if (busy || checking || !supported || !status) return;
    if (action === "connect" && (!status.enabled || !status.publicKey)) return;
    setBusy(true);
    setMessage(null);
    try {
      if (action === "disconnect") {
        const registration = await navigator.serviceWorker.getRegistration();
        const subscription = await registration?.pushManager.getSubscription();
        if (subscription) {
          await api("/api/push", { method: "DELETE", json: { endpoint: subscription.endpoint } });
          await subscription.unsubscribe();
        }
        setSubscribed(false);
        setHasBrowserSubscription(false);
        setMessage({ error: false, text: "De browserkoppeling is verwijderd. Dit apparaat ontvangt via deze koppeling geen pushmeldingen meer." });
        return;
      }

      const permission = await Notification.requestPermission();
      setDenied(permission === "denied");
      if (permission !== "granted") {
        setMessage({ error: true, text: "Je hebt geen toestemming gegeven. Je kunt je keuze later wijzigen in de meldingsinstellingen van je browser." });
        return;
      }
      const registration = await readyWorker();
      const old = await registration.pushManager.getSubscription();
      if (old) {
        await api("/api/push", { method: "DELETE", json: { endpoint: old.endpoint } });
        await old.unsubscribe();
        setSubscribed(false);
        setHasBrowserSubscription(false);
      }
      const base64 = status.publicKey!.replace(/-/g, "+").replace(/_/g, "/");
      const key = Uint8Array.from(atob(base64 + "=".repeat((4 - base64.length % 4) % 4)), (c) => c.charCodeAt(0));
      const subscription = await registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key });
      try {
        await api("/api/push", { method: "POST", json: subscription.toJSON() });
      } catch (e) {
        await subscription.unsubscribe().catch(() => false);
        throw e;
      }
      setSubscribed(true);
      setHasBrowserSubscription(true);
      setMessage({ error: false, text: "Dit apparaat is gekoppeld aan je account. Zet hierboven ook ‘Pushmeldingen’ aan en sla je voorkeuren op om updates te ontvangen." });
    } catch (e) {
      setMessage({ error: true, text: e instanceof Error ? e.message : "Koppelen is niet gelukt. Probeer het opnieuw." });
    } finally { setBusy(false); }
  }

  return (
    <div className="space-y-3">
      <h3 className="font-bold">Meldingen op dit apparaat</h3>
      {supported === false ? <p className="text-sm leading-relaxed text-muted">Deze browser ondersteunt push hier niet. Op een geschikt apparaat kun je Frendie aan je beginscherm toevoegen en de instellingen vanuit die app openen.</p>
        : checking ? <p className="text-sm text-muted" role="status">Koppeling controleren…</p>
          : status && <>
            <p className="text-sm leading-relaxed text-muted">Je geeft alleen toestemming na het indrukken van de knop. De pushmelding bevat een algemene tekst; geen chatinhoud of ontmoetingsadres.</p>
            {subscribed && <p className="text-sm font-semibold text-ok-700">Dit apparaat is gekoppeld aan je account.</p>}
            {hasBrowserSubscription && !subscribed && <p className="text-sm text-muted">Er bestaat een browserkoppeling die niet aan dit account is gekoppeld. Je kunt die verwijderen of het apparaat opnieuw koppelen.</p>}
            {!status.enabled && <p className="text-sm text-muted">Push staat nog niet aan voor deze omgeving. Je voorkeur wordt bewaard en meldingen binnen Frendie blijven beschikbaar.</p>}
            {denied && <Alert tone="info">Je browser blokkeert meldingen voor Frendie. Pas dit aan bij de site-instellingen van je browser als je push wilt gebruiken.</Alert>}
            <div className="flex flex-wrap gap-3">
              {subscribed || hasBrowserSubscription ? <Button type="button" variant="ghost" onClick={() => change("disconnect")} busy={busy}>{subscribed ? "Dit apparaat ontkoppelen" : "Browserkoppeling verwijderen"}</Button> : null}
              {!subscribed && status.enabled && <Button type="button" variant="ghost" onClick={() => change("connect")} busy={busy} disabled={denied}>{hasBrowserSubscription ? "Koppelen aan dit account" : "Meldingen op dit apparaat toestaan"}</Button>}
            </div>
          </>}
      {message && <Alert tone={message.error ? "error" : "success"}>{message.text}{message.error && !busy && <button type="button" className="ml-1 font-semibold underline" onClick={recheck}>Status opnieuw controleren</button>}</Alert>}
    </div>
  );
}
