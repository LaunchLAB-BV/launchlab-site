/** Vaste keuzelijsten. Labels in natuurlijk Nederlands; ids zijn stabiel en worden opgeslagen. */

export const CATEGORIES = [
  { id: "coffee", label: "Koffie drinken", emoji: "☕" },
  { id: "walk", label: "Wandelen", emoji: "🥾" },
  { id: "concert", label: "Concert of livemuziek", emoji: "🎶" },
  { id: "boardgames", label: "Bordspellen", emoji: "🎲" },
  { id: "museum", label: "Museum of expositie", emoji: "🖼️" },
  { id: "cycling", label: "Fietsen", emoji: "🚲" },
  { id: "food", label: "Samen eten of lunchen", emoji: "🥪" },
  { id: "sport", label: "Sport en bewegen", emoji: "🏸" },
  { id: "creative", label: "Creatief bezig zijn", emoji: "🎨" },
  { id: "film", label: "Film of theater", emoji: "🎬" },
  { id: "other", label: "Iets anders", emoji: "✨" },
] as const;
export type CategoryId = (typeof CATEGORIES)[number]["id"];
export const CATEGORY_IDS = CATEGORIES.map((c) => c.id) as string[];
export const categoryLabel = (id: string) => CATEGORIES.find((c) => c.id === id)?.label ?? "Activiteit";
export const categoryEmoji = (id: string) => CATEGORIES.find((c) => c.id === id)?.emoji ?? "✨";

export const INTERESTS = [
  { id: "livemusic", label: "livemuziek" },
  { id: "nature", label: "natuur" },
  { id: "coffee", label: "koffie" },
  { id: "boardgames", label: "bordspellen" },
  { id: "art", label: "kunst" },
  { id: "history", label: "geschiedenis" },
  { id: "cycling", label: "fietsen" },
  { id: "food", label: "lekker eten" },
  { id: "cooking", label: "koken" },
  { id: "photography", label: "fotografie" },
  { id: "reading", label: "lezen" },
  { id: "film", label: "film" },
  { id: "theatre", label: "theater" },
  { id: "running", label: "hardlopen" },
  { id: "sports", label: "sporten" },
  { id: "languages", label: "talen" },
  { id: "tech", label: "technologie" },
  { id: "crafts", label: "handwerk" },
  { id: "gardening", label: "tuinieren" },
  { id: "dogs", label: "honden" },
] as const;
export const INTEREST_IDS = INTERESTS.map((i) => i.id) as string[];
export const interestLabel = (id: string) => INTERESTS.find((i) => i.id === id)?.label ?? id;

export const MUSIC_GENRES = [
  "pop", "rock", "indie", "jazz", "klassiek", "hiphop", "elektronisch", "soul", "folk", "metal", "blues", "nederlandstalig",
] as const;

export const GROUP_SIZES = [
  { id: "duo", label: "Met z'n tweeën" },
  { id: "small", label: "Klein groepje (3–4)" },
  { id: "larger", label: "Iets groter (5–8)" },
  { id: "any", label: "Maakt me niet uit" },
] as const;

export const AVAILABILITY = [
  { id: "weekday_day", label: "Doordeweeks overdag" },
  { id: "weekday_evening", label: "Doordeweeks 's avonds" },
  { id: "weekend_day", label: "Weekend overdag" },
  { id: "weekend_evening", label: "Weekend 's avonds" },
] as const;
export const AVAILABILITY_IDS = AVAILABILITY.map((a) => a.id) as string[];

export const ENERGY = [
  { id: "calm", label: "Rustig" },
  { id: "medium", label: "Gemiddeld" },
  { id: "active", label: "Actief" },
] as const;
export const energyLabel = (id: string) => ENERGY.find((e) => e.id === id)?.label ?? "";

export const REPORT_REASONS = [
  { id: "romantic", label: "Ongewenste romantische of seksuele benadering" },
  { id: "harassment", label: "Intimidatie of pesten" },
  { id: "unsafe", label: "Onveilige situatie" },
  { id: "spam", label: "Spam of reclame" },
  { id: "fake", label: "Nepprofiel of misleidend plan" },
  { id: "other", label: "Iets anders" },
] as const;
export const REPORT_REASON_IDS = REPORT_REASONS.map((r) => r.id) as string[];

export const PLAN_LIMITS = { minCapacity: 2, maxCapacity: 8, defaultCapacity: 4 } as const;
export const DEFAULT_TIMEZONE = "Europe/Amsterdam";
