"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { api, ApiError } from "@/lib/client";
import { Alert, Button, LinkButton, inputClass } from "@/components/ui";
import { ConfirmDialog, Dialog } from "@/components/Dialog";

type Props = {
  planId: string;
  title: string;
  isMember: boolean;
  isOrganizer: boolean;
  canJoin: boolean;
  joinBlockedReason: string | null;
  status: string;
  started: boolean;
  loggedIn: boolean;
};

/** Primaire acties op een plan. Geen optimistische updates: na elke actie tonen we de echte serverstand. */
export function PlanActions(p: Props) {
  const router = useRouter();
  const [busy, setBusy] = useState<string | null>(null);
  const [msg, setMsg] = useState<{ tone: "success" | "error"; text: string } | null>(null);
  const [confirm, setConfirm] = useState<null | "leave" | "cancel">(null);
  const [reason, setReason] = useState("");

  async function run(kind: string, url: string, body?: unknown, success?: string) {
    if (busy) return; // voorkomt dubbelklikken
    setBusy(kind);
    setMsg(null);
    try {
      await api(url, { method: "POST", json: body ?? {} });
      if (success) setMsg({ tone: "success", text: success });
    } catch (e) {
      setMsg({ tone: "error", text: (e as ApiError).message });
    } finally {
      setBusy(null);
      setConfirm(null);
      router.refresh(); // altijd terug naar de werkelijke toestand
    }
  }

  if (!p.loggedIn) {
    const next = encodeURIComponent(`/plannen/${p.planId}`);
    return (
      <div className="flex flex-wrap gap-3">
        <LinkButton href={`/registreren?volgende=${next}`}>Aanmelden en meedoen</LinkButton>
        <LinkButton href={`/inloggen?volgende=${next}`} variant="ghost">Ik heb al een account</LinkButton>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-3">
        {p.isMember ? (
          <LinkButton href={`/plannen/${p.planId}/chat`} variant="secondary">Bekijk de chat</LinkButton>
        ) : p.canJoin ? (
          <Button busy={busy === "join"} onClick={() => run("join", `/api/plans/${p.planId}/join`, {}, "Je doet mee! De ontmoetingsplek en de chat staan nu voor je klaar.")}>
            Ik doe mee
          </Button>
        ) : null}
        {p.isOrganizer && p.status !== "cancelled" && !p.started && (
          <LinkButton href={`/plannen/${p.planId}/bewerken`} variant="ghost">Plan bewerken</LinkButton>
        )}
        {p.status !== "draft" && <ShareButton planId={p.planId} title={p.title} />}
      </div>
      {!p.isMember && !p.canJoin && p.joinBlockedReason && <Alert tone="info">{p.joinBlockedReason}</Alert>}
      {msg && <Alert tone={msg.tone}>{msg.text}</Alert>}
      <div className="flex flex-wrap gap-x-2 gap-y-1 text-sm">
        {p.isMember && !p.isOrganizer && (
          <button type="button" className="inline-flex min-h-11 items-center rounded-full px-3 font-semibold text-petrol-700 underline-offset-4 hover:underline" onClick={() => setConfirm("leave")}>
            Ik kan toch niet
          </button>
        )}
        {p.isOrganizer && p.status !== "cancelled" && p.status !== "completed" && (
          <button type="button" className="inline-flex min-h-11 items-center rounded-full px-3 font-semibold text-err-700 underline-offset-4 hover:underline" onClick={() => setConfirm("cancel")}>
            Plan annuleren
          </button>
        )}
      </div>

      <ConfirmDialog open={confirm === "leave"} title="Uitschrijven voor dit plan?" confirmLabel="Ja, uitschrijven" busy={busy === "leave"}
        onCancel={() => setConfirm(null)} onConfirm={() => run("leave", `/api/plans/${p.planId}/leave`, {}, "Je bent uitgeschreven. Je plek is vrijgegeven.")}>
        Je plek komt vrij voor iemand anders en je hebt geen toegang meer tot de chat en de ontmoetingsplek.
      </ConfirmDialog>
      <ConfirmDialog open={confirm === "cancel"} title="Plan annuleren?" confirmLabel="Plan annuleren" danger busy={busy === "cancel"}
        onCancel={() => setConfirm(null)} onConfirm={() => run("cancel", `/api/plans/${p.planId}/cancel`, { reason }, "Het plan is geannuleerd. Deelnemers hebben een melding gekregen.")}>
        <p>Alle deelnemers krijgen een melding. De chat blijft nog even leesbaar.</p>
        <label htmlFor="cancel-reason" className="mt-3 block text-sm font-semibold">Korte toelichting (optioneel)</label>
        <textarea id="cancel-reason" value={reason} onChange={(e) => setReason(e.target.value)} maxLength={300} rows={2}
          className="mt-1 w-full rounded-xl border border-line p-3" />
      </ConfirmDialog>
    </div>
  );
}

export function ShareButton({ planId, title }: { planId: string; title: string }) {
  const [copied, setCopied] = useState(false);
  const [fallbackUrl, setFallbackUrl] = useState<string | null>(null);
  async function share() {
    const url = `${location.origin}/plannen/${planId}`;
    if (navigator.share) {
      try {
        await navigator.share({ title: `${title} · Frendie`, text: "Zin om samen mee te doen? Meld je met je eigen account aan voor dit plan.", url });
        return;
      } catch (e) {
        if (e instanceof Error && e.name === "AbortError") return;
      }
    }
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      setFallbackUrl(url);
    }
  }
  return (
    <>
      <Button type="button" variant="ghost" onClick={share} aria-live="polite">
        {copied ? "Link gekopieerd ✓" : "Nodig iemand uit"}
      </Button>
      <Dialog open={fallbackUrl !== null} onClose={() => setFallbackUrl(null)} title="Nodig iemand uit">
        <p>Deel deze link met iemand die je wilt meenemen. Diegene meldt zich met een eigen account aan en kiest zelf om mee te doen, zolang er plek is.</p>
        <label htmlFor={`invite-link-${planId}`} className="mt-5 block text-sm font-semibold">Link naar dit plan</label>
        <input id={`invite-link-${planId}`} readOnly value={fallbackUrl ?? ""} onFocus={(e) => e.currentTarget.select()} className={`${inputClass} mt-2 text-sm`} />
        <p className="mt-3 text-sm text-muted">Automatisch kopiëren lukt hier niet. Selecteer de link om hem zelf te kopiëren.</p>
      </Dialog>
    </>
  );
}

export function RemoveParticipant({ planId, userId, name }: { planId: string; userId: string; name: string }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [reason, setReason] = useState("");
  const [err, setErr] = useState<string | null>(null);
  async function remove() {
    setBusy(true);
    setErr(null);
    try {
      await api(`/api/plans/${planId}/participants/${userId}`, { method: "DELETE", json: { reason } });
      setOpen(false);
    } catch (e) {
      setErr((e as ApiError).message);
    } finally {
      setBusy(false);
      router.refresh();
    }
  }
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className="rounded-full px-3 py-2 text-sm font-semibold text-err-700 hover:bg-err-50">
        Verwijderen<span className="sr-only"> {name}</span>
      </button>
      <ConfirmDialog open={open} title={`${name} uit het plan verwijderen?`} confirmLabel="Verwijderen" danger busy={busy}
        onCancel={() => setOpen(false)} onConfirm={remove}>
        <p>{name} krijgt een neutrale melding, verliest direct toegang tot de chat en ontmoetingsplek, en kan niet opnieuw meedoen. Eerder gedeelde informatie kan niet worden teruggenomen.</p>
        <label htmlFor="remove-reason" className="mt-3 block text-sm font-semibold">Reden (alleen zichtbaar voor het Frendie-team)</label>
        <textarea id="remove-reason" value={reason} onChange={(e) => setReason(e.target.value)} maxLength={300} rows={2} className="mt-1 w-full rounded-xl border border-line p-3" />
        <p className="mt-2 text-sm">Gaat het om ongewenst gedrag? <Link href={`/mensen/${userId}`} className="font-semibold underline">Meld het ook</Link>.</p>
        {err && <Alert tone="error" className="mt-3">{err}</Alert>}
      </ConfirmDialog>
    </>
  );
}
