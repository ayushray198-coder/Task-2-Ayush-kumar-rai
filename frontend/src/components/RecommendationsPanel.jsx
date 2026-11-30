import { useEffect, useState } from 'react';
import { Award, RefreshCw } from 'lucide-react';
import { api } from '../lib/api.js';

function dateLabel(date) {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Toronto', weekday: 'long', month: 'short', day: 'numeric',
  }).format(new Date(`${date}T12:00:00Z`));
}

const statusStyle = {
  good: 'bg-emerald-50 text-emerald-800',
  caution: 'bg-amber-50 text-amber-800',
  poor: 'bg-rose-50 text-rose-800',
  unknown: 'bg-slate-100 text-slate-700',
};

export default function RecommendationsPanel({ city, refreshSignal }) {
  const [recommendations, setRecommendations] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [retryKey, setRetryKey] = useState(0);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');
    api.getCached('/recommendations', { params: { city } }, 10 * 60 * 1000)
      .then(({ data }) => { if (active) setRecommendations(data.data); })
      .catch((requestError) => {
        if (active) setError(requestError.response?.data?.error?.message || 'Recommendations could not be loaded. Please retry.');
      })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [city, retryKey, refreshSignal]);

  function refreshRecommendations() {
    api.invalidateCache('/recommendations');
    api.invalidateCache('/weather');
    setRetryKey((value) => value + 1);
  }

  const current = recommendations?.city === city ? recommendations : null;
  const best = current?.best;
  const poorSlots = current?.rankedSlots.filter((item) => item.status === 'poor') || [];

  return (
    <section className="mt-9" aria-labelledby="recommendations-heading">
      <div className="flex items-end justify-between gap-3">
        <div>
          <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-amber-700">Weather-based picks</p>
          <h2 id="recommendations-heading" className="mt-1 text-2xl font-semibold tracking-tight">Best showing windows</h2>
        </div>
        <button type="button" onClick={refreshRecommendations} disabled={loading} aria-label="Refresh recommendations" className="inline-flex min-h-10 items-center gap-2 rounded-xl border border-stone-200 bg-white px-3 text-sm font-semibold text-slate-700 shadow-sm transition hover:border-amber-300 hover:bg-[#fffaf0] disabled:opacity-60"><RefreshCw size={15} className={loading ? 'animate-spin' : ''} /><span className="hidden sm:inline">Refresh</span></button>
      </div>
      {loading && !current && <div className="mt-4 h-40 animate-pulse rounded-3xl bg-white" aria-label="Loading recommendations" />}
      {error && <div className="mt-4 rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-900"><p role="alert">{error}</p><button type="button" onClick={refreshRecommendations} className="mt-2 font-semibold underline">Try again</button></div>}
      {error && current && <p className="mt-2 text-xs text-amber-800">The latest refresh failed; these are the last loaded recommendations.</p>}
      {current?.stale && <p className="mt-3 rounded-xl bg-amber-50 p-3 text-sm text-amber-900">Recommendations use the last saved forecast, which may be out of date.</p>}
      {!loading && !error && !best && <div className="mt-4 rounded-2xl border border-dashed border-stone-300 bg-white p-6 text-sm text-slate-600">Hourly conditions are not available for a recommended showing window yet.</div>}
      {best && (
        <div className="mt-4 grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.35fr)]">
          <article className="relative isolate overflow-hidden rounded-[1.75rem] bg-[#18342f] p-6 text-white shadow-[0_18px_48px_-32px_rgba(24,52,47,0.8)] sm:p-7">
            <div aria-hidden="true" className="pointer-events-none absolute -right-10 -top-16 -z-10 h-44 w-44 rounded-full border border-amber-100/10 bg-amber-100/[0.035]" />
            <div className="flex items-center gap-2 text-sm font-semibold text-amber-200"><Award size={18} /> Top weather window</div>
            <p className="mt-4 text-sm text-white/70">{dateLabel(best.date)}</p>
            <h3 className="mt-1 text-2xl font-semibold">{best.slot}</h3>
            <div className="mt-4 flex items-baseline gap-2"><span className="text-4xl font-semibold">{best.score}</span><span className="text-sm text-white/65">/ 100 · {best.status}</span></div>
            <ul className="mt-5 space-y-2 text-sm leading-5 text-white/85">{best.reasons.slice(0, 3).map((reason) => <li key={reason}>• {reason}</li>)}</ul>
          </article>
          <div className="rounded-[1.75rem] border border-stone-200/80 bg-white p-5 shadow-[0_16px_45px_-38px_rgba(24,52,47,0.55)] sm:p-6">
            <h3 className="font-semibold">Other top time slots</h3>
            {loading && <p className="mt-1 text-xs text-slate-500">Updating this city’s ranking…</p>}
            <ol className="mt-3 divide-y divide-stone-100">
              {current.rankedSlots.filter((item) => item.score !== null).slice(1, 6).map((item, index) => (
                <li key={`${item.date}-${item.start}`} className="flex items-center gap-3 rounded-xl px-2 py-3 transition hover:bg-[#fbfaf7]">
                  <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-stone-100 text-xs font-semibold text-slate-600">{index + 2}</span>
                  <div className="min-w-0 flex-1"><p className="truncate text-sm font-semibold">{dateLabel(item.date)} · {item.slot}</p><p className="mt-0.5 truncate text-xs text-slate-500">{item.reasons[0]}</p></div>
                  <span className={`rounded-full px-2.5 py-1 text-xs font-bold capitalize ${statusStyle[item.status] || statusStyle.unknown}`}>{item.status} · {item.score}</span>
                </li>
              ))}
            </ol>
            {current.rankedSlots.filter((item) => item.score !== null).length > 6 && <details className="mt-2 border-t border-stone-100 pt-3">
              <summary className="min-h-10 cursor-pointer py-2 text-sm font-semibold text-amber-800">View all {current.rankedSlots.filter((item) => item.score !== null).length} ranked slots</summary>
              <ol className="mt-2 divide-y divide-stone-100">
                {current.rankedSlots.filter((item) => item.score !== null).slice(6).map((item, index) => (
                  <li key={`${item.date}-${item.start}`} className="flex items-center gap-3 py-3">
                    <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-stone-100 text-xs font-semibold text-slate-600">{index + 7}</span>
                    <div className="min-w-0 flex-1"><p className="truncate text-sm font-semibold">{dateLabel(item.date)} · {item.slot}</p><p className="mt-0.5 truncate text-xs text-slate-500">{item.reasons[0]}</p></div>
                    <span className={`rounded-full px-2.5 py-1 text-xs font-bold ${statusStyle[item.status] || statusStyle.unknown}`}>{item.status} · {item.score}</span>
                  </li>
                ))}
              </ol>
            </details>}
          </div>
        </div>
      )}
      {poorSlots.length > 0 && (
        <div className="mt-4 rounded-2xl border border-rose-200 bg-rose-50 p-5">
          <h3 className="font-semibold text-rose-950">Weather risk windows</h3>
          <ul className="mt-3 grid gap-2 sm:grid-cols-2">
            {poorSlots.slice(0, 4).map((item) => (
              <li key={`${item.date}-${item.start}`} className="rounded-xl bg-white/80 p-3 text-sm">
                <div className="flex items-center justify-between gap-2"><span className="font-semibold text-slate-900">{dateLabel(item.date)} · {item.slot}</span><span className="rounded-full bg-rose-100 px-2 py-1 text-xs font-bold text-rose-800">Poor · {item.score}</span></div>
                <p className="mt-1 text-xs leading-5 text-slate-600">{item.reasons[0]}</p>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}
