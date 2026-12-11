/** Weergavehulpjes. Tijden worden altijd getoond in de tijdzone van het plan. */

export function formatPlanWhen(startsIso: string, endsIso: string, tz: string): string {
  const s = new Date(startsIso);
  const e = new Date(endsIso);
  const day = new Intl.DateTimeFormat("nl-NL", { timeZone: tz, weekday: "short", day: "numeric", month: "short" }).format(s);
  const t = (d: Date) => new Intl.DateTimeFormat("nl-NL", { timeZone: tz, hour: "2-digit", minute: "2-digit" }).format(d);
  const sameDay = dayKey(s, tz) === dayKey(e, tz);
  return sameDay ? `${day} · ${t(s)}–${t(e)}` : `${day} ${t(s)} – ${new Intl.DateTimeFormat("nl-NL", { timeZone: tz, weekday: "short", day: "numeric", month: "short" }).format(e)} ${t(e)}`;
}

export function dayKey(d: Date, tz: string) {
  return new Intl.DateTimeFormat("en-CA", { timeZone: tz, year: "numeric", month: "2-digit", day: "2-digit" }).format(d);
}

/** "Vandaag", "Morgen", "Over 3 dagen", "Over 2 weken" – relatief aan nu, in de tijdzone van het plan. */
export function relativeDay(startsIso: string, tz: string, now = new Date()): string {
  const a = new Date(dayKey(now, tz) + "T00:00:00Z").getTime();
  const b = new Date(dayKey(new Date(startsIso), tz) + "T00:00:00Z").getTime();
  const diff = Math.round((b - a) / 86400_000);
  if (diff < 0) return "Geweest";
  if (diff === 0) return "Vandaag";
  if (diff === 1) return "Morgen";
  if (diff < 7) return `Over ${diff} dagen`;
  const w = Math.round(diff / 7);
  return w === 1 ? "Over 1 week" : `Over ${w} weken`;
}

export function formatCost(type: string, cents: number | null): string {
  if (type === "free") return "Gratis";
  if (type === "own") return "Eigen consumpties";
  if (cents == null) return "Kosten volgen";
  return new Intl.NumberFormat("nl-NL", { style: "currency", currency: "EUR" }).format(cents / 100) + " p.p.";
}

export function formatTime(iso: string, tz = "Europe/Amsterdam") {
  return new Intl.DateTimeFormat("nl-NL", { timeZone: tz, hour: "2-digit", minute: "2-digit" }).format(new Date(iso));
}

export function formatDateTimeShort(iso: string, tz = "Europe/Amsterdam") {
  return new Intl.DateTimeFormat("nl-NL", {
    timeZone: tz, day: "numeric", month: "short", hour: "2-digit", minute: "2-digit",
  }).format(new Date(iso));
}

/** Zet een lokale datum+tijd ("2026-12-06", "14:00") in een tijdzone om naar een UTC-ISO-string. */
export function zonedToUtcIso(date: string, time: string, tz: string): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !/^\d{2}:\d{2}$/.test(time)) {
    throw new Error("ongeldige datum/tijd");
  }
  const [y, m, d] = date.split("-").map(Number);
  const [hh, mm] = time.split(":").map(Number);
  const guess = Date.UTC(y, m - 1, d, hh, mm);
  const calendar = new Date(guess);
  // Date.UTC normaliseert bijvoorbeeld 31 februari en 25:00. In een planformulier
  // is dat een invoerfout, geen reden om ongemerkt een andere afspraak te maken.
  if (calendar.getUTCFullYear() !== y || calendar.getUTCMonth() !== m - 1 ||
      calendar.getUTCDate() !== d || hh < 0 || hh > 23 || mm < 0 || mm > 59) {
    throw new Error("ongeldige datum/tijd");
  }
  // Bepaal de offset van de tijdzone rond dit moment en corrigeer (twee rondes i.v.m. zomertijdovergangen).
  let ts = guess;
  for (let i = 0; i < 2; i++) {
    const offset = tzOffsetMs(new Date(ts), tz);
    ts = guess - offset;
  }
  const iso = new Date(ts).toISOString();
  const roundTrip = utcIsoToZoned(iso, tz);
  // De lokale tijd 02:30 bestaat bijvoorbeeld niet bij de overgang naar zomertijd.
  if (roundTrip.date !== date || roundTrip.time !== time) throw new Error("deze lokale tijd bestaat niet");
  return iso;
}

function tzOffsetMs(d: Date, tz: string): number {
  const p = Object.fromEntries(
    new Intl.DateTimeFormat("en-US", {
      timeZone: tz, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit",
      hour: "2-digit", minute: "2-digit", second: "2-digit",
    }).formatToParts(d).map((x) => [x.type, x.value]),
  );
  const asUtc = Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour, +p.minute, +p.second);
  return asUtc - Math.floor(d.getTime() / 1000) * 1000;
}

/** Inverse: UTC-ISO → { date: "YYYY-MM-DD", time: "HH:MM" } in tijdzone. */
export function utcIsoToZoned(iso: string, tz: string) {
  const p = Object.fromEntries(
    new Intl.DateTimeFormat("en-CA", {
      timeZone: tz, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit",
    }).formatToParts(new Date(iso)).map((x) => [x.type, x.value]),
  );
  return { date: `${p.year}-${p.month}-${p.day}`, time: `${p.hour}:${p.minute}` };
}

/** Datum (YYYY-MM-DD) over n dagen in een tijdzone. */
export function daysFromNowKey(n: number, tz: string) {
  return dayKey(new Date(Date.now() + n * 86400_000), tz);
}
