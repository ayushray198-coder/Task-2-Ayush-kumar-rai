export const DAILY_FIELDS = [
  'temperature_2m_max', 'temperature_2m_min', 'precipitation_probability_max',
  'precipitation_sum', 'weather_code', 'wind_speed_10m_max', 'sunrise', 'sunset',
];
export const HOURLY_FIELDS = [
  'temperature_2m', 'apparent_temperature', 'precipitation_probability',
  'precipitation', 'weather_code', 'wind_speed_10m',
];

const WEATHER_CODES = {
  0: ['Clear sky', '☀️'], 1: ['Mainly clear', '🌤️'], 2: ['Partly cloudy', '⛅'], 3: ['Overcast', '☁️'],
  45: ['Fog', '🌫️'], 48: ['Freezing fog', '🌫️'], 51: ['Light drizzle', '🌦️'], 53: ['Drizzle', '🌦️'],
  55: ['Heavy drizzle', '🌧️'], 56: ['Freezing drizzle', '🌧️'], 57: ['Heavy freezing drizzle', '🌧️'],
  61: ['Light rain', '🌧️'], 63: ['Rain', '🌧️'], 65: ['Heavy rain', '🌧️'], 66: ['Freezing rain', '🌧️'],
  67: ['Heavy freezing rain', '🌧️'], 71: ['Light snow', '🌨️'], 73: ['Snow', '🌨️'], 75: ['Heavy snow', '❄️'],
  77: ['Snow grains', '🌨️'], 80: ['Light rain showers', '🌦️'], 81: ['Rain showers', '🌧️'],
  82: ['Heavy rain showers', '🌧️'], 85: ['Snow showers', '🌨️'], 86: ['Heavy snow showers', '❄️'],
  95: ['Thunderstorm', '⛈️'], 96: ['Thunderstorm with hail', '⛈️'], 97: ['Heavy thunderstorm', '⛈️'],
  99: ['Thunderstorm with heavy hail', '⛈️'],
};

export function describeWeatherCode(code) {
  return WEATHER_CODES[code] ?? ['Unknown conditions', '🌡️'];
}

export function isValidForecastPayload(payload) {
  if (!payload || typeof payload !== 'object' || !payload.daily || !payload.hourly) return false;
  const { daily, hourly } = payload;
  if (payload.timezone !== 'America/Toronto') return false;
  if (!Array.isArray(daily.time) || daily.time.length !== 7) return false;
  if (!Array.isArray(hourly.time) || hourly.time.length < 24) return false;
  if (!DAILY_FIELDS.every((key) => Array.isArray(daily[key]) && daily[key].length === daily.time.length)) return false;
  if (!HOURLY_FIELDS.every((key) => Array.isArray(hourly[key]) && hourly[key].length === hourly.time.length)) return false;
  const validValues = (section, fields) => fields.every((key) => section[key].every((value) => value === null || Number.isFinite(value)));
  if (!validValues(daily, DAILY_FIELDS.slice(0, 6)) || !validValues(hourly, HOURLY_FIELDS)) return false;
  if (!daily.sunrise.every((value) => typeof value === 'string' && Number.isFinite(Date.parse(value)))) return false;
  if (!daily.sunset.every((value) => typeof value === 'string' && Number.isFinite(Date.parse(value)))) return false;
  if (!hourly.time.every((value) => typeof value === 'string' && Number.isFinite(Date.parse(value)))) return false;
  return daily.time.every((date) => typeof date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(date));
}

const asNumber = (value) => Number.isFinite(value) ? value : null;

export function normalizeForecast(payload, city) {
  if (!isValidForecastPayload(payload)) throw new Error('Weather provider returned an invalid forecast.');
  const daily = payload.daily.time.map((date, index) => {
    const code = asNumber(payload.daily.weather_code[index]);
    const [description, icon] = describeWeatherCode(code);
    const rainChance = asNumber(payload.daily.precipitation_probability_max[index]);
    const precipitation = asNumber(payload.daily.precipitation_sum[index]);
    const wind = asNumber(payload.daily.wind_speed_10m_max[index]);
    const severe = code !== null && (code >= 95 || [56, 57, 66, 67, 75, 82, 86].includes(code));
    const risk = severe || (rainChance !== null && rainChance >= 70) || (precipitation !== null && precipitation >= 10) || (wind !== null && wind >= 50)
      ? 'poor'
      : (rainChance !== null && rainChance >= 40) || (precipitation !== null && precipitation >= 3) || (wind !== null && wind >= 35)
        ? 'caution' : 'good';
    return {
      date,
      temperatureMax: asNumber(payload.daily.temperature_2m_max[index]),
      temperatureMin: asNumber(payload.daily.temperature_2m_min[index]),
      precipitationProbabilityMax: rainChance,
      precipitationSum: precipitation,
      weatherCode: code,
      windSpeedMax: wind,
      sunrise: payload.daily.sunrise[index] ?? null,
      sunset: payload.daily.sunset[index] ?? null,
      description, icon, risk,
    };
  });
  return {
    city: city.name,
    coordinates: { latitude: city.latitude, longitude: city.longitude },
    timezone: payload.timezone,
    units: {
      temperature: payload.daily_units?.temperature_2m_max ?? '°C',
      windSpeed: payload.daily_units?.wind_speed_10m_max ?? 'km/h',
      precipitation: payload.daily_units?.precipitation_sum ?? 'mm',
    },
    fetchedAt: new Date().toISOString(),
    daily,
    hourly: payload.hourly,
  };
}
