import { CITIES, TIME_ZONE, findCity, listCities } from '../../config/cities.js';
import { DAILY_FIELDS, HOURLY_FIELDS, normalizeForecast } from './weather.model.js';
import { getFreshForecast, getLatestExpiredForecast, saveForecastCache } from './weather.repository.js';
import { getTorontoDate } from '../../utils/toronto-time.js';

const FORECAST_URL = 'https://api.open-meteo.com/v1/forecast';

export const getAvailableCities = () => listCities();

const inFlightForecasts = new Map();
const cacheWarningsLogged = new Set();

function warnCacheOnce(kind, error) {
  const tableMissing = error?.code === 'PGRST205' || error?.code === '42P01';
  const warningKey = tableMissing ? 'weather_cache_missing' : kind;
  if (cacheWarningsLogged.has(warningKey)) return;
  cacheWarningsLogged.add(warningKey);
  if (tableMissing) {
    console.warn('Supabase weather_cache table is missing; run backend/supabase/schema.sql to enable weather caching.');
  } else {
    console.warn(`Weather cache ${kind} unavailable; using the live forecast when possible.`);
  }
}

async function getStaleForecast(city) {
  try {
    const stale = await getLatestExpiredForecast(city.name);
    return stale?.forecast_json
      ? { ...stale.forecast_json, stale: true, cache: { hit: true, stale: true, fetchedAt: stale.fetched_at } }
      : null;
  } catch {
    return null;
  }
}

export async function getCityForecast(cityName) {
  const city = findCity(cityName);
  if (!city || !Object.hasOwn(CITIES, city.name)) {
    const error = new Error('Choose one of the available cities.');
    error.status = 400;
    throw error;
  }
  const cacheDate = getTorontoDate();
  const inFlightKey = `${city.name}:${cacheDate}`;
  if (inFlightForecasts.has(inFlightKey)) return inFlightForecasts.get(inFlightKey);

  const request = loadCityForecast(city, cacheDate);
  inFlightForecasts.set(inFlightKey, request);
  try {
    return await request;
  } finally {
    inFlightForecasts.delete(inFlightKey);
  }
}

async function loadCityForecast(city, cacheDate) {
  try {
    const cached = await getFreshForecast(city.name, cacheDate);
    if (cached?.forecast_json) return { ...cached.forecast_json, cache: { hit: true, fetchedAt: cached.fetched_at } };
  } catch (error) {
    warnCacheOnce('lookup', error);
  }

  const params = new URLSearchParams({
    latitude: String(city.latitude), longitude: String(city.longitude),
    daily: DAILY_FIELDS.join(','), hourly: HOURLY_FIELDS.join(','),
    forecast_days: '7', timezone: TIME_ZONE, temperature_unit: 'celsius',
    wind_speed_unit: 'kmh', precipitation_unit: 'mm',
  });
  let response;
  try {
    response = await fetch(`${FORECAST_URL}?${params}`, { signal: AbortSignal.timeout(12_000) });
  } catch {
    const stale = await getStaleForecast(city);
    if (stale) return stale;
    const error = new Error('The weather service is temporarily unavailable. Please try again.');
    error.status = 502;
    error.publicMessage = error.message;
    throw error;
  }
  if (!response.ok) {
    const stale = await getStaleForecast(city);
    if (stale) return stale;
    const error = new Error('The weather service could not provide a forecast right now.');
    error.status = 502;
    error.publicMessage = error.message;
    throw error;
  }
  try {
    const forecast = normalizeForecast(await response.json(), city);
    try {
      await saveForecastCache(city, cacheDate, forecast);
    } catch (error) {
      warnCacheOnce('write', error);
    }
    return { ...forecast, cache: { hit: false } };
  } catch (cause) {
    const stale = await getStaleForecast(city);
    if (stale) return stale;
    const error = new Error('The weather service returned data we could not use.');
    error.status = 502;
    error.publicMessage = error.message;
    error.cause = cause;
    throw error;
  }
}
