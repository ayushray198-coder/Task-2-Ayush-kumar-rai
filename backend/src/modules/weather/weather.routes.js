import { Router } from 'express';
import { listWeatherCities, readCityForecast } from './weather.controller.js';

export const weatherRoutes = Router();
weatherRoutes.get('/cities', listWeatherCities);
weatherRoutes.get('/', readCityForecast);
