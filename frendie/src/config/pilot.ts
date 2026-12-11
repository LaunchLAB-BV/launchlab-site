/**
 * Pilotgebieden. Frendie toont alleen plaatsen uit de actieve regio (env PILOT_REGION).
 * Coördinaten zijn plaatscentra – nooit adressen. Afstanden zijn daarom altijd een benadering.
 * Nieuwe regio toevoegen: voeg een entry toe en zet PILOT_REGION.
 */
export type Place = { id: string; name: string; lat: number; lng: number };
export type PilotRegion = { id: string; name: string; places: Place[] };

export const PILOT_REGIONS: Record<string, PilotRegion> = {
  // Standaard pilot: provincie Groningen, startend vanuit Blauwestad (Oldambt), waar LaunchLAB zit.
  groningen: {
    id: "groningen",
    name: "Groningen",
    places: [
      { id: "blauwestad", name: "Blauwestad", lat: 53.1690, lng: 7.0820 },
      { id: "winschoten", name: "Winschoten", lat: 53.1440, lng: 7.0340 },
      { id: "scheemda", name: "Scheemda", lat: 53.1730, lng: 6.9660 },
      { id: "finsterwolde", name: "Finsterwolde", lat: 53.1970, lng: 7.0870 },
      { id: "bellingwolde", name: "Bellingwolde", lat: 53.1170, lng: 7.1640 },
      { id: "oude-pekela", name: "Oude Pekela", lat: 53.1040, lng: 7.0080 },
      { id: "veendam", name: "Veendam", lat: 53.1060, lng: 6.8760 },
      { id: "stadskanaal", name: "Stadskanaal", lat: 52.9900, lng: 6.9520 },
      { id: "hoogezand", name: "Hoogezand", lat: 53.1610, lng: 6.7610 },
      { id: "appingedam", name: "Appingedam", lat: 53.3210, lng: 6.8580 },
      { id: "delfzijl", name: "Delfzijl", lat: 53.3300, lng: 6.9180 },
      { id: "groningen-stad", name: "Groningen (stad)", lat: 53.2190, lng: 6.5670 },
      { id: "haren", name: "Haren", lat: 53.1730, lng: 6.6040 },
      { id: "leek", name: "Leek", lat: 53.1630, lng: 6.3750 },
      { id: "zuidhorn", name: "Zuidhorn", lat: 53.2460, lng: 6.4050 },
    ],
  },
  flevoland: {
    id: "flevoland",
    name: "Flevoland",
    places: [
      { id: "lelystad", name: "Lelystad", lat: 52.5185, lng: 5.4714 },
      { id: "almere", name: "Almere", lat: 52.3508, lng: 5.2647 },
      { id: "dronten", name: "Dronten", lat: 52.5250, lng: 5.7181 },
      { id: "zeewolde", name: "Zeewolde", lat: 52.3305, lng: 5.5414 },
      { id: "emmeloord", name: "Emmeloord", lat: 52.7107, lng: 5.7480 },
      { id: "urk", name: "Urk", lat: 52.6620, lng: 5.6010 },
      { id: "biddinghuizen", name: "Biddinghuizen", lat: 52.4553, lng: 5.6936 },
      { id: "swifterbant", name: "Swifterbant", lat: 52.5667, lng: 5.6333 },
    ],
  },
};

export function activeRegion(): PilotRegion {
  const id = process.env.PILOT_REGION || process.env.NEXT_PUBLIC_PILOT_REGION || "groningen";
  return PILOT_REGIONS[id] ?? PILOT_REGIONS.groningen;
}

export function placeById(id: string | null | undefined): Place | undefined {
  if (!id) return undefined;
  return activeRegion().places.find((p) => p.id === id);
}

export function isValidPlace(id: string): boolean {
  return Boolean(placeById(id));
}

/** Haversine-afstand in km tussen twee plaatscentra. */
export function distanceKm(a: Place, b: Place): number {
  const R = 6371;
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

export function nearestPlace(lat: number, lng: number, places: Place[]): Place {
  let best = places[0];
  let bestD = Infinity;
  for (const p of places) {
    const d = distanceKm({ id: "", name: "", lat, lng }, p);
    if (d < bestD) {
      bestD = d;
      best = p;
    }
  }
  return best;
}
