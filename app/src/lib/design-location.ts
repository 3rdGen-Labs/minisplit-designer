import designWeather from "@/data/design-locations.json";
import usPlaces from "@/data/us-places.json";

export interface DesignLocation {
  id: string;
  city: string;
  station?: string;
  state: string;
  lat?: number;
  lon?: number;
  elevationFt: number;
  heatDbF: number;
  heatWbF?: number;
  coolDbF: number;
}

/** A "City, ST" with no station of its own, matched to the nearest design station. */
export interface NearestStation {
  place: string;
  miles: number;
  /** "Fremont, CA → using Hayward Executive Airport (KHWD), 8 mi" */
  note: string;
}

export interface LocationMatch {
  loc?: DesignLocation;
  candidates?: DesignLocation[];
  nearest?: NearestStation;
}

/** Farthest a station may be from the city and still stand in for it. */
export const MAX_STATION_MILES = 75;

const LOCATIONS = designWeather.locations as DesignLocation[];
const PLACES = usPlaces.places as unknown as Record<string, [string, number, number][]>;

const EARTH_RADIUS_MI = 3958.8;
const rad = (d: number) => (d * Math.PI) / 180;

/** Great-circle (haversine) distance in miles. */
export function distanceMiles(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const a = Math.sin(rad(lat2 - lat1) / 2) ** 2 + Math.cos(rad(lat1)) * Math.cos(rad(lat2)) * Math.sin(rad(lon2 - lon1) / 2) ** 2;
  return 2 * EARTH_RADIUS_MI * Math.asin(Math.min(1, Math.sqrt(a)));
}

const norm = (s: string) => s.toLowerCase().replace(/\./g, "").replace(/\bsaint\b/g, "st").replace(/\bmount\b/g, "mt").replace(/\s+/g, " ").trim();

function nearestStation(state: string, cityRaw: string): LocationMatch | undefined {
  const key = norm(cityRaw);
  const place = PLACES[state]?.find((p) => norm(p[0]) === key);
  if (!place) return undefined;
  let best: DesignLocation | undefined;
  let bestMiles = Infinity;
  for (const l of LOCATIONS) {
    if (l.lat == null || l.lon == null) continue;
    const d = distanceMiles(place[1], place[2], l.lat, l.lon);
    if (d < bestMiles) [best, bestMiles] = [l, d];
  }
  if (!best || bestMiles > MAX_STATION_MILES) return undefined;
  const miles = Math.max(1, Math.round(bestMiles));
  const name = `${place[0]}, ${state}`;
  return { loc: best, nearest: { place: name, miles, note: `${name} → using ${best.station ?? best.city} (${best.id}), ${miles} mi` } };
}

/** "KDEN", "Denver, CO", "Denver CO" or "Sacramento". Returns the match, or the candidates when a city name is ambiguous.
 *  A "City, ST" with no station of its own falls back to the nearest station within MAX_STATION_MILES (`nearest` says which). */
export function findLocation(q: string): LocationMatch {
  const raw = q.trim();
  const icao = LOCATIONS.find((l) => l.id.toLowerCase() === raw.toLowerCase());
  if (icao) return { loc: icao };
  const m = raw.match(/^(.*?)[,\s]+([A-Za-z]{2})$/);
  const state = m && LOCATIONS.some((l) => l.state === m[2].toUpperCase()) ? m[2].toUpperCase() : undefined;
  const city = (state ? m![1] : raw).trim().toLowerCase();
  const pool = LOCATIONS.filter((l) => !state || l.state === state);
  const exact = pool.filter((l) => l.city.toLowerCase() === city);
  const hits = exact.length ? exact : pool.filter((l) => l.city.toLowerCase().startsWith(city));
  const loose = hits.length ? hits : pool.filter((l) => l.city.toLowerCase().includes(city));
  if (loose.length === 1 || (loose.length > 1 && new Set(loose.map((l) => l.state)).size === 1)) return { loc: loose[0] };
  if (!loose.length && state && city) {
    const near = nearestStation(state, m![1]);
    if (near) return near;
  }
  return { candidates: loose.slice(0, 8) };
}
