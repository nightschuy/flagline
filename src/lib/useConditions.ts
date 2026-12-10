import { useCallback, useEffect, useRef, useState } from 'react';
import { BEACHES } from '../data/beaches';
import { fetchAlerts, fetchSurfForecast } from '../data/nws';
import { fetchBeachWeather } from '../data/openMeteo';
import { buildDemo, buildLive, type Conditions, type DemoKind, type RawLive } from './conditions';
import { KEYS, readStored, writeStored } from './store';
import { clockFromInstant, localNow } from './time';
import type { Verdict } from './verdict';

const REFRESH_MS = 10 * 60 * 1000;
const ZONES = [...new Set(BEACHES.map((b) => b.zone))];

async function fetchRaw(previous: RawLive | null): Promise<RawLive> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 15000);
  const [surf, alerts, weather] = await Promise.allSettled([
    fetchSurfForecast(controller.signal),
    fetchAlerts(ZONES, controller.signal),
    fetchBeachWeather(BEACHES, controller.signal),
  ]);
  clearTimeout(timer);
  const problems: string[] = [];
  if (surf.status === 'rejected') problems.push('NWS surf forecast');
  if (weather.status === 'rejected') problems.push('Open-Meteo forecast');
  return {
    savedAt: Date.now(),
    surf: surf.status === 'fulfilled' ? surf.value : previous?.surf,
    alerts: alerts.status === 'fulfilled' ? alerts.value : previous?.alerts,
    weather: weather.status === 'fulfilled' ? weather.value : previous?.weather,
    problems,
  };
}

interface Change {
  beachId: string;
  from: Verdict;
  to: Verdict;
  at: number;
}

/** Records verdict changes at saved beaches between visits, for the Alerts screen. */
function trackChanges(conditions: Conditions, saved: string[]) {
  const lastSeen = readStored<Record<string, Verdict>>(KEYS.lastSeen, {});
  const changes = readStored<Change[]>(KEYS.changes, []);
  for (const id of saved) {
    const now = conditions.beaches[id]?.result.verdict;
    if (!now) continue;
    if (lastSeen[id] && lastSeen[id] !== now) changes.unshift({ beachId: id, from: lastSeen[id], to: now, at: Date.now() });
    lastSeen[id] = now;
  }
  writeStored(KEYS.lastSeen, lastSeen);
  writeStored(KEYS.changes, changes.slice(0, 6));
}

export function useConditions(demo: DemoKind | null, homeId: string, saved: string[]) {
  const [raw, setRaw] = useState<RawLive | null>(() => readStored<RawLive | null>(KEYS.raw, null));
  const [loading, setLoading] = useState(false);
  const [tick, setTick] = useState(0);
  const inFlight = useRef(false);

  const refresh = useCallback(async () => {
    if (inFlight.current) return;
    inFlight.current = true;
    setLoading(true);
    try {
      const next = await fetchRaw(readStored<RawLive | null>(KEYS.raw, null));
      setRaw(next);
      if (next.surf || next.weather) writeStored(KEYS.raw, next);
    } finally {
      inFlight.current = false;
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (demo) return;
    const age = raw ? Date.now() - raw.savedAt : Infinity;
    if (age > 60 * 1000) refresh();
    const interval = setInterval(refresh, REFRESH_MS);
    const onVisible = () => {
      const stored = readStored<RawLive | null>(KEYS.raw, null);
      if (document.visibilityState === 'visible' && (!stored || Date.now() - stored.savedAt > REFRESH_MS)) refresh();
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      clearInterval(interval);
      document.removeEventListener('visibilitychange', onVisible);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [demo, refresh]);

  // Re-evaluate once a minute so "right now" stays right as the day moves on.
  useEffect(() => {
    const t = setInterval(() => setTick((n) => n + 1), 60 * 1000);
    return () => clearInterval(t);
  }, []);

  const now = localNow();
  let conditions: Conditions | null = null;
  let fallback = false;
  if (demo) conditions = buildDemo(demo, homeId, now);
  else if (raw && (raw.surf || raw.weather)) conditions = buildLive(raw, now, clockFromInstant);
  else if (raw && !loading) {
    // Nothing live loaded and nothing cached: show the demo rather than an empty app.
    conditions = buildDemo('go', homeId, now);
    fallback = true;
  }

  const savedKey = saved.join(',');
  useEffect(() => {
    if (conditions?.kind === 'live') trackChanges(conditions, saved);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [conditions?.fetchedAt, savedKey]);

  void tick;
  return { conditions, loading, refresh, fallback };
}
