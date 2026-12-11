"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { api, ApiError } from "@/lib/client";
import { Alert, Button } from "@/components/ui";

type Action = "claim" | "release" | "in_review" | "resolve" | "dismiss" | "hide_plan" | "unhide_plan" | "cancel_plan" | "restrict_user" | "unrestrict_user";

export function ReportActions({ reportId, hasPlan, planHidden, hasUser, userRestricted, closed, assignedToMe, unassigned }: {
  reportId: string; hasPlan: boolean; planHidden: boolean; hasUser: boolean; userRestricted: boolean; closed: boolean; assignedToMe: boolean; unassigned: boolean;
}) {
  const router = useRouter();
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState<Action | null>(null);
  const [msg, setMsg] = useState<{ tone: "success" | "error"; text: string } | null>(null);
  async function act(action: Action) {
    setBusy(action);
    setMsg(null);
    try {
      await api(`/api/admin/reports/${reportId}`, { method: "POST", json: { action, note } });
      setMsg({ tone: "success", text: "Actie uitgevoerd en vastgelegd in het beheerlog." });
      setNote("");
    } catch (e) {
      setMsg({ tone: "error", text: (e as ApiError).message });
    } finally {
      setBusy(null);
      router.refresh();
    }
  }
  const b = (a: Action, label: string, variant: "primary" | "ghost" | "danger" = "ghost") => (
    <Button key={a} variant={variant} busy={busy === a} disabled={busy !== null} onClick={() => act(a)} className="min-h-11">{label}</Button>
  );
  return (
    <div className="space-y-4">
      <div>
        <label htmlFor="note" className="text-sm font-semibold">Notitie bij de actie (intern)</label>
        <textarea id="note" value={note} onChange={(e) => setNote(e.target.value)} rows={2} maxLength={500} className="mt-1 w-full rounded-xl border border-line p-3" />
      </div>
      <div className="flex flex-wrap gap-2">
        {unassigned && b("claim", "Aan mij toewijzen")}
        {assignedToMe && b("release", "Vrijgeven voor een collega")}
        {!closed && b("in_review", "In behandeling nemen")}
        {hasPlan && (planHidden ? b("unhide_plan", "Plan weer tonen") : b("hide_plan", "Plan verbergen", "danger"))}
        {hasPlan && b("cancel_plan", "Plan annuleren", "danger")}
        {hasUser && (userRestricted ? b("unrestrict_user", "Beperking opheffen") : b("restrict_user", "Account beperken", "danger"))}
      </div>
      {!closed && <div className="flex flex-wrap gap-2 border-t border-line pt-4">{b("resolve", "Afhandelen", "primary")}{b("dismiss", "Sluiten zonder actie")}</div>}
      {msg && <Alert tone={msg.tone}>{msg.text}</Alert>}
    </div>
  );
}
