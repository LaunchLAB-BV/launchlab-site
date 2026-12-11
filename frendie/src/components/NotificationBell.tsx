"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";

/** Belletje met ongelezen meldingen; ververst periodiek en bij terugkeer naar het tabblad. */
export function NotificationBell() {
  const [count, setCount] = useState(0);
  const path = usePathname();
  useEffect(() => {
    let alive = true;
    const load = () =>
      fetch("/api/notifications/count", { credentials: "same-origin" })
        .then((r) => (r.ok ? r.json() : { unread: 0 }))
        .then((d) => alive && setCount(d.unread ?? 0))
        .catch(() => {});
    load();
    const t = setInterval(load, 20_000);
    const vis = () => document.visibilityState === "visible" && load();
    document.addEventListener("visibilitychange", vis);
    return () => {
      alive = false;
      clearInterval(t);
      document.removeEventListener("visibilitychange", vis);
    };
  }, [path]);
  return (
    <Link href="/meldingen" className="relative inline-flex size-11 items-center justify-center rounded-full text-petrol-700 hover:bg-petrol-50"
      aria-label={count ? `Meldingen, ${count} ongelezen` : "Meldingen"}>
      <svg className="size-6" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
        <path d="M6 9a6 6 0 1 1 12 0c0 6 2.5 7.5 2.5 7.5h-17S6 15 6 9z" /><path d="M10 20a2 2 0 0 0 4 0" />
      </svg>
      {count > 0 && (
        <span className="absolute right-1 top-1 min-w-5 rounded-full bg-ember-600 px-1 text-center text-[0.7rem] font-bold leading-5 text-white" aria-hidden>
          {count > 9 ? "9+" : count}
        </span>
      )}
    </Link>
  );
}
