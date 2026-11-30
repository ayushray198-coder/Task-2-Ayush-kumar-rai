import { useEffect, useId, useRef, useState } from 'react';
import { Check, ChevronDown, MapPin } from 'lucide-react';

export default function CitySelector({
  cities,
  city,
  onChange,
  disabled = false,
  label = 'Planning for',
  className = 'w-full sm:w-56',
  triggerClassName = '',
}) {
  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);
  const rootRef = useRef(null);
  const triggerRef = useRef(null);
  const id = useId().replaceAll(':', '');
  const selectedIndex = Math.max(0, cities.findIndex((item) => item.name === city));
  const options = cities.length ? cities : [{ name: city || 'Toronto' }];
  const listboxId = `${id}-city-options`;

  useEffect(() => {
    if (!open) return undefined;
    const closeOnOutsideClick = (event) => {
      if (!rootRef.current?.contains(event.target)) setOpen(false);
    };
    document.addEventListener('pointerdown', closeOnOutsideClick);
    return () => document.removeEventListener('pointerdown', closeOnOutsideClick);
  }, [open]);

  function chooseCity(name) {
    onChange(name);
    setOpen(false);
    triggerRef.current?.focus();
  }

  function handleKeyDown(event) {
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      if (!open) {
        setActiveIndex(selectedIndex);
        setOpen(true);
      } else setActiveIndex((index) => (index + 1) % options.length);
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      if (!open) {
        setActiveIndex(selectedIndex);
        setOpen(true);
      } else setActiveIndex((index) => (index - 1 + options.length) % options.length);
    } else if (event.key === 'Home' && open) {
      event.preventDefault();
      setActiveIndex(0);
    } else if (event.key === 'End' && open) {
      event.preventDefault();
      setActiveIndex(options.length - 1);
    } else if ((event.key === 'Enter' || event.key === ' ') && open) {
      event.preventDefault();
      chooseCity(options[activeIndex]?.name || city);
    } else if (event.key === 'Escape' && open) {
      event.preventDefault();
      setOpen(false);
    }
  }

  return (
    <div
      className={`relative z-40 ${className}`}
      ref={rootRef}
      onBlur={(event) => {
        if (!rootRef.current?.contains(event.relatedTarget)) setOpen(false);
      }}
    >
      {label && <span className="mb-1.5 ml-1 block text-[10px] font-bold uppercase tracking-[0.16em] text-slate-500">{label}</span>}
      <button
        ref={triggerRef}
        type="button"
        role="combobox"
        aria-label={`Choose city, currently ${city}`}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={listboxId}
        aria-activedescendant={open ? `${id}-city-option-${activeIndex}` : undefined}
        disabled={disabled}
        onClick={() => {
          setActiveIndex(selectedIndex);
          setOpen((value) => !value);
        }}
        onKeyDown={handleKeyDown}
        className={`flex min-h-12 w-full items-center gap-3 rounded-2xl border bg-white px-3.5 text-left shadow-sm transition duration-200 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-amber-500/15 disabled:cursor-wait disabled:opacity-70 ${open ? 'border-amber-400 shadow-md shadow-amber-900/5' : 'border-stone-200 hover:border-amber-300 hover:shadow-md'} ${triggerClassName}`}
      >
        <span className="grid h-8 w-8 shrink-0 place-items-center rounded-xl bg-[#fff5df] text-amber-800"><MapPin size={16} /></span>
        <span className="min-w-0 flex-1 truncate text-sm font-semibold text-slate-900">{city}</span>
        <ChevronDown size={16} className={`shrink-0 text-slate-500 transition-transform duration-200 ${open ? 'rotate-180' : ''}`} />
      </button>
      {open && <div className="city-menu-enter absolute left-0 top-full mt-2 w-full min-w-[15rem] origin-top-left rounded-2xl border border-stone-200 bg-white p-2 shadow-[0_20px_55px_-24px_rgba(26,41,36,0.3)] ring-1 ring-black/[0.03]">
        <p className="px-3 pb-2 pt-1 text-[10px] font-bold uppercase tracking-[0.16em] text-slate-400">Available cities</p>
        <ul id={listboxId} role="listbox" aria-label="Available cities" className="space-y-1">
          {options.map((item, index) => {
            const selected = item.name === city;
            const active = index === activeIndex;
            return <li key={item.name}>
              <button
                id={`${id}-city-option-${index}`}
                type="button"
                role="option"
                aria-selected={selected}
                onMouseDown={(event) => event.preventDefault()}
                onMouseEnter={() => setActiveIndex(index)}
                onClick={() => chooseCity(item.name)}
                className={`flex min-h-11 w-full items-center gap-3 rounded-xl px-3 text-left text-sm transition ${selected ? 'bg-[#edf4ef] font-semibold text-[#18342f]' : active ? 'bg-[#faf7f0] font-medium text-slate-900' : 'text-slate-700 hover:bg-[#faf7f0]'}`}
              >
                <span className={`h-1.5 w-1.5 rounded-full ${selected ? 'bg-emerald-700' : 'bg-stone-300'}`} />
                <span className="flex-1">{item.name}</span>
                {selected && <Check size={16} className="text-emerald-800" aria-hidden="true" />}
              </button>
            </li>;
          })}
        </ul>
      </div>}
    </div>
  );
}
