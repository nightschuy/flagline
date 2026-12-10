import { describe, expect, it } from 'vitest';
import { bestWindow, decide, estimateFlag, windowLabel, type HourVerdict, type VerdictInput } from './verdict';

const calm: VerdictInput = { flag: 'green', flagIsReported: true, purple: false, ripRisk: 'Low', seaweed: 'Light', water: 'Good', uv: 4 };

describe('decide', () => {
  it('says Go when nothing is off', () => {
    const r = decide(calm);
    expect(r.verdict).toBe('go');
    expect(r.summary).toBe('Clean water, light seaweed. Calm conditions. Swim near a lifeguard, like always.');
  });

  it('keeps a yellow flag at Go, with a nudge toward the tower', () => {
    const r = decide({ ...calm, flag: 'yellow', ripRisk: 'Moderate' });
    expect(r.verdict).toBe('go');
    expect(r.summary).toContain('swim near a lifeguard tower');
  });

  it.each([
    ['high rip risk', { ripRisk: 'High' as const }],
    ['a purple flag', { purple: true }],
    ['heavy seaweed', { seaweed: 'Heavy' as const }],
    ['UV of 8', { uv: 8 }],
  ])('says Maybe for %s', (_, patch) => {
    expect(decide({ ...calm, ...patch }).verdict).toBe('maybe');
  });

  it.each([
    ['a reported red flag', { flag: 'red' as const }],
    ['a double red flag', { flag: 'double-red' as const }],
    ['a water-quality advisory', { water: 'Advisory' as const }],
  ])('says Skip for %s', (_, patch) => {
    expect(decide({ ...calm, ...patch }).verdict).toBe('skip');
  });

  it('checks Skip before Maybe', () => {
    const r = decide({ ...calm, flag: 'red', uv: 10, seaweed: 'Heavy' });
    expect(r.verdict).toBe('skip');
    expect(r.summary).toBe('Red flag is up. Stay out of the water.');
  });

  it('never lets an estimated flag force a Skip', () => {
    const r = decide({ ...calm, flag: estimateFlag('High'), flagIsReported: false, ripRisk: 'High' });
    expect(r.verdict).toBe('maybe');
  });
});

describe('bestWindow', () => {
  const hours = (vs: HourVerdict['verdict'][], start = 7): HourVerdict[] =>
    vs.map((verdict, i) => ({ hour: start + i, label: '', uv: null, wavesFt: null, verdict }));

  it('finds the longest Go run', () => {
    const w = bestWindow(hours(['go', 'go', 'go', 'go', 'maybe', 'maybe', 'go', 'go']));
    expect(w).toMatchObject({ verdict: 'go', startHour: 7, endHour: 11, label: '7 – 11 AM' });
  });

  it('falls back to Maybe when no hour is a Go', () => {
    expect(bestWindow(hours(['maybe', 'maybe', 'skip']))?.verdict).toBe('maybe');
  });

  it('handles a run that reaches the last hour', () => {
    expect(bestWindow(hours(['maybe', 'go', 'go'], 15))).toMatchObject({ startHour: 16, endHour: 18, label: '4 – 6 PM' });
  });
});

describe('windowLabel', () => {
  it('only repeats AM/PM when the window crosses noon', () => {
    expect(windowLabel(7, 11)).toBe('7 – 11 AM');
    expect(windowLabel(10, 13)).toBe('10 AM – 1 PM');
    expect(windowLabel(13, 17)).toBe('1 – 5 PM');
    expect(windowLabel(11, 12)).toBe('11 AM – 12 PM');
  });
});
