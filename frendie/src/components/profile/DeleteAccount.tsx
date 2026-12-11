"use client";

import { useState } from "react";
import { api, ApiError, clearClientData } from "@/lib/client";
import { Alert, Button, Field, inputClass } from "@/components/ui";
import { Dialog } from "@/components/Dialog";

export function DeleteAccount() {
  const [open, setOpen] = useState(false);
  const [pw, setPw] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  async function del() {
    setBusy(true);
    setErr(null);
    try {
      await api("/api/me", { method: "DELETE", json: { password: pw } });
      await clearClientData();
      // Bewust een volledige herlaadbeurt: wist alle client-state na uitloggen/sessieverlies.
      // eslint-disable-next-line @next/next/no-location-assign-relative-destination
      location.assign("/?verwijderd=1");
    } catch (e) {
      setErr((e as ApiError).message);
      setBusy(false);
    }
  }
  return (
    <>
      <Button variant="danger" onClick={() => setOpen(true)}>Account verwijderen</Button>
      <Dialog open={open} onClose={() => setOpen(false)} title="Account definitief verwijderen?">
        <ul className="list-disc space-y-1 pl-5 text-sm">
          <li>Je toekomstige eigen plannen worden geannuleerd; deelnemers krijgen een melding.</li>
          <li>Je deelnames, berichten, profiel, foto, voorkeuren en feedback worden verwijderd.</li>
          <li>Meldingen die je hebt gedaan blijven bestaan voor het moderatieteam, maar niet meer gekoppeld aan jou.</li>
          <li>Dit kan niet ongedaan worden gemaakt. Download eventueel eerst je gegevens.</li>
        </ul>
        <div className="mt-4">
          <Field id="delete-pw" label="Bevestig met je wachtwoord" error={err ?? undefined}>
            <input id="delete-pw" type="password" autoComplete="current-password" value={pw} onChange={(e) => setPw(e.target.value)} className={inputClass} />
          </Field>
        </div>
        <div className="mt-5 flex justify-end gap-3">
          <Button variant="quiet" onClick={() => setOpen(false)}>Annuleren</Button>
          <Button variant="danger" busy={busy} disabled={!pw} onClick={del}>Definitief verwijderen</Button>
        </div>
      </Dialog>
    </>
  );
}

export function UnblockButton({ userId }: { userId: string }) {
  const [state, setState] = useState<"idle" | "busy" | "done" | "error">("idle");
  return state === "done" ? <span className="text-sm text-muted">Opgeheven</span> : (
    <Button variant="quiet" busy={state === "busy"} className="min-h-10" onClick={async () => {
      setState("busy");
      try { await api(`/api/blocks/${userId}`, { method: "DELETE" }); setState("done"); } catch { setState("error"); }
    }}>{state === "error" ? "Mislukt, opnieuw" : "Opheffen"}</Button>
  );
}

export { Alert };
