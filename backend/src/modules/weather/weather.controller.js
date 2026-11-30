import { getAvailableCities, getCityForecast } from './weather.service.js';

export function listWeatherCities(_request, response) {
  response.json({ success: true, data: getAvailableCities() });
}

export async function readCityForecast(request, response, next) {
  try {
    const forecast = await getCityForecast(request.query.city);
    response.json({ success: true, data: forecast });
  } catch (error) {
    next(error);
  }
}
