export type ZoneId = 'FLZ168' | 'FLZ172' | 'FLZ173';

export interface Beach {
  id: string;
  name: string;
  shortName: string;
  spot: string;
  lat: number;
  lon: number;
  /** A point just offshore, so the marine model returns a sea cell instead of a land cell. */
  marineLon: number;
  /** NWS Miami surf zone the beach belongs to. */
  zone: ZoneId;
}

export const ZONE_NAMES: Record<ZoneId, string> = {
  FLZ168: 'Coastal Palm Beach',
  FLZ172: 'Coastal Broward',
  FLZ173: 'Coastal Miami-Dade',
};

// North to south.
export const BEACHES: Beach[] = [
  { id: 'delray', name: 'Delray Beach', shortName: 'Delray', spot: 'Atlantic Ave', lat: 26.4615, lon: -80.0598, marineLon: -80.0, zone: 'FLZ168' },
  { id: 'deerfield', name: 'Deerfield Beach', shortName: 'Deerfield', spot: 'By the pier', lat: 26.3171, lon: -80.0744, marineLon: -80.01, zone: 'FLZ172' },
  { id: 'pompano', name: 'Pompano Beach', shortName: 'Pompano', spot: 'By the pier', lat: 26.2347, lon: -80.0869, marineLon: -80.03, zone: 'FLZ172' },
  { id: 'lbts', name: 'Lauderdale-by-the-Sea', shortName: 'By-the-Sea', spot: 'By the pier · Commercial Blvd', lat: 26.1897, lon: -80.0943, marineLon: -80.03, zone: 'FLZ172' },
  { id: 'ftl', name: 'Fort Lauderdale Beach', shortName: 'Fort Lauderdale', spot: 'Las Olas', lat: 26.1195, lon: -80.1035, marineLon: -80.04, zone: 'FLZ172' },
  { id: 'hollywood', name: 'Hollywood Beach', shortName: 'Hollywood', spot: 'Broadwalk · Johnson St', lat: 26.0113, lon: -80.1164, marineLon: -80.06, zone: 'FLZ172' },
  { id: 'miami', name: 'Miami Beach', shortName: 'Miami Beach', spot: 'Lummus Park', lat: 25.779, lon: -80.13, marineLon: -80.07, zone: 'FLZ173' },
];

export const DEFAULT_BEACH_ID = 'lbts';

export function beachById(id: string | undefined): Beach {
  return BEACHES.find((b) => b.id === id) ?? BEACHES.find((b) => b.id === DEFAULT_BEACH_ID)!;
}

/** Distance in miles between two points (haversine). */
export function milesBetween(a: { lat: number; lon: number }, b: { lat: number; lon: number }): number {
  const R = 3958.8;
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLon = toRad(b.lon - a.lon);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}
