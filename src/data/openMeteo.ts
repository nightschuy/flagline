// Open-Meteo weather and marine forecasts (free, no key): https://open-meteo.com/en/docs
import type { Beach } from './beaches';

export interface HourPoint {
  /** Local time in America/New_York, "YYYY-MM-DDTHH:MM". */
  time: string;
  uv: number | null;
  airTempF: number | null;
  rainChance: number | null;
  wavesFt: number | null;
}

export interface BeachWeather {
  hours: HourPoint[];
  current: {
    time: string;
    uv: number | null;
    airTempF: number | null;
    windMph: number | null;
    windDir: number | null;
    weatherCode: number | null;
    wavesFt: number | null;
    waterTempF: number | null;
  };
  days: { date: string; sunrise: string; sunset: string; uvMax: number | null }[];
}

const TZ = 'America/New_York';

interface ForecastResponse {
  current: { time: string; uv_index: number; temperature_2m: number; wind_speed_10m: number; wind_direction_10m: number; weather_code: number };
  hourly: { time: string[]; uv_index: (number | null)[]; temperature_2m: (number | null)[]; precipitation_probability: (number | null)[] };
  daily: { time: string[]; sunrise: string[]; sunset: string[]; uv_index_max: (number | null)[] };
}

interface MarineResponse {
  current: { time: string; wave_height: number | null; sea_surface_temperature: number | null };
  hourly: { time: string[]; wave_height: (number | null)[] };
}

function asArray<T>(data: T | T[]): T[] {
  return Array.isArray(data) ? data : [data];
}

async function getJson<T>(url: string, signal?: AbortSignal): Promise<T> {
  const res = await fetch(url, { signal });
  if (!res.ok) throw new Error(`Open-Meteo answered ${res.status}`);
  return res.json() as Promise<T>;
}

/** One request per API for every beach (Open-Meteo accepts comma-separated coordinates). */
export async function fetchBeachWeather(beaches: Beach[], signal?: AbortSignal): Promise<Record<string, BeachWeather>> {
  const lats = beaches.map((b) => b.lat.toFixed(4)).join(',');
  const lons = beaches.map((b) => b.lon.toFixed(4)).join(',');
  const marineLons = beaches.map((b) => b.marineLon.toFixed(4)).join(',');

  const forecastUrl =
    `https://api.open-meteo.com/v1/forecast?latitude=${lats}&longitude=${lons}` +
    `&current=uv_index,temperature_2m,wind_speed_10m,wind_direction_10m,weather_code` +
    `&hourly=uv_index,temperature_2m,precipitation_probability` +
    `&daily=uv_index_max,sunrise,sunset&temperature_unit=fahrenheit&wind_speed_unit=mph` +
    `&timezone=${encodeURIComponent(TZ)}&forecast_days=2`;
  const marineUrl =
    `https://marine-api.open-meteo.com/v1/marine?latitude=${lats}&longitude=${marineLons}` +
    `&current=wave_height,sea_surface_temperature&hourly=wave_height` +
    `&length_unit=imperial&temperature_unit=fahrenheit&cell_selection=sea` +
    `&timezone=${encodeURIComponent(TZ)}&forecast_days=2`;

  const [forecastRes, marineRes] = await Promise.allSettled([
    getJson<ForecastResponse | ForecastResponse[]>(forecastUrl, signal),
    getJson<MarineResponse | MarineResponse[]>(marineUrl, signal),
  ]);
  if (forecastRes.status === 'rejected') throw forecastRes.reason;
  const forecasts = asArray(forecastRes.value);
  const marines = marineRes.status === 'fulfilled' ? asArray(marineRes.value) : [];

  const out: Record<string, BeachWeather> = {};
  beaches.forEach((beach, i) => {
    const f = forecasts[i];
    const m = marines[i];
    if (!f) return;
    const waveByTime = new Map<string, number | null>();
    m?.hourly.time.forEach((t, j) => waveByTime.set(t, m.hourly.wave_height[j] ?? null));
    out[beach.id] = {
      hours: f.hourly.time.map((t, j) => ({
        time: t,
        uv: f.hourly.uv_index[j] ?? null,
        airTempF: f.hourly.temperature_2m[j] ?? null,
        rainChance: f.hourly.precipitation_probability[j] ?? null,
        wavesFt: waveByTime.get(t) ?? null,
      })),
      current: {
        time: f.current.time,
        uv: f.current.uv_index ?? null,
        airTempF: f.current.temperature_2m ?? null,
        windMph: f.current.wind_speed_10m ?? null,
        windDir: f.current.wind_direction_10m ?? null,
        weatherCode: f.current.weather_code ?? null,
        wavesFt: m?.current.wave_height ?? null,
        waterTempF: m?.current.sea_surface_temperature ?? null,
      },
      days: f.daily.time.map((d, j) => ({
        date: d,
        sunrise: f.daily.sunrise[j],
        sunset: f.daily.sunset[j],
        uvMax: f.daily.uv_index_max[j] ?? null,
      })),
    };
  });
  return out;
}
