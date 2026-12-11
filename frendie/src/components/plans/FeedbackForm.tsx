"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { api, ApiError } from "@/lib/client";
import { Alert, Button, Card } from "@/components/ui";
import { RadioCards } from "@/components/profile/Chips";
import { ReportButton } from "@/components/SafetyActions";

/** Optionele, privé terugblik. Alleen voor jezelf en het Frendie-team (geaggregeerd); nooit openbaar. */
export function FeedbackForm({ planId }: { planId: string }) {
  const router = useRouter();
  const [v, setV] = useState({ attended: "", pleasant: "", wouldJoinAgain: "" });
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  async function submit() {
    setBusy(true);
    setErr(null);
    try {
      await api(`/api/plans/${planId}/feedback`, { method: "POST", json: {
        attended: v.attended || null, pleasant: v.pleasant || null, wouldJoinAgain: v.wouldJoinAgain || null,
      } });
      setDone(true);
      router.refresh();
    } catch (e) {
      setErr((e as ApiError).message);
    } finally {
      setBusy(false);
    }
  }
  if (done) return <Alert tone="success">Bedankt! Je antwoorden zijn privé en helpen ons Frendie beter te maken.</Alert>;
  return (
    <Card className="space-y-5 p-5">
      <div>
        <h2 className="text-lg font-bold">Hoe was het?</h2>
        <p className="text-sm text-muted">Optioneel en privé. Niemand anders ziet je antwoorden.</p>
      </div>
      <RadioCards legend="Ben je geweest?" name="attended" value={v.attended} onChange={(x) => setV({ ...v, attended: x })}
        options={[{ id: "yes", label: "Ja" }, { id: "no", label: "Nee" }]} />
      {v.attended !== "no" && (
        <RadioCards legend="Was het contact prettig?" name="pleasant" value={v.pleasant} onChange={(x) => setV({ ...v, pleasant: x })}
          options={[{ id: "yes", label: "Ja" }, { id: "neutral", label: "Gaat wel" }, { id: "no", label: "Nee" }]} />
      )}
      <RadioCards legend="Zou je opnieuw aan een activiteit deelnemen?" name="again" value={v.wouldJoinAgain} onChange={(x) => setV({ ...v, wouldJoinAgain: x })}
        options={[{ id: "yes", label: "Ja" }, { id: "maybe", label: "Misschien" }, { id: "no", label: "Nee" }]} />
      <div className="text-sm">Wil je iets melden? <ReportButton targetType="plan" targetId={planId} label="Meld het hier" className="font-semibold text-petrol-700 underline" /></div>
      {err && <Alert tone="error">{err}</Alert>}
      <Button busy={busy} onClick={submit}>Versturen</Button>
    </Card>
  );
}
