"use client";

import { useEffect, useRef, useState } from "react";
import { Alert, Button } from "@/components/ui";

type SpeechResult = { resultIndex: number; results: ArrayLike<{ isFinal: boolean; 0: { transcript: string } }> };
type Recognition = {
  lang: string; continuous: boolean; interimResults: boolean;
  onresult: ((event: SpeechResult) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void; stop: () => void; abort: () => void;
};
type RecognitionConstructor = new () => Recognition;
type SpeechWindow = Window & { SpeechRecognition?: RecognitionConstructor; webkitSpeechRecognition?: RecognitionConstructor };

export function SpeechInput({ disabled, onTranscript, onActiveChange }: { disabled?: boolean; onTranscript: (text: string) => void; onActiveChange: (active: boolean) => void }) {
  const constructor = useRef<RecognitionConstructor | null>(null);
  const active = useRef<Recognition | null>(null);
  const [supported, setSupported] = useState(false);
  const [listening, setListening] = useState(false);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    const browser = window as SpeechWindow;
    constructor.current = browser.SpeechRecognition ?? browser.webkitSpeechRecognition ?? null;
    setSupported(Boolean(constructor.current));
    return () => {
      const recognition = active.current;
      if (recognition) { recognition.onresult = null; recognition.onerror = null; recognition.onend = null; recognition.abort(); }
      active.current = null;
    };
  }, []);

  function start() {
    if (active.current) { active.current.stop(); return; }
    if (!constructor.current || disabled) return;
    setError(null);
    const recognition = new constructor.current();
    active.current = recognition;
    recognition.lang = "nl-NL";
    recognition.continuous = false;
    recognition.interimResults = false;
    recognition.onresult = (event) => {
      if (active.current !== recognition) return;
      const parts: string[] = [];
      for (let i = event.resultIndex; i < event.results.length; i++) {
        if (event.results[i].isFinal) parts.push(event.results[i][0].transcript);
      }
      const text = parts.join(" ").trim();
      if (text) onTranscript(text);
    };
    recognition.onerror = (event) => {
      if (active.current !== recognition) return;
      if (event.error !== "aborted") setError(event.error === "not-allowed" || event.error === "service-not-allowed"
        ? "Je browser heeft geen toestemming om spraak te gebruiken. Je kunt je wens ook gewoon typen."
        : event.error === "no-speech" ? "Ik heb geen spraak kunnen herkennen. Probeer het nog eens of typ je wens."
          : "Inspreken is niet gelukt. Controleer je microfoon en verbinding, of typ je wens.");
    };
    recognition.onend = () => {
      if (active.current !== recognition) return;
      active.current = null;
      setListening(false);
      onActiveChange(false);
    };
    try {
      setListening(true);
      onActiveChange(true);
      recognition.start();
    } catch {
      active.current = null;
      setListening(false);
      onActiveChange(false);
      setError("Inspreken kon niet starten. Je kunt je wens in het tekstveld typen.");
    }
  }

  if (!supported) return null;
  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center gap-3">
        <Button type="button" variant="quiet" className="min-h-10 px-3 text-sm" disabled={disabled && !listening} onClick={start} aria-pressed={listening} aria-controls="plan-idea" aria-describedby="speech-disclosure">
          <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden><rect x="9" y="2" width="6" height="13" rx="3"/><path d="M5 10v2a7 7 0 0 0 14 0v-2M12 19v3M8 22h8"/></svg>
          {listening ? "Stop inspreken" : "Liever inspreken"}
        </Button>
        {listening && <span className="flex items-center gap-2 text-sm font-semibold text-petrol-700" role="status"><span className="size-2 rounded-full bg-ember-600" aria-hidden />Luisteren… spreek je wens in.</span>}
      </div>
      <p id="speech-disclosure" className="text-xs leading-relaxed text-muted">Je browser verwerkt de spraak en kan daarvoor een eigen spraakdienst gebruiken. De herkende tekst komt in het bewerkbare tekstveld; er wordt nog niets verzonden naar de planhulp.</p>
      {error && <Alert tone="warning">{error}</Alert>}
    </div>
  );
}
