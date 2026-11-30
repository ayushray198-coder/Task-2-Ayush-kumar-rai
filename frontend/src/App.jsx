import { useEffect, useState } from 'react';
import { Route, Routes } from 'react-router-dom';
import { CloudSun, Droplets, Home, RefreshCw, Sunrise, Sunset, Wind } from 'lucide-react';
import { api } from './lib/api.js';
import CitySelector from './components/CitySelector.jsx';
import RecommendationsPanel from './components/RecommendationsPanel.jsx';
import ShowingsPanel from './components/ShowingsPanel.jsx';

const riskLabels = { good: 'Good outlook', caution: 'Some caution', poor: 'Weather risk' };
const CITY_STORAGE_KEY = 'showing-planner-city';

function getSavedCity() {
  try {
    return window.localStorage.getItem(CITY_STORAGE_KEY) || 'Toronto';
  } catch {
    return 'Toronto';
  }
}

function formatDate(date) {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Toronto', weekday: 'short', month: 'short', day: 'numeric',
  }).format(new Date(`${date}T12:00:00Z`));
}

function formatTime(isoDateTime) {
  if (!isoDateTime) return '—';
  const localTime = isoDateTime.match(/T(\d{2}:\d{2})/i)?.[1];
  if (!localTime) return '—';
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'UTC', hour: 'numeric', minute: '2-digit',
  }).format(new Date(`2000-01-01T${localTime}:00Z`));
}

function RiskBadge({ risk }) {
  const styles = {
    good: 'bg-emerald-50 text-emerald-800',
    caution: 'bg-amber-50 text-amber-800',
    poor: 'bg-rose-50 text-rose-800',
  };
  return <span className={`rounded-full px-3 py-1 text-xs font-semibold ${styles[risk] || styles.caution}`}>{riskLabels[risk] || 'Check forecast'}</span>;
}

function ForecastCard({ day, units, featured = false }) {
  return (
    <article className={`group rounded-3xl border p-4 transition duration-200 hover:-translate-y-0.5 hover:shadow-md sm:p-5 ${featured ? 'border-amber-200 bg-[#fffaf0] shadow-sm' : 'border-stone-200/80 bg-white hover:border-amber-200'}`}>
      <div className="flex items-start justify-between gap-2">
        <div>
          <p className="text-sm font-semibold text-slate-900">{formatDate(day.date)}</p>
          <p className="mt-1 text-xs text-slate-500">{day.description}</p>
        </div>
        <span className="text-2xl" aria-hidden="true">{day.icon}</span>
      </div>
      <div className="mt-5 flex items-baseline gap-2">
        <span className="text-2xl font-semibold text-slate-900">{day.temperatureMax ?? '—'}°</span>
        <span className="text-sm text-slate-500">/ {day.temperatureMin ?? '—'}° {units.temperature}</span>
      </div>
      <div className="mt-4 flex flex-wrap gap-x-4 gap-y-2 text-xs text-slate-600">
        <span className="inline-flex items-center gap-1"><Droplets size={14} />{day.precipitationProbabilityMax ?? '—'}% rain</span>
        <span className="inline-flex items-center gap-1"><Wind size={14} />{day.windSpeedMax ?? '—'} {units.windSpeed}</span>
      </div>
      <div className="mt-4"><RiskBadge risk={day.risk} /></div>
    </article>
  );
}

function PlannerPage() {
  const [cities, setCities] = useState([]);
  const [city, setCity] = useState(getSavedCity);
  const [forecast, setForecast] = useState(null);
  const [loadingCities, setLoadingCities] = useState(true);
  const [loadingForecast, setLoadingForecast] = useState(true);
  const [error, setError] = useState('');
  const [cityError, setCityError] = useState('');
  const [cityRetryKey, setCityRetryKey] = useState(0);
  const [refreshKey, setRefreshKey] = useState(0);

  useEffect(() => {
    let active = true;
    setLoadingCities(true);
    setCityError('');
    api.getCached('/weather/cities', {}, 24 * 60 * 60 * 1000)
      .then(({ data }) => {
        if (!active) return;
        const availableCities = data.data || [];
        setCities(availableCities);
        setCity((current) => {
          if (availableCities.some((item) => item.name === current)) return current;
          const fallback = availableCities.find((item) => item.name === 'Toronto') || availableCities[0];
          return fallback?.name || '';
        });
      })
      .catch(() => { if (active) setCityError('We could not load the city list. Please try again.'); })
      .finally(() => { if (active) setLoadingCities(false); });
    return () => { active = false; };
  }, [cityRetryKey]);

  useEffect(() => {
    let active = true;
    setLoadingForecast(true);
    setError('');
    api.getCached('/weather', { params: { city } }, 10 * 60 * 1000)
      .then(({ data }) => { if (active) setForecast(data.data); })
      .catch((requestError) => {
        if (active) {
          setError(requestError.response?.data?.error?.message || 'We could not load this forecast. Check your connection and retry.');
        }
      })
      .finally(() => { if (active) setLoadingForecast(false); });
    return () => { active = false; };
  }, [city, refreshKey]);

  const currentForecast = forecast?.city === city ? forecast : null;
  const today = currentForecast?.daily?.[0];
  function selectCity(name) {
    setCity(name);
    try {
      window.localStorage.setItem(CITY_STORAGE_KEY, name);
    } catch {
      // City selection still works for this session when browser storage is unavailable.
    }
  }
  function refreshForecast() {
    api.invalidateCache('/weather');
    api.invalidateCache('/recommendations');
    setRefreshKey((value) => value + 1);
  }

  return (
    <main className="min-h-screen bg-[#f5f3ee] px-4 py-5 text-slate-900 sm:px-8 sm:py-8">
      <div className="mx-auto max-w-7xl">
        <header className="relative z-50 mb-6 flex flex-col justify-between gap-5 rounded-3xl border border-white/80 bg-white/80 p-4 shadow-sm backdrop-blur sm:flex-row sm:items-center sm:px-6 sm:py-4">
          <div className="flex items-center gap-3.5">
            <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-[#18342f] text-amber-200 shadow-sm"><Home size={21} strokeWidth={1.8} /></span>
            <div>
              <p className="text-[10px] font-bold uppercase tracking-[0.22em] text-amber-700">GTA · Showing planner</p>
              <h1 className="mt-0.5 text-xl font-semibold tracking-tight sm:text-2xl">A better day to show a home.</h1>
              <p className="mt-0.5 text-xs text-slate-500 sm:text-sm">Weather-led planning for your next showing.</p>
            </div>
          </div>
          <CitySelector cities={cities} city={city} onChange={selectCity} disabled={loadingCities || cities.length === 0} />
        </header>

        <section className="relative isolate overflow-hidden rounded-[2rem] bg-[#18342f] p-6 text-white shadow-[0_18px_50px_-32px_rgba(24,52,47,0.75)] sm:p-9" aria-live="polite">
          <div aria-hidden="true" className="pointer-events-none absolute -right-20 -top-28 -z-10 h-80 w-80 rounded-full border border-amber-100/10 bg-amber-100/[0.035]" />
          <div aria-hidden="true" className="pointer-events-none absolute right-16 top-10 -z-10 h-36 w-36 rounded-full border border-white/[0.08]" />
          <div className="flex flex-col justify-between gap-6 sm:flex-row sm:items-center">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-amber-200">Today in {city}</p>
              {loadingForecast && !today ? (
                <div className="mt-4 h-10 w-56 animate-pulse rounded-lg bg-white/15" aria-label="Loading current forecast" />
              ) : today ? (
                <div className="mt-3 flex items-center gap-4">
                  <span className="grid h-20 w-20 place-items-center rounded-[1.6rem] border border-white/10 bg-white/[0.07] text-5xl shadow-inner" aria-hidden="true">{today.icon}</span>
                  <div>
                    <p className="text-4xl font-semibold tracking-tight">{today.temperatureMax ?? '—'}° <span className="text-2xl font-normal text-white/55">/ {today.temperatureMin ?? '—'}°</span></p>
                    <p className="mt-1 text-sm font-medium text-white/85">{today.description} <span className="text-white/45">·</span> High {today.precipitationProbabilityMax ?? '—'}% rain chance</p>
                  </div>
                </div>
              ) : <p className="mt-3 text-lg">Your forecast will appear here.</p>}
            </div>
            <div className="flex flex-wrap items-center gap-3">
              {today && <RiskBadge risk={today.risk} />}
              <button
                type="button"
                onClick={refreshForecast}
                disabled={loadingForecast}
                className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-white/20 bg-white/[0.06] px-4 text-sm font-semibold transition hover:border-amber-200/50 hover:bg-white/10 disabled:opacity-60"
              >
                <RefreshCw size={16} className={loadingForecast ? 'animate-spin' : ''} /> Refresh
              </button>
            </div>
          </div>
          {today && <div className="mt-7 flex flex-wrap gap-2 border-t border-white/10 pt-5 text-xs font-medium text-white/75 sm:gap-3 sm:text-sm">
            <span className="inline-flex items-center gap-2 rounded-xl bg-white/[0.06] px-3 py-2"><Sunrise size={16} className="text-amber-200" /> Sunrise {formatTime(today.sunrise)}</span>
            <span className="inline-flex items-center gap-2 rounded-xl bg-white/[0.06] px-3 py-2"><Sunset size={16} className="text-amber-200" /> Sunset {formatTime(today.sunset)}</span>
            {currentForecast?.fetchedAt && <span className="inline-flex items-center gap-2 rounded-xl bg-white/[0.06] px-3 py-2"><CloudSun size={16} className="text-amber-200" /> Updated {new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Toronto', hour: 'numeric', minute: '2-digit' }).format(new Date(currentForecast.fetchedAt))}</span>}
          </div>}
          {(currentForecast?.stale || (error && currentForecast)) && <p className="mt-4 rounded-xl bg-amber-300/15 p-3 text-sm text-amber-100">{currentForecast?.stale ? 'Showing the last saved forecast because the weather provider could not refresh it.' : 'The latest refresh failed; the forecast shown above is the last successfully loaded version.'}</p>}
        </section>

        {error && (
          <div className="mt-5 flex flex-col justify-between gap-3 rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-900 sm:flex-row sm:items-center">
            <p role="alert">{error}</p>
            <button className="min-h-10 self-start rounded-lg bg-rose-900 px-4 font-semibold text-white sm:self-auto" onClick={refreshForecast} type="button">Try again</button>
          </div>
        )}
        {cityError && (
          <div className="mt-5 flex flex-col justify-between gap-3 rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-900 sm:flex-row sm:items-center">
            <p role="alert">{cityError}</p>
            <button className="min-h-10 self-start rounded-lg bg-rose-900 px-4 font-semibold text-white sm:self-auto" onClick={() => setCityRetryKey((value) => value + 1)} type="button">Retry cities</button>
          </div>
        )}

        <RecommendationsPanel city={city} refreshSignal={refreshKey} />

        <section className="mt-10" aria-labelledby="forecast-heading">
          <div className="mb-5 flex items-end justify-between gap-3">
            <div>
              <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-amber-700">A week at a glance</p>
              <h2 id="forecast-heading" className="mt-1 text-2xl font-semibold tracking-tight">The forecast</h2>
            </div>
            <p className="rounded-full border border-stone-200 bg-white/80 px-3 py-1.5 text-[11px] font-medium text-slate-500 sm:text-xs">{city} local time</p>
          </div>
          {loadingForecast && !currentForecast ? (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4" aria-label="Loading weekly forecast">
              {Array.from({ length: 7 }, (_, index) => <div key={index} className="h-48 animate-pulse rounded-2xl bg-white" />)}
            </div>
          ) : currentForecast?.daily?.length ? (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {currentForecast.daily.map((day, index) => <ForecastCard key={day.date} day={day} units={currentForecast.units} featured={index === 0} />)}
            </div>
          ) : !error ? (
            <div className="rounded-2xl border border-dashed border-stone-300 bg-white p-8 text-center text-sm text-slate-600">No forecast is available for this city yet.</div>
          ) : null}
        </section>
        <ShowingsPanel cities={cities} selectedCity={city} />
        <footer className="mt-10 border-t border-stone-200 pt-5 text-xs leading-5 text-slate-500">
          Forecast data from Open-Meteo. Daily badges summarize the day; slot scores use hourly conditions and may change as new forecasts arrive.
        </footer>
      </div>
    </main>
  );
}

export default function App() {
  return <Routes><Route path="*" element={<PlannerPage />} /></Routes>;
}
