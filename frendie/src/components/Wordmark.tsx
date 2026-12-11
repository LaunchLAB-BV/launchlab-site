export function Wordmark({ className = "", size = 32 }: { className?: string; size?: number }) {
  return <span className={`wordmark inline-flex items-center gap-2.5 font-extrabold text-petrol-700 ${className}`} style={{ fontSize: size }}><LogoMark size={size + 5} /><span>frendie<span className="text-ember-600">.</span></span></span>;
}
export function LogoMark({ size = 40 }: { size?: number }) {
  return <svg width={size} height={size} viewBox="0 0 48 48" fill="none" aria-hidden="true"><rect x="1" y="1" width="46" height="46" rx="16" fill="#6542d9"/><circle cx="17" cy="18" r="3.5" fill="#ffc4a4"/><circle cx="31" cy="18" r="3.5" fill="white"/><path d="M15 28c2 6 16 6 18 0" stroke="white" strokeWidth="3.5" strokeLinecap="round"/></svg>;
}
