// National Weather Service data: the Miami office's Surf Zone Forecast (SRF) and active alerts.
// API docs: https://www.weather.gov/documentation/services-web-api

export type RipRisk = 'Low' | 'Moderate' | 'High';

export interface SurfPeriod {
  /** Period heading as written, e.g. "TODAY", "TONIGHT", "FRIDAY". */
  name: string;
  ripRisk: RipRisk | null;
  surf?: string;
  uv?: string;
  waterTemp?: string;
  weather?: string;
  winds?: string;
}

export interface ZoneSurf {
  zoneId: string;
  zoneName: string;
  periods: SurfPeriod[];
}

export interface SurfForecast {
  issued: string;
  zones: Record<string, ZoneSurf>;
}

export interface NwsAlert {
  event: string;
  headline: string;
  zones: string[];
  ends: string | null;
}

const NWS = 'https://api.weather.gov';

export function normalizeRipRisk(raw: string | undefined): RipRisk | null {
  if (!raw) return null;
  const v = raw.toLowerCase();
  // "Moderate to high" counts as the higher level.
  if (v.includes('high')) return 'High';
  if (v.includes('moderate')) return 'Moderate';
  if (v.includes('low')) return 'Low';
  return null;
}

/** Expands a UGC line such as "FLZ172-173-102200-" or "FLZ168>172-102200-" into zone ids. */
export function expandUgc(line: string): string[] {
  const parts = line.split('-').filter(Boolean);
  const zones: string[] = [];
  let prefix = '';
  for (const part of parts) {
    if (/^\d{6}$/.test(part)) break; // expiration time ends the zone list
    const full = part.match(/^([A-Z]{2}Z)(\d{3})(?:>(\d{3}))?$/);
    const short = part.match(/^(\d{3})(?:>(\d{3}))?$/);
    let start: number;
    let end: number;
    if (full) {
      prefix = full[1];
      start = Number(full[2]);
      end = full[3] ? Number(full[3]) : start;
    } else if (short && prefix) {
      start = Number(short[1]);
      end = short[2] ? Number(short[2]) : start;
    } else {
      continue;
    }
    for (let n = start; n <= end; n++) zones.push(`${prefix}${String(n).padStart(3, '0')}`);
  }
  return zones;
}

function escapeRegExp(s: string) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/** Reads one "Label.......Value." field, joining any deeply indented continuation lines. */
function readField(body: string, label: string): string | undefined {
  const re = new RegExp(`^${escapeRegExp(label)}\\**\\.{2,}(.*)$`, 'm');
  const m = re.exec(body);
  if (!m) return undefined;
  let value = m[1].trim();
  const rest = body.slice(m.index + m[0].length).split('\n').slice(1);
  for (const line of rest) {
    if (/^\s{12,}\S/.test(line) && !line.includes('..')) value += ' ' + line.trim();
    else break;
  }
  return value.replace(/\s+/g, ' ').replace(/\.\s*$/, '').trim() || undefined;
}

export function parseSurfZoneForecast(text: string): Record<string, ZoneSurf> {
  const zones: Record<string, ZoneSurf> = {};
  const blocks = text.replace(/\r/g, '').split(/^\$\$\s*$/m);
  for (const block of blocks) {
    const ugc = block.match(/^([A-Z]{2}Z\d{3}[-0-9>]*-)\s*$/m);
    if (!ugc) continue;
    const ids = expandUgc(ugc[1]);
    if (!ids.length) continue;
    const afterUgc = block.slice((ugc.index ?? 0) + ugc[0].length).split('\n').map((l) => l.trim()).filter(Boolean);
    const zoneName = (afterUgc[0] ?? '').replace(/-$/, '').trim();

    const forecastPart = block.split(/^&&\s*$/m)[0];
    const headings = [...forecastPart.matchAll(/^\.([A-Z][A-Z ]*?)\.\.\.\s*$/gm)];
    const periods: SurfPeriod[] = headings.map((h, i) => {
      const start = (h.index ?? 0) + h[0].length;
      const end = i + 1 < headings.length ? headings[i + 1].index ?? forecastPart.length : forecastPart.length;
      const body = forecastPart.slice(start, end);
      return {
        name: h[1].trim(),
        ripRisk: normalizeRipRisk(readField(body, 'Rip Current Risk')),
        surf: readField(body, 'Surf Height'),
        uv: readField(body, 'UV Index'),
        waterTemp: readField(body, 'Water Temperature'),
        weather: readField(body, 'Weather'),
        winds: readField(body, 'Winds'),
      };
    });

    for (const id of ids) zones[id] = { zoneId: id, zoneName, periods };
  }
  return zones;
}

/** The period that describes today's daylight hours, and the next full day after it. */
export function pickPeriods(zone: ZoneSurf | undefined): { today?: SurfPeriod; tomorrow?: SurfPeriod } {
  if (!zone || !zone.periods.length) return {};
  const isNight = (p: SurfPeriod) => /TONIGHT|OVERNIGHT|EVENING/.test(p.name);
  const today = zone.periods.find((p) => /TODAY|THIS AFTERNOON|THIS MORNING/.test(p.name));
  const startIdx = today ? zone.periods.indexOf(today) + 1 : 0;
  const tomorrow = zone.periods.slice(startIdx).find((p) => !isNight(p));
  return { today, tomorrow };
}

async function getJson<T>(url: string, signal?: AbortSignal): Promise<T> {
  const res = await fetch(url, { headers: { Accept: 'application/geo+json, application/ld+json' }, signal });
  if (!res.ok) throw new Error(`${url} answered ${res.status}`);
  return res.json() as Promise<T>;
}

interface ProductList {
  '@graph': { '@id': string; issuanceTime: string }[];
}

interface Product {
  issuanceTime: string;
  productText: string;
}

export async function fetchSurfForecast(signal?: AbortSignal): Promise<SurfForecast> {
  const list = await getJson<ProductList>(`${NWS}/products/types/SRF/locations/MFL`, signal);
  const latest = [...list['@graph']].sort((a, b) => b.issuanceTime.localeCompare(a.issuanceTime))[0];
  if (!latest) throw new Error('No surf zone forecast published');
  const product = await getJson<Product>(latest['@id'], signal);
  return { issued: product.issuanceTime, zones: parseSurfZoneForecast(product.productText) };
}

interface AlertCollection {
  features: {
    properties: { event: string; headline: string | null; affectedZones: string[]; ends: string | null; expires: string | null };
  }[];
}

export async function fetchAlerts(zoneIds: string[], signal?: AbortSignal): Promise<NwsAlert[]> {
  const data = await getJson<AlertCollection>(`${NWS}/alerts/active?zone=${zoneIds.join(',')}`, signal);
  return data.features.map(({ properties: p }) => ({
    event: p.event,
    headline: p.headline ?? p.event,
    zones: p.affectedZones.map((z) => z.split('/').pop() ?? z),
    ends: p.ends ?? p.expires,
  }));
}
