"use client";

import { useEffect, useId, useRef, type ReactNode } from "react";
import { Button } from "./ui";

/** Toegankelijke dialoog op basis van het native <dialog>-element (focus-trap, Escape). */
export function Dialog({ open, onClose, title, children }: { open: boolean; onClose: () => void; title: string; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);
  return (
    <dialog ref={ref} onClose={onClose} aria-labelledby={titleId}
      className="m-auto max-h-[85dvh] w-[min(32rem,calc(100vw-2rem))] overflow-y-auto rounded-[1.75rem] border border-line bg-white p-0 text-ink shadow-2xl backdrop:bg-ink/45 backdrop:backdrop-blur-sm">
      <div className="p-6 sm:p-8">
        <div className="flex items-start justify-between gap-4">
          <h2 id={titleId} className="pt-1 text-xl font-bold tracking-tight">{title}</h2>
          <button type="button" onClick={onClose} aria-label="Dialoog sluiten" className="-mr-2 -mt-2 flex size-11 shrink-0 items-center justify-center rounded-full text-muted transition hover:bg-sand hover:text-ink">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className="size-5" aria-hidden><path d="m6 6 12 12M18 6 6 18" /></svg>
          </button>
        </div>
        <div className="mt-3 text-base leading-relaxed text-ink/90">{children}</div>
      </div>
    </dialog>
  );
}

export function ConfirmDialog({ open, title, children, confirmLabel, onConfirm, onCancel, danger, busy }: {
  open: boolean; title: string; children: ReactNode; confirmLabel: string; onConfirm: () => void; onCancel: () => void; danger?: boolean; busy?: boolean;
}) {
  return (
    <Dialog open={open} onClose={onCancel} title={title}>
      {children}
      <div className="mt-6 flex flex-wrap justify-end gap-3">
        <Button type="button" variant="quiet" onClick={onCancel} disabled={busy}>Annuleren</Button>
        <Button type="button" variant={danger ? "danger" : "primary"} busy={busy} onClick={onConfirm}>{confirmLabel}</Button>
      </div>
    </Dialog>
  );
}
