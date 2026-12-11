"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState, useSyncExternalStore, type ComponentProps } from "react";
import { api, ApiError } from "@/lib/client";
import { safeReturnPath } from "@/lib/navigation";
import { Alert, Button, Card, Field, describedBy, inputClass } from "@/components/ui";

/** true zodra JavaScript actief is; tot die tijd zijn verzendknoppen uitgeschakeld (wachtwoorden nooit via een kale form-post). */
function useHydrated() {
  return useSyncExternalStore(() => () => {}, () => true, () => false);
}

function PasswordInput(props: ComponentProps<"input">) {
  const [show, setShow] = useState(false);
  return (
    <div className="relative">
      <input {...props} type={show ? "text" : "password"} className={`${inputClass} pr-24`} />
      <button type="button" aria-controls={props.id} aria-pressed={show} onClick={() => setShow((v) => !v)} className="absolute inset-y-0 right-1 min-w-20 rounded-lg px-3 text-sm font-semibold text-petrol-700 hover:bg-petrol-50">
        {show ? "Verberg" : "Toon"}<span className="sr-only"> wachtwoord</span>
      </button>
    </div>
  );
}

export function LoginForm() {
  const hydrated = useHydrated();
  const router = useRouter();
  const sp = useSearchParams();
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<ApiError | null>(null);
  const expired = sp.get("verlopen") === "1";

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    setErr(null);
    const f = new FormData(e.currentTarget);
    try {
      await api("/api/auth/login", { method: "POST", json: { email: f.get("email"), password: f.get("password") } });
      router.replace(safeReturnPath(sp.get("volgende"), "/voor-jou"));
      router.refresh();
    } catch (e) {
      setErr(e as ApiError);
      setBusy(false);
    }
  }

  return (
    <Card className="p-6 sm:p-9">
      <p className="mb-3 text-sm font-bold text-petrol-700">Jouw volgende leuke plan begint hier</p>
      <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">Welkom terug.</h1>
      <p className="mt-3 leading-relaxed text-muted">Log in om je plannen en chats te bekijken. Wie zie jij binnenkort?</p>
      {sp.get("push")==="controleer"&&<Alert tone="warning" className="mt-4">Je bent uitgelogd. De pushkoppeling kon niet volledig worden verwijderd. Controleer de meldingsrechten voor Frendie in je browser, zeker op een gedeeld apparaat.</Alert>}
      {expired && <Alert tone="warning" className="mt-4">Je sessie is verlopen. Log opnieuw in, dan ga je verder waar je was.</Alert>}
      <form method="post" onSubmit={submit} className="mt-6 space-y-4" noValidate>
        <Field id="email" label="E-mailadres">
          <input id="email" name="email" type="email" autoComplete="email" required className={inputClass} />
        </Field>
        <Field id="password" label="Wachtwoord">
          <PasswordInput id="password" name="password" autoComplete="current-password" required />
        </Field>
        {err && <Alert tone="error">{err.message}</Alert>}
        <Button type="submit" busy={busy} disabled={!hydrated} className="w-full">Inloggen</Button>
      </form>
      <div className="mt-5 flex flex-wrap justify-between gap-2 text-sm">
        <Link href="/wachtwoord-vergeten" className="font-semibold text-petrol-700 underline-offset-4 hover:underline">Wachtwoord vergeten?</Link>
        <Link href={`/registreren${sp.get("volgende") ? `?volgende=${encodeURIComponent(safeReturnPath(sp.get("volgende")))}` : ""}`} className="font-semibold text-petrol-700 underline-offset-4 hover:underline">Nog geen account? Aanmelden</Link>
      </div>
    </Card>
  );
}

export function RegisterForm() {
  const hydrated = useHydrated();
  const router = useRouter();
  const sp = useSearchParams();
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<ApiError | null>(null);

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    setErr(null);
    const f = new FormData(e.currentTarget);
    try {
      await api("/api/auth/register", { method: "POST", json: { email: f.get("email"), password: f.get("password") } });
      const next = safeReturnPath(sp.get("volgende"), "");
      router.replace(next ? `/onboarding?volgende=${encodeURIComponent(next)}` : "/onboarding");
      router.refresh();
    } catch (e) {
      setErr(e as ApiError);
      setBusy(false);
    }
  }
  const fe = err?.fields ?? {};
  return (
    <Card className="p-6 sm:p-9">
      <p className="mb-3 text-sm font-bold text-petrol-700">Nieuwe mensen. Echte plannen.</p>
      <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">Er is plek voor jou.</h1>
      <p className="mt-3 leading-relaxed text-muted">Maak je account en vertel kort wat je leuk vindt. Dan helpen we je op weg naar je eerste plan.</p>
      <form method="post" onSubmit={submit} className="mt-6 space-y-4" noValidate>
        <Field id="email" label="E-mailadres" error={fe.email}>
          <input id="email" name="email" type="email" autoComplete="email" required className={inputClass}
            aria-invalid={Boolean(fe.email)} aria-describedby={describedBy("email", undefined, fe.email)} />
        </Field>
        <Field id="password" label="Wachtwoord" hint="Minimaal 10 tekens. Een zin van een paar woorden werkt prima." error={fe.password}>
          <PasswordInput id="password" name="password" autoComplete="new-password" required minLength={10}
            aria-invalid={Boolean(fe.password)} aria-describedby={describedBy("password", "x", fe.password)} />
        </Field>
        <p className="text-sm text-muted">
          Frendie is alleen voor vriendschap en voor mensen van 18+. Door je aan te melden ga je akkoord met de{" "}
          <Link href="/regels" className="font-semibold text-petrol-700 underline">communityregels</Link> en lees je de{" "}
          <Link href="/privacy" className="font-semibold text-petrol-700 underline">privacyverklaring</Link>.
        </p>
        {err && !err.fields && <Alert tone="error">{err.message}</Alert>}
        {err?.fields && <Alert tone="error">{err.message}</Alert>}
        <Button type="submit" busy={busy} disabled={!hydrated} className="w-full">Account aanmaken</Button>
      </form>
      <p className="mt-5 text-sm">
        Heb je al een account? <Link href={`/inloggen${sp.get("volgende") ? `?volgende=${encodeURIComponent(safeReturnPath(sp.get("volgende")))}` : ""}`} className="font-semibold text-petrol-700 underline-offset-4 hover:underline">Inloggen</Link>
      </p>
    </Card>
  );
}

export function ForgotForm() {
  const hydrated = useHydrated();
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const [err, setErr] = useState<ApiError | null>(null);
  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true);
    setErr(null);
    try {
      await api("/api/auth/forgot", { method: "POST", json: { email: new FormData(e.currentTarget).get("email") } });
      setSent(true);
    } catch (e) {
      setErr(e as ApiError);
    } finally {
      setBusy(false);
    }
  }
  return (
    <Card className="p-6 sm:p-9">
      <h1 className="text-3xl font-bold tracking-tight">Wachtwoord vergeten</h1>
      {sent ? (
        <Alert tone="success" className="mt-4" title="Check je mail">
          Als er een account bij dit e-mailadres hoort, sturen we een link om een nieuw wachtwoord in te stellen. De link is 2 uur geldig.
        </Alert>
      ) : (
        <form method="post" onSubmit={submit} className="mt-6 space-y-4" noValidate>
          <Field id="email" label="E-mailadres" hint="We sturen je een link om een nieuw wachtwoord in te stellen.">
            <input id="email" name="email" type="email" autoComplete="email" required className={inputClass} aria-describedby="email-hint" />
          </Field>
          {err && <Alert tone="error">{err.message}</Alert>}
          <Button type="submit" busy={busy} disabled={!hydrated} className="w-full">Stuur herstellink</Button>
        </form>
      )}
      <p className="mt-5 text-sm"><Link href="/inloggen" className="font-semibold text-petrol-700 underline">Terug naar inloggen</Link></p>
    </Card>
  );
}

export function ResetForm() {
  const hydrated = useHydrated();
  const router = useRouter();
  const sp = useSearchParams();
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<ApiError | null>(null);
  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true);
    setErr(null);
    try {
      await api("/api/auth/reset", { method: "POST", json: { token: sp.get("token"), password: new FormData(e.currentTarget).get("password") } });
      router.replace("/voor-jou");
      router.refresh();
    } catch (e) {
      setErr(e as ApiError);
      setBusy(false);
    }
  }
  return (
    <Card className="p-6 sm:p-9">
      <h1 className="text-3xl font-bold tracking-tight">Nieuw wachtwoord</h1>
      <form method="post" onSubmit={submit} className="mt-6 space-y-4" noValidate>
        <Field id="password" label="Nieuw wachtwoord" hint="Minimaal 10 tekens. Je wordt op andere apparaten uitgelogd." error={err?.fields?.password}>
          <PasswordInput id="password" name="password" autoComplete="new-password" required minLength={10} aria-invalid={Boolean(err?.fields?.password)} aria-describedby={describedBy("password", "x", err?.fields?.password)} />
        </Field>
        {err && <Alert tone="error">{err.message} {err.code === "token_invalid" && <Link href="/wachtwoord-vergeten" className="font-semibold underline">Nieuwe link aanvragen</Link>}</Alert>}
        <Button type="submit" busy={busy} disabled={!hydrated} className="w-full">Wachtwoord opslaan</Button>
      </form>
    </Card>
  );
}

export function VerifyEmail() {
  const sp = useSearchParams();
  const router = useRouter();
  const [state, setState] = useState<"idle" | "busy" | "ok" | "error">("idle");
  const [msg, setMsg] = useState("");
  async function verify() {
    setState("busy");
    try {
      await api("/api/auth/verify", { method: "POST", json: { token: sp.get("token") } });
      setState("ok");
      router.refresh();
    } catch (e) {
      setMsg((e as ApiError).message);
      setState("error");
    }
  }
  return (
    <Card className="p-6 sm:p-9">
      <h1 className="text-3xl font-bold tracking-tight">E-mailadres bevestigen</h1>
      {state === "ok" ? (
        <>
          <Alert tone="success" className="mt-4" title="Gelukt!">Je e-mailadres is bevestigd. Je kunt nu plannen maken en meedoen.</Alert>
          <Button className="mt-5 w-full" onClick={() => router.push("/ontdekken")}>Ontdek plannen</Button>
        </>
      ) : state === "error" ? (
        <>
          <Alert tone="error" className="mt-4">{msg}</Alert>
          <p className="mt-4 text-sm">Ingelogd? Vraag een nieuwe link aan via <Link href="/profiel" className="font-semibold text-petrol-700 underline">je profiel</Link>.</p>
        </>
      ) : (
        <>
          <p className="mt-2 text-muted">Klik op de knop om je e-mailadres te bevestigen.</p>
          <Button className="mt-5 w-full" busy={state === "busy"} onClick={verify}>Bevestig mijn e-mailadres</Button>
        </>
      )}
    </Card>
  );
}
