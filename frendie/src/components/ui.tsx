import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";

export function cx(...c: (string | false | null | undefined)[]) {
  return c.filter(Boolean).join(" ");
}

type Variant = "primary" | "secondary" | "ghost" | "danger" | "quiet";
const variants: Record<Variant, string> = {
  primary: "bg-petrol-700 text-white hover:bg-petrol-800 shadow-sm",
  secondary: "bg-ember-600 text-white hover:bg-ember-700",
  ghost: "bg-transparent text-petrol-700 border border-petrol-700/30 hover:bg-petrol-50",
  danger: "bg-white text-err-700 border border-err-700/40 hover:bg-err-50",
  quiet: "bg-transparent text-petrol-700 hover:bg-petrol-50",
};
const base =
  "inline-flex items-center justify-center gap-2 rounded-xl px-5 min-h-12 text-[0.975rem] font-semibold transition-all active:scale-[0.98] disabled:opacity-60 disabled:cursor-not-allowed select-none";

export function Button({ variant = "primary", className, busy, children, disabled, ...p }: ComponentProps<"button"> & { variant?: Variant; busy?: boolean }) {
  return (
    <button className={cx(base, variants[variant], className)} disabled={busy || disabled} aria-busy={busy || undefined} {...p}>
      {busy && <Spinner className="size-4" />}
      {children}
    </button>
  );
}

export function LinkButton({ variant = "primary", className, ...p }: ComponentProps<typeof Link> & { variant?: Variant }) {
  return <Link className={cx(base, variants[variant], className)} {...p} />;
}

export function Spinner({ className }: { className?: string }) {
  return (
    <svg className={cx("animate-spin", className)} viewBox="0 0 24 24" fill="none" aria-hidden>
      <circle cx="12" cy="12" r="9" stroke="currentColor" strokeOpacity="0.25" strokeWidth="3" />
      <path d="M21 12a9 9 0 0 0-9-9" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
    </svg>
  );
}

export function Card({ className, ...p }: ComponentProps<"div">) {
  return <div className={cx("rounded-2xl bg-card border border-line shadow-[var(--shadow-card)]", className)} {...p} />;
}

type Tone = "info" | "success" | "warning" | "error";
const tones: Record<Tone, string> = {
  info: "bg-petrol-50 text-petrol-800 border-petrol-100",
  success: "bg-ok-50 text-ok-700 border-ok-700/20",
  warning: "bg-warn-50 text-warn-800 border-warn-800/20",
  error: "bg-err-50 text-err-700 border-err-700/25",
};
export function Alert({ tone = "info", title, children, className, role }: { tone?: Tone; title?: string; children?: ReactNode; className?: string; role?: string }) {
  return (
    <div role={role ?? (tone === "error" ? "alert" : "status")} className={cx("rounded-xl border px-4 py-3 text-sm leading-relaxed", tones[tone], className)}>
      {title && <p className="font-semibold">{title}</p>}
      {children && <div className={title ? "mt-0.5" : ""}>{children}</div>}
    </div>
  );
}

export function Badge({ className, tone = "neutral", ...p }: ComponentProps<"span"> & { tone?: "neutral" | "petrol" | "ember" | "ok" | "warn" | "err" }) {
  const t = {
    neutral: "bg-sand text-ink",
    petrol: "bg-petrol-50 text-petrol-800",
    ember: "bg-ember-50 text-ember-700",
    ok: "bg-ok-50 text-ok-700",
    warn: "bg-warn-50 text-warn-800",
    err: "bg-err-50 text-err-700",
  }[tone];
  return <span className={cx("inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-semibold", t, className)} {...p} />;
}

export function Field({ id, label, hint, error, children, optional }: { id: string; label: string; hint?: string; error?: string; children: ReactNode; optional?: boolean }) {
  return (
    <div className="space-y-1.5">
      <label htmlFor={id} className="block text-sm font-semibold text-ink">
        {label} {optional && <span className="font-normal text-muted">(optioneel)</span>}
      </label>
      {hint && <p id={`${id}-hint`} className="text-sm text-muted">{hint}</p>}
      {children}
      {error && <p id={`${id}-error`} className="text-sm font-medium text-err-700">{error}</p>}
    </div>
  );
}

export const inputClass =
  "block w-full min-h-12 rounded-xl border border-line bg-white px-4 py-2.5 text-base text-ink placeholder:text-muted/70 focus:border-petrol-600 aria-[invalid=true]:border-err-700";

export function describedBy(id: string, hint?: string, error?: string) {
  return [hint && `${id}-hint`, error && `${id}-error`].filter(Boolean).join(" ") || undefined;
}

export function EmptyState({ icon, title, children, actions }: { icon?: string; title: string; children?: ReactNode; actions?: ReactNode }) {
  return (
    <div className="rounded-2xl border border-dashed border-line bg-white/60 px-6 py-10 text-center">
      {icon && <div className="text-4xl" aria-hidden>{icon}</div>}
      <h2 className="mt-3 text-lg font-semibold">{title}</h2>
      {children && <div className="mx-auto mt-2 max-w-md text-muted">{children}</div>}
      {actions && <div className="mt-5 flex flex-wrap justify-center gap-3">{actions}</div>}
    </div>
  );
}

export function Skeleton({ className }: { className?: string }) {
  return <div className={cx("animate-pulse rounded-xl bg-sand", className)} aria-hidden />;
}

export function PageSkeleton() {
  return (
    <div className="space-y-4" role="status" aria-label="Laden…">
      <Skeleton className="h-8 w-2/3" />
      <Skeleton className="h-4 w-1/2" />
      <Skeleton className="h-36 w-full" />
      <Skeleton className="h-36 w-full" />
      <span className="sr-only">Laden…</span>
    </div>
  );
}

export function PageTitle({ children, sub, action }: { children: ReactNode; sub?: ReactNode; action?: ReactNode }) {
  return (
    <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
      <div>
        <h1 className="text-3xl font-extrabold tracking-[-0.04em] sm:text-4xl">{children}</h1>
        {sub && <p className="mt-1 text-muted">{sub}</p>}
      </div>
      {action}
    </div>
  );
}

export function Avatar({ userId, name, hasAvatar, size = 40 }: { userId: string; name: string; hasAvatar: boolean; size?: number }) {
  const initials = name.trim().slice(0, 1).toUpperCase() || "?";
  const style = { width: size, height: size, fontSize: size * 0.42 };
  if (hasAvatar) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={`/api/avatars/${userId}`} alt="" width={size} height={size} style={style} className="shrink-0 rounded-full object-cover bg-sand" />;
  }
  return (
    <span aria-hidden style={style} className="inline-flex shrink-0 items-center justify-center rounded-full bg-petrol-100 font-semibold text-petrol-800">
      {initials}
    </span>
  );
}
