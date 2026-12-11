/**
 * Uitlegbare rangschikking van plannen (geen AI, geen "matchpercentage").
 *
 * Harde voorwaarden (zichtbaarheid, toekomstig, blokkades, expliciete filters) worden ELDERS eerst toegepast.
 * Deze functie bepaalt alleen de volgorde en levert feitelijke redenen op.
 * Ontbrekende voorkeuren tellen als 0 punten – ze sluiten nooit resultaten uit.
 *
 * Gewichten (bewust eenvoudig, zie SPEC.md §Rangschikking):
 *  - gedeelde interesse-tag:         +3 per tag, max +9
 *  - categorie die je leuk vindt:     +4
 *  - afstand:                         +4 bij 0 km, aflopend tot 0 bij ≥ 20 km
 *  - past in je beschikbaarheid:      +2
 *  - groepsgrootte past:              +2
 *  - binnenkort (tie-breaker):        +0..1 (binnen 14 dagen)
 */
export type TimeSlot = "weekday_day" | "weekday_evening" | "weekend_day" | "weekend_evening";

export type RankPlan = {
  category: string;
  tags: string[];
  startsAt: string; // ISO
  timezone: string;
  capacity: number;
};

export type RankViewer = {
  interests: string[];
  musicGenres: string[];
  categories: string[];
  availability: string[];
  groupSize: "duo" | "small" | "larger" | "any" | null;
  placeName?: string;
};

export type RankLabels = {
  interest: (id: string) => string;
  category: (id: string) => string;
  slot: (id: TimeSlot) => string;
};

export function timeSlot(startsAtIso: string, timezone: string): TimeSlot {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: timezone,
    weekday: "short",
    hour: "2-digit",
    hourCycle: "h23",
  }).formatToParts(new Date(startsAtIso));
  const weekday = parts.find((p) => p.type === "weekday")?.value ?? "Mon";
  const hour = Number(parts.find((p) => p.type === "hour")?.value ?? "12");
  const weekend = weekday === "Sat" || weekday === "Sun";
  const evening = hour >= 18;
  return `${weekend ? "weekend" : "weekday"}_${evening ? "evening" : "day"}` as TimeSlot;
}

function groupSizeMatches(pref: RankViewer["groupSize"], capacity: number) {
  if (pref === "duo") return capacity === 2;
  if (pref === "small") return capacity >= 3 && capacity <= 4;
  if (pref === "larger") return capacity >= 5;
  return false;
}

export function scorePlan(
  plan: RankPlan,
  viewer: RankViewer,
  distanceKm: number | null,
  labels: RankLabels,
  now: Date = new Date(),
): { score: number; reasons: string[] } {
  let score = 0;
  const reasons: string[] = [];

  const mine = new Set([...viewer.interests, ...viewer.musicGenres]);
  const shared = plan.tags.filter((t) => mine.has(t));
  if (shared.length) {
    score += Math.min(shared.length, 3) * 3;
    reasons.push(`Past bij je interesse in ${shared.slice(0, 2).map(labels.interest).join(" en ")}`);
  }

  if (viewer.categories.includes(plan.category)) {
    score += 4;
    reasons.push(`${labels.category(plan.category)} staat in je voorkeuren`);
  }

  if (distanceKm !== null) {
    score += Math.max(0, 4 - distanceKm / 5);
    if (distanceKm < 1 && viewer.placeName) reasons.push(`In ${viewer.placeName}`);
    else if (distanceKm <= 10) reasons.push(`Dichtbij (ca. ${Math.round(distanceKm)} km)`);
  }

  const slot = timeSlot(plan.startsAt, plan.timezone);
  if (viewer.availability.includes(slot)) {
    score += 2;
    reasons.push(`Op een moment dat je meestal kunt (${labels.slot(slot).toLowerCase()})`);
  }

  if (groupSizeMatches(viewer.groupSize, plan.capacity)) {
    score += 2;
    reasons.push("Groepsgrootte past bij je voorkeur");
  }

  const days = (new Date(plan.startsAt).getTime() - now.getTime()) / 86400_000;
  if (days >= 0 && days <= 14) score += 1 - days / 14;

  return { score: Math.round(score * 100) / 100, reasons: reasons.slice(0, 2) };
}
