import type { RipRisk } from '../data/nws';

export type Verdict = 'go' | 'maybe' | 'skip';
export type FlagColor = 'green' | 'yellow' | 'red' | 'double-red';
export type SeaweedLevel = 'None' | 'Light' | 'Moderate' | 'Heavy';
export type WaterQuality = 'Good' | 'Moderate' | 'Poor' | 'Advisory';

export interface VerdictInput {
  flag: FlagColor | null;
  /** Only a flag someone actually saw can force a Skip. An estimated flag is shown, never scored. */
  flagIsReported: boolean;
  purple: boolean;
  ripRisk: RipRisk | null;
  seaweed: SeaweedLevel | null;
  water: WaterQuality | null;
  uv: number | null;
}

export interface Reason {
  key: 'flag' | 'water' | 'rip' | 'purple' | 'seaweed' | 'uv';
  level: Verdict;
  text: string;
}

export interface VerdictResult {
  verdict: Verdict;
  reasons: Reason[];
  summary: string;
}

export const UV_MAYBE = 8;

export const VERDICT_WORD: Record<Verdict, string> = { go: 'Go', maybe: 'Maybe', skip: 'Skip' };

/**
 * Flagline's rules. Skip is checked first, then Maybe; if neither applies, the answer is Go.
 * Skip: a red or double red flag, or a water-quality advisory.
 * Maybe: high rip current risk, a purple flag, heavy seaweed, or UV of 8 or more.
 */
export function decide(input: VerdictInput): VerdictResult {
  const reasons: Reason[] = [];
  const { flag, flagIsReported, purple, ripRisk, seaweed, water, uv } = input;

  if (flagIsReported && flag === 'double-red') reasons.push({ key: 'flag', level: 'skip', text: 'Double red flag: the water is closed.' });
  else if (flagIsReported && flag === 'red') reasons.push({ key: 'flag', level: 'skip', text: 'Red flag is up. Stay out of the water.' });
  if (water === 'Advisory') reasons.push({ key: 'water', level: 'skip', text: 'Water-quality advisory in effect. Skip the swim.' });

  if (ripRisk === 'High') reasons.push({ key: 'rip', level: 'maybe', text: 'Rip currents are likely. Fine for the sand, not the water.' });
  if (purple) reasons.push({ key: 'purple', level: 'maybe', text: "Purple flag: man o' war or jellyfish around." });
  if (seaweed === 'Heavy') reasons.push({ key: 'seaweed', level: 'maybe', text: 'Heavy seaweed on the sand.' });
  if (uv != null && uv >= UV_MAYBE) reasons.push({ key: 'uv', level: 'maybe', text: `UV is ${Math.round(uv)}. Shade and sunscreen if you go.` });

  const verdict: Verdict = reasons.some((r) => r.level === 'skip') ? 'skip' : reasons.length ? 'maybe' : 'go';
  const summary = verdict === 'go' ? goSummary(input) : reasons.filter((r) => r.level === verdict).slice(0, 2).map((r) => r.text).join(' ');
  return { verdict, reasons, summary };
}

function goSummary({ flag, ripRisk, seaweed, water }: VerdictInput): string {
  const good: string[] = [];
  if (water === 'Good') good.push('clean water');
  if (seaweed === 'None') good.push('no seaweed');
  else if (seaweed === 'Light') good.push('light seaweed');
  const lead = good.length ? capitalize(good.join(', ')) + '. ' : '';
  if (flag === 'yellow' || ripRisk === 'Moderate') return `${lead}Moderate rip risk, so swim near a lifeguard tower.`;
  return `${lead}Calm conditions. Swim near a lifeguard, like always.`;
}

function capitalize(s: string) {
  return s.charAt(0).toUpperCase() + s.slice(1);
}

/** Lifeguards usually fly flags that match the surf; until there is a public flag feed we show the likely one. */
export function estimateFlag(ripRisk: RipRisk | null): FlagColor | null {
  if (ripRisk === 'High') return 'red';
  if (ripRisk === 'Moderate') return 'yellow';
  if (ripRisk === 'Low') return 'green';
  return null;
}

export interface HourVerdict {
  hour: number;
  label: string;
  uv: number | null;
  wavesFt: number | null;
  verdict: Verdict;
}

export interface Window {
  verdict: Verdict;
  startHour: number;
  endHour: number; // exclusive
  label: string;
}

export function hourLabel(h: number, withSuffix = true): string {
  const h12 = h % 12 === 0 ? 12 : h % 12;
  if (!withSuffix) return String(h12);
  return `${h12} ${h < 12 || h === 24 ? 'AM' : 'PM'}`;
}

export function windowLabel(startHour: number, endHour: number): string {
  const suffix = (h: number) => (h < 12 || h === 24 ? 'AM' : 'PM');
  return suffix(startHour) === suffix(endHour)
    ? `${hourLabel(startHour, false)} – ${hourLabel(endHour)}`
    : `${hourLabel(startHour)} – ${hourLabel(endHour)}`;
}

/** Longest run of the best verdict available across the given hours. */
export function bestWindow(hours: HourVerdict[]): Window | null {
  const order: Verdict[] = ['go', 'maybe', 'skip'];
  for (const target of order) {
    let best: [number, number] | null = null;
    let runStart = -1;
    hours.forEach((h, i) => {
      const inRun = h.verdict === target;
      if (inRun && runStart < 0) runStart = i;
      const runEnds = !inRun || i === hours.length - 1;
      if (runStart >= 0 && runEnds) {
        const endIdx = inRun ? i : i - 1;
        if (!best || endIdx - runStart > best[1] - best[0]) best = [runStart, endIdx];
        runStart = -1;
      }
    });
    if (best) {
      const [a, b] = best as [number, number];
      const startHour = hours[a].hour;
      const endHour = hours[b].hour + 1;
      return { verdict: target, startHour, endHour, label: windowLabel(startHour, endHour) };
    }
  }
  return null;
}
