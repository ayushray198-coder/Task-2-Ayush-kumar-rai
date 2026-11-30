export const TIME_SLOTS = Object.freeze([
  { label: '10:00 AM – 12:00 PM', start: '10:00', end: '12:00' },
  { label: '12:00 PM – 2:00 PM', start: '12:00', end: '14:00' },
  { label: '2:00 PM – 4:00 PM', start: '14:00', end: '16:00' },
  { label: '4:00 PM – 6:00 PM', start: '16:00', end: '18:00' },
]);

export const SCORE_RULES = Object.freeze({
  weights: Object.freeze({ rainChance: 25, precipitation: 15, temperature: 20, wind: 15, severeWeather: 20, daylight: 5 }),
  comfortableTemperatureC: Object.freeze({ min: 18, max: 26 }),
  lightWindKmh: 20,
  highWindKmh: 40,
  rainChanceCaution: 40,
  rainChancePoor: 70,
  precipitationCautionMm: 1,
  precipitationPoorMm: 5,
});

const severeCodes = new Set([56, 57, 65, 66, 67, 75, 82, 86, 95, 96, 97, 99]);

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

function average(values) {
  const usable = values.filter(Number.isFinite);
  return usable.length ? usable.reduce((sum, value) => sum + value, 0) / usable.length : null;
}

function conditionForSlot(forecast, date, slot) {
  if (!forecast?.hourly?.time || !Array.isArray(forecast.hourly.time)) return null;
  const hours = forecast.hourly.time
    .map((time, index) => ({ time, index }))
    .filter(({ time }) => typeof time === 'string' && time >= `${date}T${slot.start}` && time < `${date}T${slot.end}`);
  const precipitationHours = forecast.hourly.time
    .map((time, index) => ({ time, index }))
    .filter(({ time }) => typeof time === 'string' && time > `${date}T${slot.start}` && time <= `${date}T${slot.end}`);
  if (hours.length !== 2 || precipitationHours.length !== 2) return null;
  const values = (field, samples = hours) => samples.map(({ index }) => forecast.hourly[field]?.[index]);
  const temperatures = average(values('apparent_temperature')) ?? average(values('temperature_2m'));
  return {
    rainChance: Math.max(...values('precipitation_probability', precipitationHours).filter(Number.isFinite)),
    precipitation: values('precipitation', precipitationHours).filter(Number.isFinite).reduce((sum, value) => sum + value, 0),
    temperature: temperatures,
    wind: Math.max(...values('wind_speed_10m').filter(Number.isFinite)),
    codes: values('weather_code', precipitationHours).filter(Number.isFinite),
  };
}

function daylightAvailable(day, slot) {
  if (!day?.sunrise || !day?.sunset) return null;
  const sunrise = day.sunrise.slice(11, 16);
  const sunset = day.sunset.slice(11, 16);
  return slot.start >= sunrise && slot.end <= sunset;
}

export function scoreShowingSlot(forecast, day, slot) {
  const conditions = conditionForSlot(forecast, day?.date, slot);
  if (!conditions || conditions.rainChance === -Infinity || conditions.wind === -Infinity || conditions.temperature === null) {
    return {
      score: null,
      status: 'unknown',
      reasons: ['Hourly forecast data is not available for this time slot.'],
      slot: slot.label,
      start: slot.start,
      end: slot.end,
      date: day?.date,
    };
  }

  const weights = SCORE_RULES.weights;
  let score = 100;
  const reasons = [];
  if (conditions.rainChance >= SCORE_RULES.rainChancePoor) {
    score -= weights.rainChance;
    reasons.push(`Rain chance is high at ${Math.round(conditions.rainChance)}%.`);
  } else if (conditions.rainChance >= SCORE_RULES.rainChanceCaution) {
    score -= weights.rainChance * 0.45;
    reasons.push(`There is a ${Math.round(conditions.rainChance)}% chance of rain.`);
  } else reasons.push('Low chance of rain during this slot.');

  if (conditions.precipitation >= SCORE_RULES.precipitationPoorMm) {
    score -= weights.precipitation;
    reasons.push(`${conditions.precipitation.toFixed(1)} mm of precipitation is expected.`);
  } else if (conditions.precipitation >= SCORE_RULES.precipitationCautionMm) {
    score -= weights.precipitation * 0.4;
    reasons.push('Some precipitation is expected.');
  } else reasons.push('Little to no precipitation is expected.');

  const { min, max } = SCORE_RULES.comfortableTemperatureC;
  if (conditions.temperature < min || conditions.temperature > max) {
    const distance = conditions.temperature < min ? min - conditions.temperature : conditions.temperature - max;
    score -= Math.min(weights.temperature, distance * 2.5);
    reasons.push(`Feels-like temperature may be uncomfortable at ${Math.round(conditions.temperature)}°C.`);
  } else reasons.push('Comfortable temperature for visitors.');

  if (conditions.wind >= SCORE_RULES.highWindKmh) {
    score -= weights.wind;
    reasons.push(`Strong wind near ${Math.round(conditions.wind)} km/h may be uncomfortable.`);
  } else if (conditions.wind > SCORE_RULES.lightWindKmh) {
    score -= weights.wind * 0.4;
    reasons.push(`Moderate wind near ${Math.round(conditions.wind)} km/h.`);
  } else reasons.push('Light wind is expected.');

  if (conditions.codes.some((code) => severeCodes.has(code))) {
    score -= weights.severeWeather;
    reasons.push('A severe weather condition is forecast.');
  }

  const daylight = daylightAvailable(day, slot);
  if (daylight === false) {
    score -= weights.daylight;
    reasons.push('This slot extends beyond forecast daylight.');
  }

  score = clamp(Math.round(score), 0, 100);
  const status = score >= 75 ? 'good' : score >= 50 ? 'caution' : 'poor';
  return {
    date: day.date,
    slot: slot.label,
    start: slot.start,
    end: slot.end,
    score,
    status,
    reasons,
    conditions: {
      temperature: Math.round(conditions.temperature * 10) / 10,
      rainChance: Math.round(conditions.rainChance),
      precipitation: Math.round(conditions.precipitation * 10) / 10,
      wind: Math.round(conditions.wind),
    },
  };
}

function torontoDateAndTime(now) {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Toronto', year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
  }).formatToParts(now);
  const values = Object.fromEntries(parts.map(({ type, value }) => [type, value]));
  return { date: `${values.year}-${values.month}-${values.day}`, time: `${values.hour}:${values.minute}` };
}

export function rankShowingSlots(forecast, now = new Date()) {
  if (!Array.isArray(forecast?.daily)) return [];
  const localNow = torontoDateAndTime(now);
  return forecast.daily
    .flatMap((day) => {
      if (day.date < localNow.date) return [];
      return TIME_SLOTS
        .filter((slot) => day.date > localNow.date || slot.start > localNow.time)
        .map((slot) => scoreShowingSlot(forecast, day, slot));
    })
    .sort((first, second) => {
      if (first.score === null) return second.score === null ? first.date.localeCompare(second.date) : 1;
      if (second.score === null) return -1;
      return second.score - first.score || first.date.localeCompare(second.date) || first.start.localeCompare(second.start);
    });
}
