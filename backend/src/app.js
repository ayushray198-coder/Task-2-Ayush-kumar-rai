import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import { apiLimiter } from './middlewares/rate-limit.middleware.js';
import { errorHandler } from './middlewares/error-handler.middleware.js';
import { weatherRoutes } from './modules/weather/weather.routes.js';
import { showingRoutes } from './modules/showings/showing.routes.js';
import { recommendationRoutes } from './modules/recommendations/recommendation.routes.js';

export const app = express();

if (process.env.VERCEL === '1') app.set('trust proxy', 1);

const allowedFrontendOrigins = new Set(
  [
    'https://frontend-lemon-eight-27.vercel.app',
    ...(process.env.FRONTEND_URL || 'http://localhost:5173').split(','),
  ]
    .map((origin) => origin.trim())
    .filter(Boolean),
);
const isLocalDevelopment = process.env.NODE_ENV !== 'production';

app.use(helmet());
app.use(
  cors({
    origin: (origin, callback) => {
      const isAllowed = !origin
        || allowedFrontendOrigins.has(origin)
        || (isLocalDevelopment && /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin));
      callback(null, isAllowed);
    },
  }),
);
app.use(express.json({ limit: '1mb' }));
app.use('/api', apiLimiter);

app.get('/', (_request, response) => {
  response.json({
    success: true,
    data: { status: 'ok', service: 'Showing Day Planner API', health: '/api/health' },
  });
});

app.get('/api/health', (_request, response) => {
  response.json({ success: true, data: { status: 'ok' } });
});

app.use('/api/weather', weatherRoutes);
app.use('/api/showings', showingRoutes);
app.use('/api/recommendations', recommendationRoutes);

app.use((_request, response) => {
  response.status(404).json({
    success: false,
    error: { message: 'The requested resource was not found.' },
  });
});

app.use(errorHandler);

export default app;
