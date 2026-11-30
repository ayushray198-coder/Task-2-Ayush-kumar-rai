import { getSupabaseClient } from '../../config/supabase.js';
import { toDatabaseError } from '../../utils/database-error.js';

export async function getFreshForecast(city, forecastDate) {
  const { data, error } = await getSupabaseClient()
    .from('weather_cache')
    .select('forecast_json, fetched_at, expires_at')
    .eq('city', city)
    .eq('forecast_date', forecastDate)
    .gt('expires_at', new Date().toISOString())
    .maybeSingle();
  if (error) throw toDatabaseError(error, 'weather_cache');
  return data;
}

export async function getLatestExpiredForecast(city) {
  const { data, error } = await getSupabaseClient()
    .from('weather_cache')
    .select('forecast_json, fetched_at, expires_at')
    .eq('city', city)
    .lt('expires_at', new Date().toISOString())
    .order('forecast_date', { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error) throw toDatabaseError(error, 'weather_cache');
  return data;
}

export async function saveForecastCache(city, forecastDate, forecast) {
  const expiresAt = new Date(Date.now() + 4 * 60 * 60 * 1000).toISOString();
  const { error } = await getSupabaseClient()
    .from('weather_cache')
    .upsert({
      city: city.name,
      latitude: city.latitude,
      longitude: city.longitude,
      forecast_date: forecastDate,
      forecast_json: forecast,
      fetched_at: forecast.fetchedAt,
      expires_at: expiresAt,
    }, { onConflict: 'city,forecast_date' });
  if (error) throw toDatabaseError(error, 'weather_cache');
}
