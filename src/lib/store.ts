import { useCallback, useEffect, useState } from 'react';

// Small localStorage helpers. Storage can be missing or full (private mode), so every call is guarded.

export function readStored<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw == null ? fallback : (JSON.parse(raw) as T);
  } catch {
    return fallback;
  }
}

export function writeStored<T>(key: string, value: T): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* storage unavailable: keep working in memory */
  }
}

export function useStored<T>(key: string, fallback: T): [T, (next: T | ((prev: T) => T)) => void] {
  const [value, setValue] = useState<T>(() => readStored(key, fallback));
  useEffect(() => writeStored(key, value), [key, value]);
  const set = useCallback((next: T | ((prev: T) => T)) => setValue(next), []);
  return [value, set];
}

export const KEYS = {
  home: 'flagline.home',
  saved: 'flagline.saved',
  alerts: 'flagline.alerts',
  raw: 'flagline.raw.v1',
  lastSeen: 'flagline.lastSeen',
  changes: 'flagline.changes',
} as const;
