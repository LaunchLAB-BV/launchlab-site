"use client";

import { useEffect } from "react";

/** Markeert meldingen als gelezen zodra de lijst bekeken is. */
export function MarkAllRead({ hasUnread }: { hasUnread: boolean }) {
  useEffect(() => {
    if (!hasUnread) return;
    const t = setTimeout(() => {
      fetch("/api/notifications", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ all: true }) }).catch(() => {});
    }, 1500);
    return () => clearTimeout(t);
  }, [hasUnread]);
  return null;
}
