"use client";

import { useRouter } from "next/navigation";
import { useEffect, useId, useRef, useState } from "react";
import { api, ApiError } from "@/lib/client";
import { Alert, Button } from "@/components/ui";

/** A deferred photo belongs to the onboarding form, never to a browser-global variable. */
export function AvatarUpload({ hasAvatar, deferred = false, pendingFile = null, onPendingFileChange }: {
  hasAvatar: boolean; deferred?: boolean; pendingFile?: File | null; onPendingFileChange?: (file: File | null) => void;
}) {
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const inputId = useId();
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ tone: "success" | "error"; text: string } | null>(null);
  const [uploadedFile, setUploadedFile] = useState<File | null>(null);
  const [removed, setRemoved] = useState(false);
  const preview = useRef<HTMLImageElement>(null);
  const selectedFile = deferred ? pendingFile : uploadedFile;

  useEffect(() => {
    const element = preview.current;
    if (!element || !selectedFile) return;
    const url = URL.createObjectURL(selectedFile);
    element.src = url;
    return () => { element.removeAttribute("src"); URL.revokeObjectURL(url); };
  }, [selectedFile]);

  async function upload(file: File) {
    if (busy) return;
    if (!file.size || file.size > 1024 * 1024) return setMsg({ tone: "error", text: "Kies een foto van maximaal 1 MB." });
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) return setMsg({ tone: "error", text: "Kies een JPG-, PNG- of WebP-foto." });
    if (deferred) {
      onPendingFileChange?.(file);
      return setMsg({ tone: "success", text: "Foto gekozen. We slaan hem op zodra je je profiel afrondt." });
    }
    setBusy(true);
    setMsg(null);
    const fd = new FormData();
    fd.append("photo", file);
    try {
      await api("/api/me/avatar", { method: "POST", body: fd });
      setUploadedFile(file);
      setRemoved(false);
      setMsg({ tone: "success", text: "Je profielfoto is opgeslagen." });
      router.refresh();
    } catch (e) {
      setMsg({ tone: "error", text: (e as ApiError).message });
    } finally { setBusy(false); }
  }

  async function remove() {
    if (busy) return;
    if (deferred) { onPendingFileChange?.(null); setMsg(null); return; }
    setBusy(true);
    setMsg(null);
    try {
      await api("/api/me/avatar", { method: "DELETE" });
      setUploadedFile(null);
      setRemoved(true);
      setMsg({ tone: "success", text: "Je profielfoto is verwijderd." });
      router.refresh();
    } catch (e) {
      setMsg({ tone: "error", text: (e as ApiError).message });
    } finally { setBusy(false); }
  }

  const hasPhoto = Boolean(selectedFile) || (hasAvatar && !removed && !deferred);
  return (
    <div className="space-y-3 rounded-2xl border border-line bg-paper p-4 sm:p-5">
      <p className="text-sm font-bold">Een gezicht bij je naam <span className="font-normal text-muted">(optioneel)</span></p>
      <div className="flex flex-wrap items-center gap-4">
        <div className="flex size-20 shrink-0 items-center justify-center overflow-hidden rounded-full bg-petrol-100 text-petrol-700">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img ref={preview} hidden={!selectedFile} alt="Voorbeeld van je profielfoto" className="size-full object-cover" />
          {!selectedFile && <svg className="size-8" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden><circle cx="12" cy="8" r="3.5" /><path d="M5 21v-2a7 7 0 0 1 14 0v2" /></svg>}
        </div>
        <div className="flex flex-wrap gap-2">
          <input ref={input} type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" id={inputId} aria-label="Profielfoto kiezen" disabled={busy}
            onChange={(e) => { const file = e.target.files?.[0]; e.target.value = ""; if (file) void upload(file); }} />
          <Button type="button" variant="ghost" busy={busy} onClick={() => input.current?.click()} className="min-h-11">
            {hasPhoto ? "Andere foto kiezen" : "Foto kiezen"}
          </Button>
          {hasPhoto && <Button type="button" variant="quiet" onClick={remove} disabled={busy} className="min-h-11">Verwijderen</Button>}
        </div>
      </div>
      <p className="text-sm text-muted">JPG, PNG of WebP, maximaal 1 MB. Je foto is zichtbaar voor ingelogde leden.</p>
      {msg && <Alert tone={msg.tone}>{msg.text}</Alert>}
    </div>
  );
}
