"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { api, ApiError } from "@/lib/client";
import { formatTime, dayKey } from "@/lib/format";
import { Alert, Button, cx } from "@/components/ui";
import { ReportButton } from "@/components/SafetyActions";
import { useApiResource } from "@/components/nextlevel/useApiResource";

type Msg = { id: number; clientId: string; senderId: string; senderName: string; body: string; createdAt: string };
type Local = Msg & { state: "sent" | "pending" | "failed"; error?: string };
type MessagesResponse = { messages: Msg[]; access?: { write: boolean; reason: string | null }; hasMore?: boolean; hasMoreOlder?: boolean };

function uuid() {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) return crypto.randomUUID();
  return "10000000-1000-4000-8000-100000000000".replace(/[018]/g, (c) =>
    (+c ^ (crypto.getRandomValues(new Uint8Array(1))[0] & (15 >> (+c / 4)))).toString(16));
}

function ChatNotifications({ planId }: { planId: string }) {
  const resource = useApiResource<{ muted: boolean }>(`/api/plans/${planId}/notification-preferences`);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function update(muted: boolean) {
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      resource.setData(await api<{ muted: boolean }>(`/api/plans/${planId}/notification-preferences`, { method: "PATCH", json: { muted } }));
    } catch (e) {
      setError((e as ApiError).message);
    } finally { setBusy(false); }
  }

  return (
    <details className="border-b border-line px-5 py-3 text-sm">
      <summary className="w-fit cursor-pointer font-semibold text-petrol-700">Chatmeldingen {resource.data?.muted ? "· gedempt" : "instellen"}</summary>
      <div className="mt-3 space-y-3 pb-1">
        {resource.error ? <Alert tone="error">{resource.error} <button type="button" className="font-semibold underline" onClick={resource.reload}>Opnieuw laden</button></Alert>
          : !resource.data ? <p className="text-muted" role="status">Voorkeur ophalen…</p>
          : <label className="flex w-fit cursor-pointer items-center gap-3">
            <input type="checkbox" checked={resource.data.muted} disabled={busy} onChange={(e) => void update(e.target.checked)} aria-describedby={`chat-mute-help-${planId}`} className="size-5 shrink-0" />
            <span className="font-semibold">Chatupdates dempen{busy && <span className="ml-2 font-normal text-muted" role="status">Opslaan…</span>}</span>
          </label>}
        <p id={`chat-mute-help-${planId}`} className="max-w-xl text-xs leading-relaxed text-muted">Je ontvangt dan geen e-mail of push over nieuwe chatberichten. Meldingen over je plan en veiligheid blijven beschikbaar.</p>
        {error && <Alert tone="error">{error}</Alert>}
      </div>
    </details>
  );
}

export function ChatRoom({ planId, meId, meName, initial, initialAccess, timezone, initialHasMoreOlder = false }: {
  planId: string; meId: string; meName: string; initial: Msg[]; initialAccess: { write: boolean; reason: string | null }; timezone: string; initialHasMoreOlder?: boolean;
}) {
  const router = useRouter();
  const [msgs, setMsgs] = useState<Local[]>(initial.map((m) => ({ ...m, state: "sent" })));
  const [access, setAccess] = useState(initialAccess);
  const [revoked, setRevoked] = useState<string | null>(null);
  const [conn, setConn] = useState<"connecting" | "live" | "reconnecting">("connecting");
  const [text, setText] = useState("");
  const [syncError, setSyncError] = useState<string | null>(null);
  const [retry, setRetry] = useState(0);
  const [hasMoreOlder, setHasMoreOlder] = useState(initialHasMoreOlder);
  const [loadingOlder, setLoadingOlder] = useState(false);
  const [showJump, setShowJump] = useState(false);
  const listRef = useRef<HTMLOListElement>(null);
  // Only fully fetched pages advance this cursor: an SSE event cannot skip a gap in history.
  const syncCursor = useRef(initial.at(-1)?.id ?? 0);
  const nearBottom = useRef(true);
  const olderScroll = useRef<{ height: number; top: number } | null>(null);
  const isRevoked = useRef(false);

  const merge = useCallback((incoming: Msg[]) => {
    if (isRevoked.current) return;
    setMsgs((cur) => {
      if (incoming.length === 0) return cur;
      const next = [...cur];
      let changed = false;
      for (const m of incoming) {
        const i = next.findIndex((x) => (x.state === "sent" && x.id === m.id) || (x.senderId === m.senderId && x.clientId === m.clientId));
        if (i >= 0) {
          const previous = next[i];
          if (previous.state === "sent" && previous.id === m.id && previous.body === m.body && previous.senderName === m.senderName && previous.createdAt === m.createdAt) continue;
          next[i] = { ...m, state: "sent" };
        } else next.push({ ...m, state: "sent" });
        changed = true;
      }
      if (!changed) return cur;
      return next.sort((a, b) => {
        if (a.state === "sent" && b.state === "sent") return a.id - b.id;
        if (a.state === "sent") return -1;
        if (b.state === "sent") return 1;
        return Date.parse(a.createdAt) - Date.parse(b.createdAt);
      });
    });
  }, []);

  useEffect(() => {
    const es = new EventSource(`/api/plans/${planId}/stream`);
    const controller = new AbortController();
    let stopped = false;
    let syncing = false;
    let runAgain = false;
    function revoke(reason: string) {
      isRevoked.current = true;
      stopped = true;
      controller.abort();
      es.close();
      setRevoked(reason === "session" ? "Je sessie is verlopen. Log opnieuw in." : "Je hebt geen toegang meer tot deze chat.");
      setAccess({ write: false, reason: null });
      setMsgs([]);
    }
    async function catchUp() {
      if (stopped) return;
      if (syncing) { runAgain = true; return; }
      syncing = true;
      try {
        do {
          runAgain = false;
          let more = true;
          while (!stopped && more) {
            const r = await api<MessagesResponse>(`/api/plans/${planId}/messages?after=${syncCursor.current}&limit=100`, { signal: controller.signal });
            if (stopped) return;
            merge(r.messages);
            if (r.access) setAccess({ write: r.access.write, reason: r.access.reason });
            const last = r.messages.at(-1)?.id;
            if (last !== undefined && last > syncCursor.current) syncCursor.current = last;
            else break;
            more = r.hasMore === true;
          }
        } while (runAgain && !stopped);
        if (!stopped) setSyncError(null);
      } catch (e) {
        if (!stopped) {
          if (e instanceof ApiError && [401, 403, 404].includes(e.status)) revoke(e.status === 401 ? "session" : "access");
          else setSyncError((e as ApiError).message || "Niet alle berichten konden worden opgehaald.");
        }
      } finally { syncing = false; }
    }
    es.addEventListener("ready", (e) => {
      setConn("live");
      const d = JSON.parse((e as MessageEvent).data);
      setAccess({ write: d.write, reason: d.reason });
      // Also fetch on the first connection: messages can arrive between rendering and subscribing.
      void catchUp();
    });
    es.addEventListener("message", (e) => merge([JSON.parse((e as MessageEvent).data)]));
    es.addEventListener("state", (e) => {
      const d = JSON.parse((e as MessageEvent).data);
      setAccess({ write: d.write, reason: d.reason });
    });
    es.addEventListener("revoked", (e) => {
      const d = JSON.parse((e as MessageEvent).data);
      revoke(d.reason);
    });
    es.onerror = () => { if (!stopped) setConn("reconnecting"); };
    // Mobiele browsers kunnen een tab/SSE-verbinding pauzeren zonder een reconnect-event.
    // De database blijft leidend: haal ontbrekende pagina's op na terugkeer en tijdens stilte.
    const resume = () => { if (document.visibilityState === "visible" && navigator.onLine) void catchUp(); };
    window.addEventListener("online", resume);
    window.addEventListener("focus", resume);
    document.addEventListener("visibilitychange", resume);
    const poll = setInterval(resume, 30_000);
    return () => {
      stopped = true;
      controller.abort();
      es.close();
      clearInterval(poll);
      window.removeEventListener("online", resume);
      window.removeEventListener("focus", resume);
      document.removeEventListener("visibilitychange", resume);
    };
  }, [planId, merge, retry]);

  useEffect(() => {
    const el = listRef.current;
    if (!el) return;
    if (olderScroll.current) {
      el.scrollTop = olderScroll.current.top + el.scrollHeight - olderScroll.current.height;
      olderScroll.current = null;
    } else if (nearBottom.current) el.scrollTop = el.scrollHeight;
    else setShowJump(true);
  }, [msgs]);

  async function loadOlder() {
    const first = msgs.find((m) => m.state === "sent");
    if (!first || loadingOlder) return;
    setLoadingOlder(true);
    try {
      const r = await api<MessagesResponse>(`/api/plans/${planId}/messages?before=${first.id}&limit=100`);
      const el = listRef.current;
      if (el) olderScroll.current = { height: el.scrollHeight, top: el.scrollTop };
      merge(r.messages);
      setHasMoreOlder(r.hasMoreOlder === true);
      setSyncError(null);
    } catch (e) { setSyncError((e as ApiError).message); }
    finally { setLoadingOlder(false); }
  }

  async function send(clientId: string, body: string) {
    setMsgs((cur) => cur.map((m) => (m.clientId === clientId && m.senderId === meId ? { ...m, state: "pending", error: undefined } : m)));
    try {
      const r = await api<{ message: Msg }>(`/api/plans/${planId}/messages`, { method: "POST", json: { clientId, body } });
      merge([r.message]);
    } catch (e) {
      const err = e as ApiError;
      setMsgs((cur) => cur.map((m) => (m.clientId === clientId && m.senderId === meId ? { ...m, state: "failed", error: err.message } : m)));
      if (err.code === "chat_read_only" || err.status === 403) router.refresh();
    }
  }

  function submit(e: React.FormEvent) {
    e.preventDefault();
    const body = text.trim();
    if (!body || !access.write || revoked) return;
    const clientId = uuid();
    nearBottom.current = true;
    setMsgs((cur) => [...cur, { id: Number.MAX_SAFE_INTEGER, clientId, senderId: meId, senderName: meName, body, createdAt: new Date().toISOString(), state: "pending" }]);
    setText("");
    void send(clientId, body);
  }

  return (
    <div className="relative flex h-[calc(100dvh-16rem)] min-h-[25rem] flex-col overflow-hidden rounded-[1.75rem] border border-line bg-white shadow-[var(--shadow-card)] md:h-[calc(100dvh-14rem)]">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-5 py-3.5">
        <p className="text-sm font-bold text-ink">Jullie groepschat</p>
        <span className="flex items-center gap-2 text-xs text-muted" aria-live="polite">
          <span className={cx("size-1.5 rounded-full", conn === "live" && !revoked ? "bg-ok-700" : "bg-warn-800")} aria-hidden />
          {revoked ? "Niet verbonden" : conn === "live" ? "Live verbonden" : conn === "connecting" ? "Verbinden…" : "Opnieuw verbinden…"}
        </span>
      </div>
      {!revoked && <ChatNotifications planId={planId} />}
      {syncError && !revoked && <div className="px-4 pt-3"><Alert tone="warning"><span>{syncError}</span> <button type="button" className="font-semibold underline" onClick={() => setRetry((v) => v + 1)}>Opnieuw synchroniseren</button></Alert></div>}
      <ol ref={listRef} onScroll={() => { const el = listRef.current; if (el) { nearBottom.current = el.scrollHeight - el.scrollTop - el.clientHeight < 96; if (nearBottom.current) setShowJump(false); } }}
        className="flex-1 space-y-3 overflow-y-auto bg-paper/60 px-4 py-5 sm:px-6" aria-label="Berichten" aria-live="polite" aria-relevant="additions">
        {hasMoreOlder && !revoked && <li className="mb-5 text-center"><Button type="button" variant="quiet" className="min-h-10 text-sm" busy={loadingOlder} onClick={loadOlder}>Eerdere berichten</Button></li>}
        {msgs.length === 0 && !revoked && <li className="mx-auto max-w-xs py-12 text-center"><span className="mx-auto mb-4 flex size-14 items-center justify-center rounded-2xl bg-petrol-100 text-petrol-700" aria-hidden><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" className="size-7"><path d="M20 11.5a8 8 0 0 1-8 8H5l-3 2v-10a9 9 0 0 1 18 0Z" /><path d="M7 10h10M7 14h6" /></svg></span><p className="font-bold">Een hallo is een mooi begin.</p><p className="mt-2 text-sm leading-relaxed text-muted">Stem jullie plan af of vertel alvast iets over jezelf. Waar herkennen jullie elkaar aan?</p></li>}
        {msgs.map((m, i) => {
          const mine = m.senderId === meId;
          const day = dayKey(new Date(m.createdAt), timezone);
          const showDay = i === 0 || day !== dayKey(new Date(msgs[i - 1].createdAt), timezone);
          return (
            <li key={`${m.senderId}-${m.clientId}`}>
              {showDay && <p className="my-5 text-center text-xs font-semibold text-muted"><span className="rounded-full border border-line bg-white px-3 py-1.5">{new Intl.DateTimeFormat("nl-NL", { timeZone: timezone, weekday: "long", day: "numeric", month: "long" }).format(new Date(m.createdAt))}</span></p>}
              <div className={cx("flex items-end gap-2.5", mine ? "justify-end" : "justify-start")}>
                {!mine && <span className="mb-1 flex size-8 shrink-0 items-center justify-center rounded-full bg-petrol-100 text-sm font-bold text-petrol-800" aria-hidden>{m.senderName.slice(0, 1).toUpperCase()}</span>}
                <div className={cx("max-w-[85%] rounded-2xl px-4 py-3 sm:max-w-[75%]", mine ? "rounded-br-md bg-petrol-700 text-white" : "rounded-bl-md border border-line bg-white text-ink", m.state === "failed" && "ring-2 ring-err-700")}>
                  {!mine && <p className="mb-1 text-sm font-bold text-petrol-700">{m.senderName}</p>}
                  <p className="whitespace-pre-wrap break-words leading-relaxed">{m.body}</p>
                  <p className={cx("mt-1 text-right text-xs", mine ? "text-white/80" : "text-muted")}>
                    {m.state === "pending" ? "Versturen…" : m.state === "failed" ? "Niet verzonden" : formatTime(m.createdAt, timezone)}
                    {mine && m.state === "sent" && <span className="ml-1.5" aria-label="verzonden">✓</span>}
                  </p>
                </div>
              </div>
              {m.state === "failed" && <div className="mt-2 flex items-center justify-end gap-2 text-sm text-err-700"><span>{m.error}</span><button type="button" className="shrink-0 font-semibold underline" onClick={() => send(m.clientId, m.body)}>Opnieuw proberen</button></div>}
              {!mine && m.state === "sent" && <div className="mt-1 pl-11"><ReportButton targetType="message" targetId={m.id} label="Melden" className="rounded px-1 py-1 text-xs font-semibold text-muted hover:text-err-700" /></div>}
            </li>
          );
        })}
      </ol>
      {showJump && !revoked && <div className="absolute inset-x-0 bottom-24 flex justify-center"><button type="button" className="rounded-full border border-line bg-white px-4 py-2 text-sm font-semibold text-petrol-700 shadow-lg" onClick={() => { if (listRef.current) listRef.current.scrollTop = listRef.current.scrollHeight; nearBottom.current = true; setShowJump(false); }}>Nieuwste berichten</button></div>}
      {revoked ? <div className="border-t border-line p-4"><Alert tone="warning">{revoked} <Link href="/berichten" className="font-semibold underline">Naar berichten</Link></Alert></div>
        : access.write ? <form method="post" onSubmit={submit} className="flex items-end gap-2 border-t border-line bg-white p-3 sm:gap-3 sm:p-4">
          <label htmlFor="chat-input" className="sr-only">Bericht</label>
          <textarea id="chat-input" rows={1} value={text} maxLength={2000} onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); submit(e); } }}
            placeholder="Schrijf iets leuks…" className="max-h-32 min-h-12 min-w-0 flex-1 resize-none rounded-2xl border border-line bg-paper px-4 py-3 text-base placeholder:text-muted" />
          <Button type="submit" disabled={!text.trim()} className="shrink-0 px-4">Stuur</Button>
        </form> : <div className="border-t border-line p-4"><Alert tone="info">{access.reason ?? "Deze chat is alleen-lezen."}</Alert></div>}
    </div>
  );
}
