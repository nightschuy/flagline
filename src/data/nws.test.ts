import { describe, expect, it } from 'vitest';
import srf from './__fixtures__/srf-mfl.txt?raw';
import { expandUgc, normalizeRipRisk, parseSurfZoneForecast, pickPeriods } from './nws';

describe('expandUgc', () => {
  it('reads single, listed and ranged zones', () => {
    expect(expandUgc('FLZ172-102200-')).toEqual(['FLZ172']);
    expect(expandUgc('FLZ172-173-102200-')).toEqual(['FLZ172', 'FLZ173']);
    expect(expandUgc('FLZ168>170-173-102200-')).toEqual(['FLZ168', 'FLZ169', 'FLZ170', 'FLZ173']);
  });
});

describe('normalizeRipRisk', () => {
  it('maps NWS wording to three levels, taking the higher of a range', () => {
    expect(normalizeRipRisk('Moderate.')).toBe('Moderate');
    expect(normalizeRipRisk('Moderate to high')).toBe('High');
    expect(normalizeRipRisk('Low')).toBe('Low');
    expect(normalizeRipRisk('')).toBeNull();
  });
});

describe('parseSurfZoneForecast (real NWS Miami product, Dec 10 2026)', () => {
  const zones = parseSurfZoneForecast(srf);

  it('finds every coastal zone', () => {
    expect(Object.keys(zones)).toEqual(['FLZ168', 'FLZ172', 'FLZ173', 'FLZ069']);
    expect(zones.FLZ172.zoneName).toBe('Coastal Broward');
  });

  it('reads each period of Coastal Broward', () => {
    const broward = zones.FLZ172;
    expect(broward.periods.map((p) => p.name)).toEqual(['TODAY', 'FRIDAY']);
    expect(broward.periods[0]).toMatchObject({
      ripRisk: 'Moderate',
      surf: '1 foot or less',
      uv: 'High',
      waterTemp: 'In the lower 80s',
      weather: 'Sunny. A slight chance of showers',
      winds: 'Southwest winds 10 to 15 mph',
    });
    expect(broward.periods[1].ripRisk).toBe('Low');
  });

  it('joins wrapped lines', () => {
    expect(zones.FLZ069.periods[0].weather).toBe('Sunny until 5 PM, then partly sunny. A slight chance of showers');
    expect(zones.FLZ069.periods[1].ripRisk).toBe('High');
  });

  it('picks today and the next full day', () => {
    const { today, tomorrow } = pickPeriods(zones.FLZ172);
    expect(today?.name).toBe('TODAY');
    expect(tomorrow?.name).toBe('FRIDAY');
  });

  it('skips a night period when looking for tomorrow', () => {
    const { tomorrow } = pickPeriods({
      zoneId: 'X',
      zoneName: 'X',
      periods: [
        { name: 'THIS AFTERNOON', ripRisk: 'Low' },
        { name: 'TONIGHT', ripRisk: 'Moderate' },
        { name: 'SATURDAY', ripRisk: 'High' },
      ],
    });
    expect(tomorrow?.name).toBe('SATURDAY');
  });
});
