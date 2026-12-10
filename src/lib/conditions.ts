import { BEACHES, type Beach } from '../data/beaches';
import { pickPeriods, type NwsAlert, type RipRisk, type SurfForecast } from '../data/nws';
import type { BeachWeather, HourPoint } from '../data/openMeteo';
import { localHours, type LocalNow } from './time';
import {
  bestWindow,
  decide,
  estimateFlag,
  hourLabel,
  type FlagColor,
  type HourVerdict,
  type SeaweedLevel,
  type VerdictInput,
  type VerdictResult,
  type WaterQuality,
  type Window,
} from './verdict';

export type Source = 'live' | 'estimated' | 'sample' | 'demo';
export type DemoKind = 'go' | 'maybe' | 'skip';

export interface Signal<T> {
  value: T;
  source: Source;
  /** Where the value came from, in a few words. */
  from: string;
  /** When the source last updated, already formatted, if known. */
  updated?: string;
}

/** What the headline verdict describes: the current hour, the rest of today before sunrise, or tomorrow after sunset. */
export type Horizon = 'now' | 'today' | 'tomorrow';

export interface BeachConditions {
  beachId: string;
  horizon: Horizon;
  result: VerdictResult;
  flag: Signal<FlagColor | null>;
  purple: Signal<boolean>;
  rip: Signal<RipRisk | null>;
  seaweed: Signal<SeaweedLevel | null>;
  water: Signal<WaterQuality | null>;
  uv: Signal<number | null>;
  hours: HourVerdict[];
  window: Window | null;
  surf?: string;
  weather?: string;
  waterTempF: number | null;
  airTempF: number | null;
  windMph: number | null;
  windDir: number | null;
  sunset?: string;
  alerts: NwsAlert[];
}

export interface Conditions {
  kind: 'live' | 'demo';
  demo?: DemoKind;
  builtAt: number;
  fetchedAt: number | null;
  nwsIssued: string | null;
  beaches: Record<string, BeachConditions>;
  problems: string[];
}

export interface RawLive {
  savedAt: number;
  surf?: SurfForecast;
  alerts?: NwsAlert[];
  weather?: Record<string, BeachWeather>;
  problems: string[];
}

// Placeholders until there is a public feed. Shown with a SAMPLE tag everywhere they appear.
const SAMPLE_SEAWEED: SeaweedLevel = 'Light';
const SAMPLE_WATER: WaterQuality = 'Good';

/** Hours where at least half the hour is daylight. */
function daylightHours(points: HourPoint[], date: string, sunrise?: string, sunset?: string): HourPoint[] {
  const rise = sunrise ? localHours(sunrise) : 7;
  const set = sunset ? localHours(sunset) : 18.5;
  return points.filter((p) => {
    if (p.time.slice(0, 10) !== date) return false;
    const mid = Number(p.time.slice(11, 13)) + 0.5;
    return mid >= rise && mid <= set;
  });
}

function toHourVerdicts(points: HourPoint[], base: VerdictInput): HourVerdict[] {
  return points.map((p) => {
    const hour = Number(p.time.slice(11, 13));
    return { hour, label: hourLabel(hour), uv: p.uv, wavesFt: p.wavesFt, verdict: decide({ ...base, uv: p.uv }).verdict };
  });
}

function minUv(hours: HourVerdict[]): number | null {
  const vals = hours.map((h) => h.uv).filter((v): v is number => v != null);
  return vals.length ? Math.min(...vals) : null;
}

export function buildLive(raw: RawLive, now: LocalNow, issuedLabel: (iso: string) => string): Conditions {
  const beaches: Record<string, BeachConditions> = {};
  for (const beach of BEACHES) beaches[beach.id] = buildLiveBeach(beach, raw, now, issuedLabel);
  return {
    kind: 'live',
    builtAt: now.ms,
    fetchedAt: raw.savedAt || null,
    nwsIssued: raw.surf?.issued ?? null,
    beaches,
    problems: raw.problems,
  };
}

function buildLiveBeach(beach: Beach, raw: RawLive, now: LocalNow, issuedLabel: (iso: string) => string): BeachConditions {
  const w = raw.weather?.[beach.id];
  const zone = raw.surf?.zones[beach.zone];
  const { today, tomorrow } = pickPeriods(zone);
  const todayDay = w?.days.find((d) => d.date === now.date);
  const nextDay = w?.days.find((d) => d.date > now.date);

  let horizon: Horizon = 'now';
  if (todayDay) {
    if (now.hours < localHours(todayDay.sunrise)) horizon = 'today';
    else if (now.hours >= localHours(todayDay.sunset) - 0.5) horizon = 'tomorrow';
  }
  const period = horizon === 'tomorrow' ? tomorrow : today ?? zone?.periods[0];
  const day = horizon === 'tomorrow' ? nextDay : todayDay;

  const alerts = (raw.alerts ?? []).filter((a) => a.zones.includes(beach.zone));
  let ripRisk: RipRisk | null = period?.ripRisk ?? null;
  // An active Rip Current Statement is newer information than the morning forecast.
  if (horizon !== 'tomorrow' && alerts.some((a) => /rip current/i.test(a.event))) ripRisk = 'High';

  const nwsUpdated = raw.surf ? issuedLabel(raw.surf.issued) : undefined;
  const base: VerdictInput = {
    flag: estimateFlag(ripRisk),
    flagIsReported: false,
    purple: false,
    ripRisk,
    seaweed: SAMPLE_SEAWEED,
    water: SAMPLE_WATER,
    uv: null,
  };

  const points = w && day ? daylightHours(w.hours, day.date, day.sunrise, day.sunset) : [];
  const hours = toHourVerdicts(points, base);
  const window = bestWindow(hours);
  const uvForVerdict = horizon === 'now' ? w?.current.uv ?? null : minUv(hours);
  const result = decide({ ...base, uv: uvForVerdict });

  return {
    beachId: beach.id,
    horizon,
    result,
    flag: { value: base.flag, source: 'estimated', from: 'Estimated from NWS rip risk' },
    purple: { value: false, source: 'sample', from: 'No public feed yet' },
    rip: { value: ripRisk, source: 'live', from: 'NWS Miami surf zone forecast', updated: nwsUpdated },
    seaweed: { value: SAMPLE_SEAWEED, source: 'sample', from: 'Sample until a feed is connected' },
    water: { value: SAMPLE_WATER, source: 'sample', from: 'Sample until a feed is connected' },
    uv: {
      value: horizon === 'now' ? w?.current.uv ?? null : day?.uvMax ?? null,
      source: 'live',
      from: 'Open-Meteo',
    },
    hours,
    window,
    surf: period?.surf,
    weather: period?.weather,
    waterTempF: w?.current.waterTempF ?? null,
    airTempF: w?.current.airTempF ?? null,
    windMph: w?.current.windMph ?? null,
    windDir: w?.current.windDir ?? null,
    sunset: day?.sunset,
    alerts,
  };
}

// ---------- Demo states, so anyone can see Go, Maybe and Skip whatever today's weather ----------

interface DemoBeach {
  flag: FlagColor;
  purple?: boolean;
  rip: RipRisk;
  seaweed: SeaweedLevel;
  water: WaterQuality;
  uvPeak: number;
}

const DEMO_HOME: Record<DemoKind, DemoBeach> = {
  go: { flag: 'yellow', rip: 'Moderate', seaweed: 'Light', water: 'Good', uvPeak: 9 },
  maybe: { flag: 'yellow', purple: true, rip: 'Moderate', seaweed: 'Heavy', water: 'Good', uvPeak: 9 },
  skip: { flag: 'red', rip: 'High', seaweed: 'Moderate', water: 'Good', uvPeak: 9 },
};

const DEMO_OTHERS: Record<string, DemoBeach> = {
  delray: { flag: 'green', rip: 'Low', seaweed: 'None', water: 'Good', uvPeak: 8 },
  deerfield: { flag: 'yellow', rip: 'Moderate', seaweed: 'Heavy', water: 'Good', uvPeak: 8 },
  pompano: { flag: 'green', rip: 'Low', seaweed: 'Light', water: 'Good', uvPeak: 8 },
  lbts: { flag: 'yellow', rip: 'Moderate', seaweed: 'Light', water: 'Good', uvPeak: 9 },
  ftl: { flag: 'red', rip: 'High', seaweed: 'Light', water: 'Good', uvPeak: 9 },
  hollywood: { flag: 'yellow', purple: true, rip: 'Moderate', seaweed: 'Light', water: 'Good', uvPeak: 9 },
  miami: { flag: 'yellow', rip: 'Moderate', seaweed: 'Light', water: 'Advisory', uvPeak: 9 },
};

function demoUv(hour: number, peak: number): number {
  // A bell curve around 1 PM.
  const x = (hour + 0.5 - 13) / 3.2;
  return Math.max(0, Math.round(peak * Math.exp(-x * x) * 10) / 10);
}

export function buildDemo(kind: DemoKind, homeId: string, now: LocalNow): Conditions {
  const beaches: Record<string, BeachConditions> = {};
  for (const beach of BEACHES) {
    const d = beach.id === homeId ? DEMO_HOME[kind] : DEMO_OTHERS[beach.id];
    const base: VerdictInput = {
      flag: d.flag,
      flagIsReported: true,
      purple: !!d.purple,
      ripRisk: d.rip,
      seaweed: d.seaweed,
      water: d.water,
      uv: null,
    };
    const hours: HourVerdict[] = [];
    for (let h = 7; h <= 17; h++) {
      const uv = demoUv(h, d.uvPeak);
      hours.push({ hour: h, label: hourLabel(h), uv, wavesFt: 1.5 + Math.sin(h / 3) * 0.4, verdict: decide({ ...base, uv }).verdict });
    }
    // Demo always shows the morning, so the hero reads "Right now" at 8:40 AM.
    const uvNow = demoUv(8, d.uvPeak);
    beaches[beach.id] = {
      beachId: beach.id,
      horizon: 'now',
      result: decide({ ...base, uv: uvNow }),
      flag: { value: d.flag, source: 'demo', from: 'Lifeguard tower', updated: '8:15 AM' },
      purple: { value: !!d.purple, source: 'demo', from: 'Lifeguard tower', updated: '8:15 AM' },
      rip: { value: d.rip, source: 'demo', from: 'NWS Miami surf zone forecast', updated: '6:00 AM' },
      seaweed: { value: d.seaweed, source: 'demo', from: 'USF Sargassum Watch + reports', updated: 'Yesterday' },
      water: { value: d.water, source: 'demo', from: 'Florida Healthy Beaches sample', updated: 'Tue' },
      uv: { value: uvNow, source: 'demo', from: 'Open-Meteo' },
      hours,
      window: bestWindow(hours),
      surf: d.rip === 'High' ? '3 to 5 feet' : d.rip === 'Moderate' ? '2 to 3 feet' : '1 foot or less',
      weather: 'Sunny',
      waterTempF: 76,
      airTempF: 78,
      windMph: 9,
      windDir: 110,
      sunset: `${now.date}T18:12`,
      alerts: [],
    };
  }
  return { kind: 'demo', demo: kind, builtAt: now.ms, fetchedAt: null, nwsIssued: null, beaches, problems: [] };
}
