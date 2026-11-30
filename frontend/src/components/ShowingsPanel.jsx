import { useEffect, useState } from 'react';
import { AlertCircle, CalendarDays, Database, MapPin, Plus, RefreshCw, Trash2 } from 'lucide-react';
import { api } from '../lib/api.js';
import CitySelector from './CitySelector.jsx';

const slots = [
  { label: '10:00 AM – 12:00 PM', start: '10:00', end: '12:00' },
  { label: '12:00 PM – 2:00 PM', start: '12:00', end: '14:00' },
  { label: '2:00 PM – 4:00 PM', start: '14:00', end: '16:00' },
  { label: '4:00 PM – 6:00 PM', start: '16:00', end: '18:00' },
];

const weatherLabels = {
  good: 'Good conditions', caution: 'Caution', poor: 'Poor weather', unknown: 'Forecast pending', unavailable: 'Forecast unavailable',
};
const weatherStyles = {
  good: 'bg-emerald-50 text-emerald-800', caution: 'bg-amber-50 text-amber-800',
  poor: 'bg-rose-50 text-rose-800', unknown: 'bg-slate-100 text-slate-700', unavailable: 'bg-slate-100 text-slate-700',
};

function torontoToday() {
  const values = Object.fromEntries(new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Toronto', year: 'numeric', month: '2-digit', day: '2-digit',
  }).formatToParts(new Date()).map(({ type, value }) => [type, value]));
  return `${values.year}-${values.month}-${values.day}`;
}

function formatShowingDate(date) {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Toronto', weekday: 'short', month: 'short', day: 'numeric', year: 'numeric',
  }).format(new Date(`${date}T12:00:00Z`));
}

function formatSlotTime(value) {
  const [hourString, minuteString = '00'] = value.split(':');
  const date = new Date(`2000-01-01T${hourString}:${minuteString}:00Z`);
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'UTC', hour: 'numeric', minute: '2-digit' }).format(date);
}

export default function ShowingsPanel({ cities, selectedCity }) {
  const [showings, setShowings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [showSchemaHint, setShowSchemaHint] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState('');
  const [saveSuccess, setSaveSuccess] = useState('');
  const [fieldErrors, setFieldErrors] = useState({});
  const [deleteError, setDeleteError] = useState('');
  const [deletingId, setDeletingId] = useState('');
  const [refreshKey, setRefreshKey] = useState(0);
  const [form, setForm] = useState({ propertyAddress: '', city: selectedCity, showingDate: '', slotStart: '10:00', slotEnd: '12:00', agentName: '' });

  useEffect(() => {
    setForm((previous) => ({ ...previous, city: selectedCity }));
  }, [selectedCity]);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setLoadError('');
    setShowSchemaHint(false);
    api.getCached('/showings', {}, 30_000)
      .then(({ data }) => { if (active) setShowings(data.data); })
      .catch((error) => {
        if (active) {
          const status = error.response?.status;
          const message = error.response?.data?.error?.message;
          const schemaMissing = /table .* is missing|schema cache|schema\.sql/i.test(message || '');
          setShowSchemaHint(schemaMissing || status >= 500);
          setLoadError(message && message !== 'An unexpected server error occurred.'
            ? message
            : 'We could not reach your saved-showings data. Check the backend and Supabase setup, then retry.');
        }
      })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [refreshKey]);

  function updateForm(field, value) {
    setForm((previous) => ({ ...previous, [field]: value }));
    setFieldErrors((previous) => ({ ...previous, [field]: undefined, timeSlot: undefined }));
    setSaveError('');
  }

  async function submitShowing(event) {
    event.preventDefault();
    setSaving(true);
    setSaveError('');
    setSaveSuccess('');
    setFieldErrors({});
    try {
      await api.post('/showings', form);
      api.invalidateCache('/showings');
      setForm((previous) => ({ ...previous, propertyAddress: '', showingDate: '', agentName: '' }));
      setSaveSuccess('Showing saved. Its latest weather outlook will appear in your schedule.');
      setRefreshKey((value) => value + 1);
    } catch (error) {
      const apiError = error.response?.data?.error;
      const schemaMissing = /table .* is missing|schema cache|schema\.sql/i.test(apiError?.message || '');
      setSaveError(schemaMissing
        ? 'Supabase tables are not set up yet. Run backend/supabase/schema.sql in the Supabase SQL Editor.'
        : apiError?.message === 'An unexpected server error occurred.' || !apiError?.message
          ? 'Showing could not be saved. Check the backend and Supabase setup, then try again.'
          : apiError.message);
      if (error.response?.status >= 500) setShowSchemaHint(true);
      setFieldErrors(apiError?.details || {});
    } finally {
      setSaving(false);
    }
  }

  async function removeShowing(showing) {
    const confirmed = window.confirm(`Delete the showing at ${showing.property_address}?`);
    if (!confirmed) return;
    setDeletingId(showing.id);
    setDeleteError('');
    try {
      await api.delete(`/showings/${showing.id}`);
      api.invalidateCache('/showings');
      setRefreshKey((value) => value + 1);
    } catch (error) {
      setDeleteError(error.response?.data?.error?.message || 'Showing could not be deleted. Please try again.');
    } finally {
      setDeletingId('');
    }
  }

  return (
    <section className="mt-12 grid items-start gap-5 lg:grid-cols-[minmax(0,0.92fr)_minmax(0,1.08fr)] xl:gap-6" aria-labelledby="showings-heading">
      <div className="relative z-20 rounded-[1.75rem] border border-stone-200/80 bg-white p-5 shadow-[0_16px_45px_-38px_rgba(24,52,47,0.55)] sm:p-7">
        <div aria-hidden="true" className="absolute inset-x-6 top-0 h-1 rounded-b-full bg-gradient-to-r from-amber-200 via-amber-500 to-emerald-800" />
        <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-amber-700">Keep your day organized</p>
        <h2 className="mt-1 text-2xl font-semibold tracking-tight">Save a showing</h2>
        <p className="mt-1 text-sm text-slate-500">Add the appointment and we’ll keep an eye on its forecast.</p>
        <form className="mt-6 space-y-4" onSubmit={submitShowing}>
          <label className="block text-sm font-medium text-slate-700">
            Property address
            <input className="mt-1.5 min-h-12 w-full rounded-xl border border-stone-200 bg-[#fcfbf8] px-3.5 font-normal outline-none transition placeholder:text-slate-400 focus:border-amber-500 focus:bg-white focus:ring-4 focus:ring-amber-500/10" required minLength={5} maxLength={240} value={form.propertyAddress} onChange={(event) => updateForm('propertyAddress', event.target.value)} placeholder="24 Maple Avenue" />
            {fieldErrors.propertyAddress && <span className="mt-1 block text-xs text-rose-700">{fieldErrors.propertyAddress}</span>}
          </label>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="block text-sm font-medium text-slate-700">
              <span className="mb-1.5 block">City</span>
              <CitySelector className="w-full" label={null} cities={cities} city={form.city} onChange={(value) => updateForm('city', value)} disabled={cities.length === 0} triggerClassName="min-h-12 rounded-xl bg-[#fcfbf8] shadow-none hover:bg-white hover:shadow-none" />
              {fieldErrors.city && <span className="mt-1 block text-xs text-rose-700">{fieldErrors.city}</span>}
            </div>
            <label className="block text-sm font-medium text-slate-700">
              Showing date
              <input className="mt-1.5 min-h-12 w-full rounded-xl border border-stone-200 bg-[#fcfbf8] px-3.5 font-normal outline-none transition focus:border-amber-500 focus:bg-white focus:ring-4 focus:ring-amber-500/10" type="date" required min={torontoToday()} value={form.showingDate} onChange={(event) => updateForm('showingDate', event.target.value)} />
              {fieldErrors.showingDate && <span className="mt-1 block text-xs text-rose-700">{fieldErrors.showingDate}</span>}
            </label>
          </div>
          <label className="block text-sm font-medium text-slate-700">
            Showing time
            <select className="mt-1.5 min-h-12 w-full rounded-xl border border-stone-200 bg-[#fcfbf8] px-3.5 font-normal outline-none transition focus:border-amber-500 focus:bg-white focus:ring-4 focus:ring-amber-500/10" value={form.slotStart} onChange={(event) => {
              const slot = slots.find(({ start }) => start === event.target.value);
              updateForm('slotStart', slot.start);
              setForm((previous) => ({ ...previous, slotEnd: slot.end }));
            }}>
              {slots.map((slot) => <option key={slot.start} value={slot.start}>{slot.label}</option>)}
            </select>
            {fieldErrors.timeSlot && <span className="mt-1 block text-xs text-rose-700">{fieldErrors.timeSlot}</span>}
          </label>
          <label className="block text-sm font-medium text-slate-700">
            Agent name
            <input className="mt-1.5 min-h-12 w-full rounded-xl border border-stone-200 bg-[#fcfbf8] px-3.5 font-normal outline-none transition placeholder:text-slate-400 focus:border-amber-500 focus:bg-white focus:ring-4 focus:ring-amber-500/10" required minLength={2} maxLength={100} value={form.agentName} onChange={(event) => updateForm('agentName', event.target.value)} placeholder="Your name" />
            {fieldErrors.agentName && <span className="mt-1 block text-xs text-rose-700">{fieldErrors.agentName}</span>}
          </label>
          {saveError && <p role="alert" className="rounded-xl bg-rose-50 p-3 text-sm text-rose-800">{saveError}</p>}
          <button type="submit" disabled={saving || cities.length === 0} className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#18342f] px-4 font-semibold text-white shadow-sm transition hover:-translate-y-0.5 hover:bg-[#24483f] hover:shadow-md focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-emerald-800/20 disabled:translate-y-0 disabled:opacity-60">
            <Plus size={18} /> {saving ? 'Saving showing…' : 'Save showing'}
          </button>
        </form>
      </div>

      <div className="rounded-[1.75rem] border border-stone-200/80 bg-white p-5 shadow-[0_16px_45px_-38px_rgba(24,52,47,0.55)] sm:p-7">
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.18em] text-amber-700">Your schedule</p>
            <h2 id="showings-heading" className="mt-1 text-xl font-semibold">Upcoming showings</h2>
          </div>
          <button type="button" onClick={() => setRefreshKey((value) => value + 1)} disabled={loading} aria-label="Refresh upcoming showings" className="inline-flex min-h-10 items-center gap-2 rounded-xl border border-stone-300 px-3 text-sm font-medium disabled:opacity-60"><RefreshCw size={15} className={loading ? 'animate-spin' : ''} /><span className="hidden sm:inline">Refresh</span></button>
        </div>
        {loadError && <div className={`mt-5 rounded-2xl border p-4 text-sm ${showSchemaHint ? 'border-amber-200 bg-[#fff9ed] text-amber-950' : 'border-rose-200 bg-rose-50 text-rose-950'}`}>
          <div className="flex gap-3">{showSchemaHint ? <Database className="mt-0.5 shrink-0 text-amber-700" size={19} /> : <AlertCircle className="mt-0.5 shrink-0 text-rose-700" size={19} />}<div className="min-w-0"><p role="alert" className="font-semibold">{showSchemaHint ? 'One-time database setup needed' : 'Saved showings could not load'}</p><p className={`mt-1 leading-5 ${showSchemaHint ? 'text-amber-900/80' : 'text-rose-800'}`}>{loadError}</p>
            {showSchemaHint && <div className="mt-3 flex gap-2 rounded-xl border border-amber-100 bg-white/80 p-3 text-xs leading-5 text-slate-700"><Database size={16} className="mt-0.5 shrink-0 text-amber-700" /><p>Run <code className="rounded bg-amber-50 px-1.5 py-0.5">backend/supabase/schema.sql</code> in Supabase Dashboard → SQL Editor, then refresh this panel.</p></div>}
          </div></div>
          <button type="button" onClick={() => setRefreshKey((value) => value + 1)} className={`mt-3 min-h-10 rounded-xl px-4 font-semibold text-white shadow-sm transition hover:-translate-y-0.5 ${showSchemaHint ? 'bg-[#8b5c17] hover:bg-[#704910]' : 'bg-rose-900 hover:bg-rose-800'}`}>Try again</button>
        </div>}
        {deleteError && <p role="alert" className="mt-4 rounded-xl bg-rose-50 p-3 text-sm text-rose-800">{deleteError}</p>}
        {saveSuccess && <p role="status" className="mt-4 rounded-xl bg-emerald-50 p-3 text-sm text-emerald-900">{saveSuccess}</p>}
        {loading ? <div className="mt-5 space-y-3" aria-label="Loading saved showings">{[1, 2].map((item) => <div key={item} className="h-36 animate-pulse rounded-2xl bg-stone-100" />)}</div> : showings.length ? (
          <div className="mt-5 space-y-3">
            {showings.map((showing) => {
              const weather = showing.weather || { status: 'unknown' };
              return (
                <article key={showing.id} className="rounded-2xl border border-stone-200/80 bg-[#fdfcf9] p-4 transition hover:border-amber-200 hover:shadow-sm">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <h3 className="break-words font-semibold text-slate-900">{showing.property_address}</h3>
                      <p className="mt-1 inline-flex items-center gap-1.5 text-sm text-slate-600"><MapPin size={14} />{showing.city}</p>
                    </div>
                    <button type="button" onClick={() => removeShowing(showing)} disabled={deletingId === showing.id} aria-label={`Delete showing at ${showing.property_address}`} className="inline-flex min-h-10 min-w-10 items-center justify-center rounded-lg text-slate-500 hover:bg-rose-50 hover:text-rose-700 disabled:opacity-50"><Trash2 size={17} /></button>
                  </div>
                  <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2 text-sm text-slate-600">
                    <span className="inline-flex items-center gap-1.5"><CalendarDays size={15} />{formatShowingDate(showing.showing_date)}</span>
                    <span>{formatSlotTime(showing.slot_start)}–{formatSlotTime(showing.slot_end)}</span>
                    <span>Agent: {showing.agent_name}</span>
                  </div>
                  <div className="mt-4 flex flex-wrap items-center gap-2">
                    <span className={`rounded-full px-3 py-1 text-xs font-semibold ${weatherStyles[weather.status] || weatherStyles.unknown}`}>{weather.icon ? `${weather.icon} ` : ''}{weatherLabels[weather.status] || 'Forecast pending'}</span>
                    {weather.temperatureMin !== null && weather.temperatureMin !== undefined && <span className="text-xs text-slate-600">{weather.temperatureMax}° / {weather.temperatureMin}° · {weather.rainChance ?? '—'}% rain</span>}
                  </div>
                  {weather.reasons?.length > 0 && <p className="mt-2 text-xs leading-5 text-slate-600">{weather.reasons.join(' ')}</p>}
                  {weather.stale && <p className="mt-2 text-xs font-medium text-amber-800">Showing the last saved forecast; it may be out of date.</p>}
                  {weather.message && <p className="mt-2 text-xs text-slate-500">{weather.message}</p>}
                </article>
              );
            })}
          </div>
        ) : !loadError && <div className="mt-5 rounded-2xl border border-dashed border-stone-300 p-7 text-center"><CalendarDays className="mx-auto text-slate-400" size={24} /><p className="mt-3 font-medium">No upcoming showings yet</p><p className="mt-1 text-sm text-slate-500">Saved appointments and their weather outlook will show here.</p></div>}
      </div>
    </section>
  );
}
