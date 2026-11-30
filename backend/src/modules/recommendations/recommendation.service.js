import { getCityForecast } from '../weather/weather.service.js';
import { rankShowingSlots } from './recommendation.model.js';

export async function getCityRecommendations(city) {
  const forecast = await getCityForecast(city);
  const rankedSlots = rankShowingSlots(forecast);
  return {
    city: forecast.city,
    generatedAt: new Date().toISOString(),
    stale: Boolean(forecast.stale),
    best: rankedSlots.find((slot) => slot.score !== null) ?? null,
    rankedSlots,
  };
}
