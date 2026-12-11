"use client";

import { useState } from "react";
import { api, ApiError } from "@/lib/client";
import { Alert, Button } from "@/components/ui";

export function ResendVerification() {
  const [state, setState] = useState<"idle" | "busy" | "sent" | "error">("idle");
  const [msg, setMsg] = useState("");
  async function resend() {
    setState("busy");
    try {
      const r = await api<{ alreadyVerified: boolean }>("/api/auth/resend", { method: "POST", json: {} });
      setMsg(r.alreadyVerified ? "Je e-mailadres is al bevestigd." : "We hebben een nieuwe bevestigingslink gestuurd. Kijk ook in je spammap.");
      setState("sent");
    } catch (e) {
      setMsg((e as ApiError).message);
      setState("error");
    }
  }
  return (
    <div className="space-y-2">
      <Button variant="ghost" busy={state === "busy"} onClick={resend} className="min-h-11">Stuur bevestigingsmail opnieuw</Button>
      {state === "sent" && <Alert tone="success">{msg}</Alert>}
      {state === "error" && <Alert tone="error">{msg}</Alert>}
    </div>
  );
}
