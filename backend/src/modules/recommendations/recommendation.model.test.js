import { describe, expect, it } from 'vitest';
import { rankShowingSlots, scoreShowingSlot, TIME_SLOTS } from './recommendation.model.js';

function fixture(overrides = {}) {
  const date = '2026-12-10';
  const hourly = {
    time: Array.from({ length: 24 }, (_, hour) => `${date}T${String(hour).padStart(2, '0')}:00`),
    temperature_2m: Array(24).fill(22),
    apparent_temperature: Array(24).fill(22),
    precipitation_probability: Array(24).fill(5),
    precipitation: Array(24).fill(0),
    weather_code: Array(24).fill(1),
    wind_speed_10m: Array(24).fill(10),
    ...overrides.hourly,
  };
  const day = {
    date,
    sunrise: `${date}T07:30`,
    sunset: `${date}T16:45`,
    ...overrides.day,
  };
  return { forecast: { hourly, daily: [day] }, day };
}

describe('showing time slot recommendations', () => {
  it('scores dry, comfortable weather highly', () => {
    const { forecast, day } = fixture();
    expect(scoreShowingSlot(forecast, day, TIME_SLOTS[0]).score).toBeGreaterThanOrEqual(95);
  });

  it('lowers scores when heavy rain is expected', () => {
    const good = fixture();
    const wet = fixture({ hourly: {
      precipitation_probability: Array(24).fill(95),
      precipitation: Array(24).fill(3),
      weather_code: Array(24).fill(65),
    } });
    expect(scoreShowingSlot(wet.forecast, wet.day, TIME_SLOTS[0]).score)
      .toBeLessThan(scoreShowingSlot(good.forecast, good.day, TIME_SLOTS[0]).score);
  });

  it('lowers scores for temperatures outside the comfort range', () => {
    const comfortable = fixture();
    const extreme = fixture({ hourly: { apparent_temperature: Array(24).fill(-15), temperature_2m: Array(24).fill(-15) } });
    expect(scoreShowingSlot(extreme.forecast, extreme.day, TIME_SLOTS[0]).score)
      .toBeLessThan(scoreShowingSlot(comfortable.forecast, comfortable.day, TIME_SLOTS[0]).score);
  });

  it('lowers scores in high wind', () => {
    const calm = fixture();
    const windy = fixture({ hourly: { wind_speed_10m: Array(24).fill(55) } });
    expect(scoreShowingSlot(windy.forecast, windy.day, TIME_SLOTS[0]).score)
      .toBeLessThan(scoreShowingSlot(calm.forecast, calm.day, TIME_SLOTS[0]).score);
  });

  it('can score time slots differently within the same day', () => {
    const hourly = Array(24).fill(5);
    hourly[12] = 50;
    hourly[13] = 90;
    const { forecast, day } = fixture({ hourly: { precipitation_probability: hourly } });
    expect(scoreShowingSlot(forecast, day, TIME_SLOTS[1]).score)
      .toBeLessThan(scoreShowingSlot(forecast, day, TIME_SLOTS[0]).score);
  });

  it('ranks the strongest slot first and puts unknown slots last', () => {
    const { forecast } = fixture();
    const now = new Date('2026-12-01T12:00:00-05:00');
    const ranked = rankShowingSlots(forecast, now);
    expect(ranked[0].score).toBeGreaterThanOrEqual(ranked.at(-1).score);
    expect(rankShowingSlots({ daily: [{ date: '2026-12-10' }], hourly: {} }, now)[0].status).toBe('unknown');
  });

  it('does not recommend time slots that have already started in Toronto', () => {
    const { forecast } = fixture();
    const ranked = rankShowingSlots(forecast, new Date('2026-12-10T19:30:00-05:00'));
    expect(ranked).toHaveLength(0);
  });

  it('returns unknown when slot hours are missing and does not crash on malformed input', () => {
    expect(scoreShowingSlot({}, { date: 'not-a-date' }, TIME_SLOTS[0])).toMatchObject({ score: null, status: 'unknown' });
    expect(() => rankShowingSlots({ daily: null }, new Date('2026-12-01T12:00:00-05:00'))).not.toThrow();
  });

  it('applies thresholds consistently at the rain chance caution boundary', () => {
    const below = fixture({ hourly: { precipitation_probability: Array(24).fill(39) } });
    const atThreshold = fixture({ hourly: { precipitation_probability: Array(24).fill(40) } });
    expect(scoreShowingSlot(atThreshold.forecast, atThreshold.day, TIME_SLOTS[0]).score)
      .toBeLessThan(scoreShowingSlot(below.forecast, below.day, TIME_SLOTS[0]).score);
  });

  it('applies the comfort temperature boundary consistently', () => {
    const atComfortBoundary = fixture({ hourly: { apparent_temperature: Array(24).fill(18), temperature_2m: Array(24).fill(18) } });
    const belowComfort = fixture({ hourly: { apparent_temperature: Array(24).fill(17), temperature_2m: Array(24).fill(17) } });
    expect(scoreShowingSlot(belowComfort.forecast, belowComfort.day, TIME_SLOTS[0]).score)
      .toBeLessThan(scoreShowingSlot(atComfortBoundary.forecast, atComfortBoundary.day, TIME_SLOTS[0]).score);
  });

  it('applies the high wind threshold consistently', () => {
    const belowHighWind = fixture({ hourly: { wind_speed_10m: Array(24).fill(39) } });
    const atHighWind = fixture({ hourly: { wind_speed_10m: Array(24).fill(40) } });
    expect(scoreShowingSlot(atHighWind.forecast, atHighWind.day, TIME_SLOTS[0]).score)
      .toBeLessThan(scoreShowingSlot(belowHighWind.forecast, belowHighWind.day, TIME_SLOTS[0]).score);
  });
});
