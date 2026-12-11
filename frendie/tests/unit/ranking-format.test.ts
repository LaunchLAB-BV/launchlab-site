import { describe, expect, it } from "vitest";
import { dateWindow } from "@/server/services/plans";
import { formatPlanWhen, relativeDay, utcIsoToZoned, zonedToUtcIso } from "@/lib/format";
import { scorePlan, timeSlot, type RankViewer } from "@/lib/ranking";
import { distanceKm, nearestPlace, PILOT_REGIONS } from "@/config/pilot";
import { safeReturnPath } from "@/lib/navigation";

const labels = { interest: (i: string) => i, category: (c: string) => c, slot: (s: string) => s };
const noPrefs: RankViewer = { interests: [], musicGenres: [], categories: [], availability: [], groupSize: null };
// Zaterdag 6 december 2026, 14:00 Amsterdam = 13:00 UTC
const plan = { category: "coffee", tags: ["coffee", "nature"], startsAt: "2026-12-05T13:00:00.000Z", timezone: "Europe/Amsterdam", capacity: 4 };
const now = new Date("2026-11-30T10:00:00Z");

describe("rangschikking", () => {
  it("zonder voorkeuren: geen uitsluiting, geen verzonnen redenen", () => {
    const r = scorePlan(plan, noPrefs, null, labels, now);
    expect(r.reasons).toEqual([]);
    expect(r.score).toBeGreaterThanOrEqual(0);
  });

  it("gedeelde interesses, categorie, beschikbaarheid en groepsgrootte tellen op met feitelijke redenen", () => {
    const viewer: RankViewer = { interests: ["coffee"], musicGenres: [], categories: ["coffee"], availability: ["weekend_day"], groupSize: "small", placeName: "Lelystad" };
    const r = scorePlan(plan, viewer, 0, labels, now);
    expect(r.reasons[0]).toBe("Past bij je interesse in coffee");
    expect(r.reasons).toHaveLength(2); // maximaal twee redenen getoond
    const base = scorePlan(plan, noPrefs, 0, labels, now).score;
    expect(r.score - base).toBeCloseTo(3 + 4 + 2 + 2, 5);
  });

  it("dichterbij scoort hoger; afstand ≥ 20 km levert geen afstandspunten", () => {
    const near = scorePlan(plan, noPrefs, 2, labels, now).score;
    const far = scorePlan(plan, noPrefs, 30, labels, now).score;
    expect(near).toBeGreaterThan(far);
    expect(scorePlan(plan, noPrefs, 20, labels, now).score).toBe(far);
  });

  it("geen percentage of persoonlijkheidsclaims in redenen", () => {
    const viewer: RankViewer = { interests: ["coffee", "nature"], musicGenres: [], categories: ["coffee"], availability: [], groupSize: "any" };
    const r = scorePlan(plan, viewer, 1, labels, now);
    for (const reason of r.reasons) expect(reason).not.toMatch(/%|match|persoonlijkheid/i);
  });

  it("tijdslot volgt de tijdzone van het plan", () => {
    expect(timeSlot("2026-12-05T13:00:00Z", "Europe/Amsterdam")).toBe("weekend_day");
    expect(timeSlot("2026-12-02T18:30:00Z", "Europe/Amsterdam")).toBe("weekday_evening"); // 19:30 lokaal
    expect(timeSlot("2026-12-06T23:30:00Z", "Europe/Amsterdam")).toBe("weekday_day"); // maandag 00:30 lokaal
  });
});

describe("tijdzones en datums", () => {
  it("rekent lokale tijd om naar UTC, ook rond zomertijd", () => {
    expect(zonedToUtcIso("2026-12-06", "14:00", "Europe/Amsterdam")).toBe("2026-12-06T13:00:00.000Z");
    expect(zonedToUtcIso("2026-07-01", "14:00", "Europe/Amsterdam")).toBe("2026-07-01T12:00:00.000Z");
    expect(zonedToUtcIso("2027-03-28", "10:00", "Europe/Amsterdam")).toBe("2027-03-28T08:00:00.000Z"); // dag van overgang
    expect(utcIsoToZoned("2026-07-01T12:00:00.000Z", "Europe/Amsterdam")).toEqual({ date: "2026-07-01", time: "14:00" });
  });

  it("weigert onmogelijke kalenderdatums, tijden en het ontbrekende zomertijduur", () => {
    for (const [date, time] of [
      ["2027-02-31", "10:00"], ["2027-02-29", "10:00"], ["2027-13-01", "10:00"],
      ["2027-03-01", "24:00"], ["2027-03-01", "10:60"], ["2027-03-28", "02:30"],
    ]) expect(() => zonedToUtcIso(date, time, "Europe/Amsterdam")).toThrow();
    expect(zonedToUtcIso("2028-02-29", "10:00", "Europe/Amsterdam")).toBe("2028-02-29T09:00:00.000Z");
  });

  it("een ongeldige datumfilter valt veilig terug op komende plannen", () => {
    for (const date of ["2026-02-31", "2026-99-99", "geen-datum"]) {
      expect(dateWindow({ when: "date", date }, now)).toEqual({ from: now, to: null });
    }
  });

  it("toont tijden in de tijdzone van het plan", () => {
    expect(formatPlanWhen("2026-12-05T13:00:00Z", "2026-12-05T15:00:00Z", "Europe/Amsterdam")).toMatch(/za 5 dec.*14:00–16:00/);
    expect(relativeDay("2026-11-30T20:00:00Z", "Europe/Amsterdam", now)).toBe("Vandaag");
    expect(relativeDay("2026-12-01T09:00:00Z", "Europe/Amsterdam", now)).toBe("Morgen");
  });

  it("weekendfilter loopt van zaterdag 00:00 tot maandag 00:00 lokale tijd", () => {
    const w = dateWindow({ when: "weekend" }, now); // maandag 30 nov
    expect(w.from.toISOString()).toBe("2026-12-04T23:00:00.000Z");
    expect(w.to?.toISOString()).toBe("2026-12-06T23:00:00.000Z");
  });
});

describe("lokale terugkeerroute", () => {
  it("behoudt lokale routes, parameters en ankers", () => {
    expect(safeReturnPath("/plannen/abc?tab=chat#nieuw")).toBe("/plannen/abc?tab=chat#nieuw");
    expect(safeReturnPath("/")).toBe("/");
  });

  it("weigert externe routes en normalisatie met backslashes of controletekens", () => {
    for (const value of [undefined, "", "https://example.com", "//example.com", "/\\example.com", "/%5cexample.com", "/%2fexample.com", "/\texample.com", "/%0aexample.com", "javascript:alert(1)", "/%zz"]) {
      expect(safeReturnPath(value)).toBe("/ontdekken");
    }
  });
});

describe("pilotgebied", () => {
  it("standaard pilot is Groningen met Blauwestad", () => {
    const g = PILOT_REGIONS.groningen.places;
    expect(g[0].id).toBe("blauwestad");
    const b = g.find((x) => x.id === "blauwestad")!;
    const stad = g.find((x) => x.id === "groningen-stad")!;
    const winschoten = g.find((x) => x.id === "winschoten")!;
    expect(distanceKm(b, winschoten)).toBeLessThan(10);
    expect(distanceKm(b, stad)).toBeGreaterThan(25);
    expect(nearestPlace(53.17, 7.08, g).id).toBe("blauwestad");
  });

  it("afstand tussen plaatscentra en dichtstbijzijnde plaats", () => {
    const [lelystad, almere] = PILOT_REGIONS.flevoland.places;
    expect(Math.round(distanceKm(lelystad, almere))).toBeGreaterThan(20);
    expect(nearestPlace(52.52, 5.47, PILOT_REGIONS.flevoland.places).id).toBe("lelystad");
  });
});
