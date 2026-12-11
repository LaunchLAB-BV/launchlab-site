"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { REPORT_REASONS } from "@/config/catalog";
import { api, ApiError } from "@/lib/client";
import { Alert, Button } from "./ui";
import { ConfirmDialog, Dialog } from "./Dialog";

/** Melden van een gebruiker, plan of bericht. De gemelde persoon ziet nooit wie meldde. */
export function ReportButton({ targetType, targetId, label = "Melden", className }: {
  targetType: "user" | "plan" | "message"; targetId: string | number; label?: string; className?: string;
}) {
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [details, setDetails] = useState("");
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  async function submit() {
    if (!reason) return setErr("Kies een reden.");
    setBusy(true);
    setErr(null);
    try {
      await api("/api/reports", { method: "POST", json: { targetType, targetId, reason, details } });
      setDone(true);
    } catch (e) {
      setErr((e as ApiError).message);
    } finally {
      setBusy(false);
    }
  }
  const what = targetType === "user" ? "deze persoon" : targetType === "plan" ? "dit plan" : "dit bericht";
  return (
    <>
      <button type="button" onClick={() => { setOpen(true); setDone(false); }} className={className ?? "text-sm font-semibold text-muted underline-offset-4 hover:text-err-700 hover:underline"}>
        {label}
      </button>
      <Dialog open={open} onClose={() => setOpen(false)} title={done ? "Bedankt voor je melding" : `Meld ${what}`}>
        {done ? (
          <>
            <p>We hebben je melding ontvangen en het Frendie-team bekijkt hem. De status zie je onder Instellingen → Mijn meldingen. De andere persoon ziet niet dat jij dit hebt gemeld.</p>
            <p className="mt-2">Voel je je onveilig? Je kunt iemand ook blokkeren. Bij direct gevaar: bel 112.</p>
            <div className="mt-5 flex justify-end"><Button onClick={() => setOpen(false)}>Sluiten</Button></div>
          </>
        ) : (
          <>
            <fieldset>
              <legend className="text-sm font-semibold">Wat is er aan de hand?</legend>
              <div className="mt-2 space-y-2">
                {REPORT_REASONS.map((r) => (
                  <label key={r.id} className="flex min-h-11 items-center gap-3 rounded-xl border border-line px-3">
                    <input type="radio" name="reason" value={r.id} checked={reason === r.id} onChange={() => setReason(r.id)} className="size-4 accent-[#0f4c4f]" />
                    <span className="text-sm">{r.label}</span>
                  </label>
                ))}
              </div>
            </fieldset>
            <label htmlFor="report-details" className="mt-4 block text-sm font-semibold">Toelichting (optioneel)</label>
            <textarea id="report-details" value={details} onChange={(e) => setDetails(e.target.value)} maxLength={1000} rows={3} className="mt-1 w-full rounded-xl border border-line p-3" />
            {targetType === "message" && <p className="mt-2 text-sm text-muted">We bewaren een kopie van dit bericht bij je melding, zodat het team het kan beoordelen.</p>}
            {err && <Alert tone="error" className="mt-3">{err}</Alert>}
            <div className="mt-5 flex justify-end gap-3">
              <Button variant="quiet" onClick={() => setOpen(false)}>Annuleren</Button>
              <Button busy={busy} onClick={submit}>Melding versturen</Button>
            </div>
          </>
        )}
      </Dialog>
    </>
  );
}

export function BlockButton({ userId, name, blocked }: { userId: string; name: string; blocked: boolean }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  async function toggle() {
    setBusy(true);
    setErr(null);
    try {
      if (blocked) await api(`/api/blocks/${userId}`, { method: "DELETE" });
      else await api("/api/blocks", { method: "POST", json: { userId } });
      setOpen(false);
    } catch (e) {
      setErr((e as ApiError).message);
    } finally {
      setBusy(false);
      router.refresh();
    }
  }
  if (blocked) return <Button variant="ghost" busy={busy} onClick={toggle}>Blokkade opheffen</Button>;
  return (
    <>
      <Button variant="danger" onClick={() => setOpen(true)}>Blokkeren</Button>
      <ConfirmDialog open={open} title={`${name} blokkeren?`} confirmLabel="Blokkeren" danger busy={busy} onCancel={() => setOpen(false)} onConfirm={toggle}>
        <ul className="list-disc space-y-1 pl-5">
          <li>Je ziet geen nieuwe berichten meer van {name}.</li>
          <li>Jullie kunnen niet meer samen aan nieuwe plannen deelnemen, en jullie zien elkaars nieuwe plannen niet.</li>
          <li>Zitten jullie al samen in een plan? Dan blijft {name} daarin; je kunt zelf het plan verlaten of een melding maken.</li>
          <li>Wat {name} al heeft gezien, zoals een ontmoetingsplek, kan niet worden teruggenomen.</li>
        </ul>
        <p className="mt-2 text-sm text-muted">{name} krijgt hier geen melding van.</p>
        {err && <Alert tone="error" className="mt-3">{err}</Alert>}
      </ConfirmDialog>
    </>
  );
}
