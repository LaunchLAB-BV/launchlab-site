"use client";

import { cx } from "@/components/ui";

/** Meerkeuze-chips als echte checkboxes (toetsenbord- en schermlezer-vriendelijk). */
export function ChipGroup({ legend, options, value, onChange, max, name, hint }: {
  legend: string; name: string; hint?: string;
  options: readonly { id: string; label: string }[]; value: string[]; onChange: (v: string[]) => void; max?: number;
}) {
  const toggle = (id: string) => {
    if (value.includes(id)) onChange(value.filter((v) => v !== id));
    else if (!max || value.length < max) onChange([...value, id]);
  };
  return (
    <fieldset>
      <legend className="text-sm font-semibold">{legend}</legend>
      {hint && <p className="mt-1 text-sm text-muted">{hint}</p>}
      <div className="mt-3 flex flex-wrap gap-2">
        {options.map((o) => {
          const on = value.includes(o.id);
          return (
            <label key={o.id} className={cx(
              "inline-flex min-h-11 cursor-pointer items-center rounded-full border px-4 text-sm font-medium transition-colors has-[:focus-visible]:outline has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-ember-600",
              on ? "border-petrol-700 bg-petrol-700 text-white" : "border-line bg-white text-ink hover:border-petrol-600",
            )}>
              <input type="checkbox" name={name} value={o.id} checked={on} onChange={() => toggle(o.id)} className="sr-only" />
              {on && <span aria-hidden className="mr-1">✓</span>}{o.label}
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}

export function RadioCards({ legend, name, options, value, onChange }: {
  legend: string; name: string; options: readonly { id: string; label: string }[]; value: string; onChange: (v: string) => void;
}) {
  return (
    <fieldset>
      <legend className="text-sm font-semibold">{legend}</legend>
      <div className="mt-3 grid gap-2 sm:grid-cols-2">
        {options.map((o) => (
          <label key={o.id} className={cx(
            "flex min-h-12 cursor-pointer items-center gap-3 rounded-xl border px-4 text-sm font-medium has-[:focus-visible]:outline has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-ember-600",
            value === o.id ? "border-petrol-700 bg-petrol-50" : "border-line bg-white hover:border-petrol-600",
          )}>
            <input type="radio" name={name} value={o.id} checked={value === o.id} onChange={() => onChange(o.id)} className="size-4 accent-[#0f4c4f]" />
            {o.label}
          </label>
        ))}
      </div>
    </fieldset>
  );
}
