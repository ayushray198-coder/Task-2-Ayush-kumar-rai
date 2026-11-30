import { CITIES } from '../../config/cities.js';
import { getTorontoDate } from '../../utils/toronto-time.js';
import { scoreShowingSlot } from '../recommendations/recommendation.model.js';
import { getCityForecast } from '../weather/weather.service.js';
import { createShowingRecord, deleteShowingRecord, getShowingRecord, listUpcomingShowingRecords } from './showing.repository.js';
import { validateShowingInput } from './showing.model.js';

function clientError(message, status = 400) {
  const error = new Error(message);
  error.status = status;
  return error;
}

function validateId(id) {
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id)) {
    throw clientError('Showing id is invalid.');
  }
}

export async function createShowing(input) {
  const validation = validateShowingInput(input, getTorontoDate());
  if (!validation.valid) {
    const error = clientError('Please correct the highlighted showing details.');
    error.details = validation.errors;
    throw error;
  }
  if (!Object.hasOwn(CITIES, validation.value.city)) throw clientError('Choose one of the available cities.');
  const { propertyAddress, city, showingDate, slot, agentName } = validation.value;
  return createShowingRecord({
    property_address: propertyAddress,
    city,
    showing_date: showingDate,
    slot_start: slot.start,
    slot_end: slot.end,
    agent_name: agentName,
  });
}

async function attachWeather(showing, forecast) {
  if (!forecast) return { ...showing, weather: { status: 'unavailable', message: 'Forecast is temporarily unavailable.' } };
  const day = forecast.daily.find((item) => item.date === showing.showing_date);
  if (!day) return { ...showing, weather: { status: 'unknown', message: 'A reliable forecast is not available yet for this date.' } };
  const slot = { label: `${showing.slot_start}–${showing.slot_end}`, start: showing.slot_start, end: showing.slot_end };
  const recommendation = scoreShowingSlot(forecast, day, slot);
  return {
    ...showing,
    weather: {
      status: recommendation.status,
      score: recommendation.score,
      description: day.description,
      icon: day.icon,
      temperatureMin: day.temperatureMin,
      temperatureMax: day.temperatureMax,
      rainChance: recommendation.conditions?.rainChance ?? day.precipitationProbabilityMax,
      windSpeed: recommendation.conditions?.wind ?? day.windSpeedMax,
      reasons: recommendation.reasons,
      stale: Boolean(forecast.stale),
    },
  };
}

async function enrichWithWeather(showings) {
  const uniqueCities = [...new Set(showings.map(({ city }) => city))];
  const forecasts = new Map(await Promise.all(uniqueCities.map(async (city) => {
    try { return [city, await getCityForecast(city)]; }
    catch { return [city, null]; }
  })));
  return Promise.all(showings.map((showing) => attachWeather(showing, forecasts.get(showing.city))));
}

export async function listUpcomingShowings() {
  return enrichWithWeather(await listUpcomingShowingRecords(getTorontoDate()));
}

export async function getShowing(id) {
  validateId(id);
  const showing = await getShowingRecord(id);
  if (!showing) throw clientError('Showing was not found.', 404);
  let forecast = null;
  try { forecast = await getCityForecast(showing.city); } catch { /* Keep the showing visible when weather is unavailable. */ }
  return attachWeather(showing, forecast);
}

export async function deleteShowing(id) {
  validateId(id);
  const deleted = await deleteShowingRecord(id);
  if (!deleted) throw clientError('Showing was not found.', 404);
  return deleted;
}
