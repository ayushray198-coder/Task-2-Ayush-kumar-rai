import { Router } from 'express';
import { readCityRecommendations } from './recommendation.controller.js';

export const recommendationRoutes = Router();
recommendationRoutes.get('/', readCityRecommendations);
