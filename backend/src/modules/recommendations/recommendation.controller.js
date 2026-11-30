import { getCityRecommendations } from './recommendation.service.js';

export async function readCityRecommendations(request, response, next) {
  try {
    const data = await getCityRecommendations(request.query.city);
    response.json({ success: true, data });
  } catch (error) {
    next(error);
  }
}
