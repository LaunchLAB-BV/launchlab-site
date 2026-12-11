"use client";

import Link from "next/link";
import { useState } from "react";
import { api, ApiError } from "@/lib/client";
import { formatDateTimeShort } from "@/lib/format";
import { REPORT_REASONS } from "@/config/catalog";
import { Alert, Badge, Button, Card, Field, inputClass } from "@/components/ui";
import { useApiResource } from "./useApiResource";

type AppealStatus = "open" | "in_review" | "upheld" | "changed";
type Appeal = { id: string; displayName?: string; restricted?: boolean; reportId: string | null; reason: string; status: AppealStatus; reviewNote: string | null; createdAt: string };
type Data = { appeals: Appeal[]; reportOptions: { id: string; reason: string; status: string; createdAt: string }[]; restricted: boolean };
const labels: Record<AppealStatus, string> = { open: "Ontvangen", in_review: "In behandeling", upheld: "Beslissing blijft staan", changed: "Beslissing aangepast" };

export function Appeals({ admin = false }: { admin?: boolean }) {
  const resource = useApiResource<Data>(admin ? "/api/admin/appeals" : "/api/appeals");
  const [reason, setReason] = useState("");
  const [report, setReport] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ error: boolean; text: string } | null>(null);

  async function send(e: React.FormEvent) {
    e.preventDefault();
    if (busy) return;
    if (reason.trim().length < 20) {
      setMessage({ error: true, text: "Leg in minstens 20 tekens uit wat je wilt laten herbeoordelen." });
      document.getElementById("appeal-reason")?.focus();
      return;
    }
    setBusy(true);
    setMessage(null);
    try {
      await api("/api/appeals", { method: "POST", json: { reason: reason.trim(), reportId: report || null } });
      setReason("");
      setReport("");
      setMessage({ error: false, text: "Je verzoek is ontvangen. Je ziet de reactie hier en bij je meldingen." });
      resource.reload();
    } catch (e) {
      setMessage({ error: true, text: (e as ApiError).message });
    } finally { setBusy(false); }
  }

  return (
    <div className="space-y-5">
      {!admin && resource.data?.restricted && <Alert tone="warning" title="Je account is beperkt">Je kunt hier om een herbeoordeling vragen. De beperking verandert pas als het team daar een besluit over heeft genomen.</Alert>}
      {!admin && <Card className="p-5 sm:p-6">
        <h2 className="text-xl font-bold tracking-tight">Laat een beslissing opnieuw bekijken.</h2>
        <p className="mt-2 text-sm leading-relaxed text-muted">Vertel wat er volgens jou niet klopt en welke context het team moet meenemen. Je verzoek is alleen zichtbaar voor jou en het moderatieteam.</p>
        <form onSubmit={send} className="mt-5">
          <fieldset disabled={busy || !resource.data} className="space-y-4">
            <Field id="appeal-report" label="Waar gaat het over?">
              <select id="appeal-report" className={inputClass} value={report} onChange={(e) => setReport(e.target.value)}>
                <option value="">Mijn account of een andere beslissing</option>
                {resource.data?.reportOptions.map((r) => <option key={r.id} value={r.id}>Mijn melding: {REPORT_REASONS.find((x) => x.id === r.reason)?.label ?? r.reason} · {formatDateTimeShort(r.createdAt)}</option>)}
              </select>
            </Field>
            <Field id="appeal-reason" label="Jouw toelichting" hint="Minimaal 20 en maximaal 2000 tekens. Deel alleen wat nodig is voor je verzoek.">
              <textarea id="appeal-reason" className={inputClass} rows={5} value={reason} onChange={(e) => setReason(e.target.value)} minLength={20} maxLength={2000} required aria-describedby="appeal-reason-hint" />
            </Field>
            <Button type="submit" busy={busy} disabled={!resource.data}>Herbeoordeling aanvragen</Button>
          </fieldset>
        </form>
      </Card>}
      {message && <Alert tone={message.error ? "error" : "success"}>{message.text}</Alert>}
      {resource.error && <Alert tone="error">{resource.error} <button type="button" className="font-semibold underline" onClick={resource.reload}>Verzoeken opnieuw laden</button></Alert>}
      {!resource.data ? !resource.error && <p className="text-sm text-muted" role="status">Verzoeken laden…</p> : <section className="space-y-4" aria-label={admin ? "Herbeoordelingsverzoeken" : "Mijn verzoeken"}>
        {!admin && <h2 className="pt-2 text-xl font-bold tracking-tight">Mijn verzoeken</h2>}
        {resource.data.appeals.length === 0 ? <Card className="p-5 text-sm text-muted">{admin ? "Er zijn geen herbeoordelingsverzoeken." : "Je hebt nog geen herbeoordeling aangevraagd."}</Card> : resource.data.appeals.map((a) => <Card key={a.id} className="space-y-4 p-5 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <Badge tone={a.status === "open" ? "warn" : a.status === "in_review" ? "petrol" : "neutral"}>{labels[a.status] ?? a.status}</Badge>
            <time dateTime={a.createdAt} className="text-xs text-muted">{formatDateTimeShort(a.createdAt)}</time>
          </div>
          {admin && <p className="text-sm font-bold">{a.displayName ?? "Account"}{a.restricted ? " · account beperkt" : ""}</p>}
          {admin && a.reportId && <Link href={`/beheer/meldingen/${a.reportId}`} className="inline-flex min-h-10 items-center text-sm font-bold text-petrol-700 hover:underline">Bekijk de oorspronkelijke melding</Link>}
          <p className="whitespace-pre-line break-words text-sm leading-relaxed">{a.reason}</p>
          {a.reviewNote && <div className="rounded-xl bg-petrol-50 p-4 text-sm"><h3 className="mb-1 font-bold">Reactie van Frendie</h3><p className="whitespace-pre-line break-words leading-relaxed">{a.reviewNote}</p></div>}
          {admin && <AppealReview appeal={a} onDone={resource.reload} />}
        </Card>)}
      </section>}
    </div>
  );
}

function AppealReview({ appeal, onDone }: { appeal: Appeal; onDone: () => void }) {
  const [noteDraft, setNote] = useState<string | null>(null);
  const note = noteDraft ?? appeal.reviewNote ?? "";
  const [statusDraft, setStatus] = useState<Exclude<AppealStatus, "open"> | null>(null);
  const status = statusDraft ?? (appeal.status === "open" ? "in_review" : appeal.status);
  const [lift, setLift] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ error: boolean; text: string } | null>(null);
  const changed = status !== appeal.status || note.trim() !== (appeal.reviewNote ?? "").trim() || lift;

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (busy || !changed) return;
    setBusy(true);
    setMessage(null);
    try {
      await api(`/api/admin/appeals/${appeal.id}`, { method: "POST", json: { status, note: note.trim(), liftRestriction: status === "changed" && lift } });
      setNote(null);
      setStatus(null);
      setLift(false);
      setMessage({ error: false, text: "Je reactie is vastgelegd. De verzoeker heeft een melding gekregen." });
      onDone();
    } catch (e) {
      setMessage({ error: true, text: (e as ApiError).message });
    } finally { setBusy(false); }
  }

  return (
    <details className="border-t border-line pt-4" open={appeal.status === "open" || appeal.status === "in_review"}>
      <summary className="w-fit cursor-pointer text-sm font-bold text-petrol-700">{appeal.reviewNote ? "Reactie of uitkomst aanpassen" : "Verzoek beoordelen"}</summary>
      <form onSubmit={save} className="mt-4">
        <fieldset disabled={busy} className="space-y-4">
          <Field id={`status-${appeal.id}`} label="Status of uitkomst">
            <select id={`status-${appeal.id}`} className={inputClass} value={status} onChange={(e) => { setStatus(e.target.value as typeof status); setLift(false); }}>
              <option value="in_review">In behandeling</option><option value="upheld">Beslissing blijft staan</option><option value="changed">Beslissing aangepast</option>
            </select>
          </Field>
          <Field id={`note-${appeal.id}`} label="Reactie voor de gebruiker" hint="Minimaal 10 tekens. Deze tekst is zichtbaar voor de verzoeker.">
            <textarea id={`note-${appeal.id}`} required minLength={10} maxLength={2000} rows={3} className={inputClass} value={note} onChange={(e) => setNote(e.target.value)} aria-describedby={`note-${appeal.id}-hint`} />
          </Field>
          {appeal.restricted && status === "changed" && <label className="flex cursor-pointer items-start gap-3 rounded-xl bg-petrol-50 p-4 text-sm"><input type="checkbox" checked={lift} onChange={(e) => setLift(e.target.checked)} className="mt-0.5 size-5 shrink-0" /><span>Accountbeperking opheffen zodra ik deze reactie opsla.</span></label>}
          <p className="text-xs leading-relaxed text-muted">Andere maatregelen pas je bij de oorspronkelijke melding aan. Opslaan vervangt de huidige reactie en stuurt een melding naar de verzoeker.</p>
          {message && <Alert tone={message.error ? "error" : "success"}>{message.text}</Alert>}
          <Button type="submit" busy={busy} disabled={!changed || note.trim().length < 10}>Reactie vastleggen</Button>
        </fieldset>
      </form>
    </details>
  );
}
