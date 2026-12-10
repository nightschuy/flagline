export const TZ = 'America/New_York';

export interface LocalNow {
  /** "YYYY-MM-DD" in Miami time. */
  date: string;
  /** Hours since local midnight, with minutes as a fraction (10:30 → 10.5). */
  hours: number;
  /** "YYYY-MM-DDTHH:MM" in Miami time, comparable with Open-Meteo's local timestamps. */
  iso: string;
  ms: number;
}

const partsFmt = new Intl.DateTimeFormat('en-US', {
  timeZone: TZ,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
});

export function localNow(date = new Date()): LocalNow {
  const p = Object.fromEntries(partsFmt.formatToParts(date).map((x) => [x.type, x.value]));
  const iso = `${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}`;
  return { date: iso.slice(0, 10), hours: Number(p.hour) + Number(p.minute) / 60, iso, ms: date.getTime() };
}

/** "2026-12-10T06:57" → 6.95 */
export function localHours(localIso: string): number {
  const [h, m] = localIso.slice(11, 16).split(':').map(Number);
  return h + m / 60;
}

/** "2026-12-10T17:29" → "5:29 PM" */
export function clockFromLocal(localIso: string): string {
  const [h, m] = localIso.slice(11, 16).split(':').map(Number);
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}:${String(m).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`;
}

/** A real instant (with offset) shown as Miami clock time, e.g. "3:26 AM". */
export function clockFromInstant(instant: string | number | Date): string {
  return new Intl.DateTimeFormat('en-US', { timeZone: TZ, hour: 'numeric', minute: '2-digit' }).format(new Date(instant));
}

/** "Thu, Dec 10 · 10:42 AM" */
export function headerStamp(date = new Date()): string {
  const day = new Intl.DateTimeFormat('en-US', { timeZone: TZ, weekday: 'short', month: 'short', day: 'numeric' }).format(date);
  return `${day} · ${clockFromInstant(date)}`;
}

/** "Mon, 9:02 AM" or "Today, 9:02 AM" */
export function relativeStamp(ms: number, now = Date.now()): string {
  const today = localNow(new Date(now)).date;
  const that = localNow(new Date(ms)).date;
  const prefix =
    that === today
      ? 'Today'
      : new Intl.DateTimeFormat('en-US', { timeZone: TZ, weekday: 'short' }).format(new Date(ms));
  return `${prefix}, ${clockFromInstant(ms)}`;
}

export function compassPoint(deg: number | null): string {
  if (deg == null) return '';
  const points = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
  return points[Math.round(((deg % 360) + 360) % 360 / 45) % 8];
}
