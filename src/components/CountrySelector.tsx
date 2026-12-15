import React, { useMemo, useRef, useState, useEffect } from 'react';
import { ChevronDown, Globe, Search } from 'lucide-react';
import { WORLD_COUNTRIES, getCountryByCode } from '../data/countries';

interface CountrySelectorProps {
  value: string;
  onChange: (countryCode: string) => void;
}

export const CountrySelector: React.FC<CountrySelectorProps> = ({ value, onChange }) => {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const containerRef = useRef<HTMLDivElement>(null);

  const selected = useMemo(() => getCountryByCode(value), [value]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return WORLD_COUNTRIES;
    return WORLD_COUNTRIES.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        c.code.toLowerCase().includes(q) ||
        c.currencyCode.toLowerCase().includes(q) ||
        c.currencySymbol.toLowerCase().includes(q) ||
        c.dialCode.includes(q)
    ).sort((a, b) => {
      const score = (c: (typeof WORLD_COUNTRIES)[number]) => {
        const name = c.name.toLowerCase();
        const code = c.code.toLowerCase();
        if (code === q || name === q) return 0;
        if (name.startsWith(q)) return 1;
        if (code.startsWith(q) || c.currencyCode.toLowerCase().startsWith(q)) return 2;
        return 3;
      };
      return score(a) - score(b);
    });
  }, [query]);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        className="w-full min-h-[44px] flex items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-left text-sm text-slate-900 hover:border-slate-300 focus:outline-none focus:ring-2 focus:ring-[#006AFF]/20 focus:border-[#006AFF]"
      >
        <span className="flex items-center gap-2.5 truncate">
          <Globe className="w-4 h-4 text-slate-400 shrink-0" />
          <span className="font-medium truncate">{selected.name}</span>
          <span className="text-slate-400">·</span>
          <span className="font-mono-num text-xs font-semibold text-[#006AFF] shrink-0">
            {selected.currencySymbol} {selected.currencyCode}
          </span>
        </span>
        <ChevronDown className="w-4 h-4 text-slate-400 shrink-0" />
      </button>

      {open && (
        <div className="absolute z-50 mt-1.5 w-full rounded-xl border border-slate-200 bg-white shadow-xl overflow-hidden">
          <div className="p-2 border-b border-slate-100 flex items-center gap-2 bg-slate-50">
            <Search className="w-4 h-4 text-slate-400 shrink-0 ml-1" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search country, currency, or dial code..."
              autoFocus
              className="w-full bg-transparent text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none py-1"
            />
          </div>
          <div className="max-h-60 overflow-y-auto divide-y divide-slate-100">
            {filtered.length === 0 ? (
              <div className="px-4 py-6 text-center text-xs text-slate-500">No country found</div>
            ) : (
              filtered.map((country) => (
                <button
                  key={country.code}
                  type="button"
                  onClick={() => {
                    onChange(country.code);
                    setOpen(false);
                    setQuery('');
                  }}
                  className={`w-full min-h-[44px] px-3.5 py-2.5 flex items-center justify-between text-left text-sm hover:bg-slate-50 transition-colors ${
                    country.code === selected.code ? 'bg-[#006AFF]/5 text-[#006AFF] font-semibold' : 'text-slate-800'
                  }`}
                >
                  <span className="truncate pr-2">
                    {country.name}{' '}
                    <span className="text-xs text-slate-400 font-normal">({country.dialCode})</span>
                  </span>
                  <span className="font-mono-num text-xs font-semibold shrink-0">
                    {country.currencySymbol} {country.currencyCode}
                  </span>
                </button>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
};
