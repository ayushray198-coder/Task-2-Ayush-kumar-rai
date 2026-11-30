# Showing Day Planner

A mobile-friendly weather planner for Greater Toronto realtors. It shows a seven-day forecast, ranks daytime showing windows, saves appointments, and attaches the latest available weather outlook.

## Features and stack

- React, Vite, JavaScript, Tailwind CSS, React Router, Axios, Lucide
- Express REST API, Supabase PostgreSQL, Open-Meteo Forecast API
- Six GTA cities, Toronto-local dates/times, weather risk badges, saved showings
- Explainable 0–100 slot scoring and Supabase-backed weather caching

## Local setup

Requirements: Node.js 20.19+ (or 22.12+), npm, and a Supabase project.

1. Run `npm install` from the repository root.
2. Copy `backend/.env.example` to `backend/.env` and fill in the Supabase URL and secret key. The local `.env` is ignored by Git. `SUPABASE_PUBLISHABLE_KEY` and `SUPABASE_JWKS_URL` are documented for the supplied project setup; this app does not use them because it has no browser database access or login.
3. The frontend API base is set in the ignored local `frontend/.env` file and defaults in the app to the deployed backend. Set `VITE_API_BASE_URL=http://localhost:5000/api` in `frontend/.env` when using a local backend.
4. In separate terminals at the repository root, run `npm run dev:backend` and `npm run dev:frontend`.
5. Open the Vite URL printed in the frontend terminal (normally `http://localhost:5173`).

**WSL note:** if the repository is opened at `/mnt/e/Task-2`, run `npm install` and all `npm run` commands from WSL. Windows and Linux use different native optional packages (for example, Rollup); switching between Windows Node and WSL Node in the same `node_modules` folder can remove the other platform's package. If you switch environments, reinstall from that environment before running the app.

## Supabase setup

Open the Supabase Dashboard → **SQL Editor** → **New query**. Paste and run [`backend/supabase/schema.sql`](backend/supabase/schema.sql). It creates `showings` and `weather_cache`, their constraints/indexes, and enables RLS. Until this script has run, weather works without caching and saved-showing endpoints return a clear setup error. There are no anon/authenticated table policies; only the trusted server key can manage rows. Never put `SUPABASE_SECRET_KEY` in a `VITE_` variable or frontend file.

## API

- `GET /api/weather/cities`
- `GET /api/weather?city=Toronto`
- `GET /api/recommendations?city=Toronto`
- `POST /api/showings` with `propertyAddress`, `city`, `showingDate` (`YYYY-MM-DD`), `slotStart`, `slotEnd`, and `agentName`
- `GET /api/showings`, `GET /api/showings/:id`, `DELETE /api/showings/:id`
- `GET /api/health`

Responses use `{ success, data }` or `{ success: false, error }`. Public endpoints do not authenticate users; Helmet, exact-origin CORS, input checks, and a basic rate limit are applied.

## Scoring, cache, and time

Each of four two-hour daytime slots starts at 100. Centralized weights deduct up to 25 for rain chance, 15 for precipitation, 20 for uncomfortable apparent temperature, 15 for wind, 20 for severe weather, and 5 if the slot extends beyond daylight. The API returns the factors and plain-language reasons with every ranked score. Missing hourly data is marked unknown instead of receiving a misleading score.

The browser keeps city metadata for 24 hours and forecast/recommendation responses for 10 minutes; saved-showing lists are cached for 30 seconds and invalidated after writes. The backend checks Supabase before Open-Meteo, stores only validated forecasts, and caches each city/day for four hours. Concurrent identical misses share one in-flight request. If Open-Meteo is unavailable, an expired cached forecast can be returned with a stale marker; the UI labels it as stale. A date farther than the seven-day forecast window has no reliable showing forecast yet.

Showing dates are calendar dates, not UTC instants. The API requests Open-Meteo data in `America/Toronto`, and date comparisons, daylight, and labels use that timezone so daylight-saving changes are handled consistently.

## Tests

Run recommendation logic tests with `npm test`; create a production frontend build with `npm run build`. Tests cover rain, comfort temperature, wind, slot-to-slot variation, ordering, missing hourly data, and a scoring threshold.

## Vercel deployment

Use two Vercel projects connected to the same GitHub repository:

1. Frontend project: set **Root Directory** to `frontend`; Vercel builds the Vite app and publishes `dist`. The included `frontend/vercel.json` rewrites SPA routes to `index.html`.
2. Backend project: set **Root Directory** to `backend`. Vercel detects the Express app exported from `src/server.js` and serves it as a function. Set `SUPABASE_URL`, `SUPABASE_SECRET_KEY`, and `FRONTEND_URL` in the backend project's environment variables. Point `FRONTEND_URL` at the deployed frontend origin.
3. Set `VITE_API_BASE_URL` on the frontend project to `https://backend-beige-two-93.vercel.app/api`, then redeploy the frontend so Vite bakes in that URL.
4. Test `/api/health`, city selection, a weather request, and a showing save/delete on the deployed URLs. Do not add the secret key to the frontend project.

Vercel treats an Express app as a Function; the app is exported rather than starting a local listener in its deployed environment. See the [Express deployment guide](https://vercel.com/docs/frameworks/backend/express) and [Vite guide](https://vercel.com/docs/frameworks/frontend/vite).

## Assumptions and limitations

- No authentication is included because the assessment does not require it; saved records share the project database.
- Forecasts are uncertain and only cover the next seven days. Older forecasts are visibly marked stale.
- Rate limiting is in-process and intended as basic abuse protection for this assessment.
- With more time: add authentication/agent ownership, stronger shared rate limiting, end-to-end tests, richer accessible weather iconography, and forecast notifications.
- AI tools used: OpenAI Codex for implementation assistance. A genuine correction during review: the first cache fallback handled malformed provider JSON but missed network/HTTP failures; it was revised so expired cached data can also cover those provider failures.

## 5–10 minute walkthrough

Show the city selector and weekly cards, change city, explain the best slot and why its factors change the score, save a showing and inspect its weather badge, then point out the module layout, server-only Supabase client, SQL/RLS, and four-hour cache. Finish with the recommendation tests and explain the seven-day/no-auth limitations.
