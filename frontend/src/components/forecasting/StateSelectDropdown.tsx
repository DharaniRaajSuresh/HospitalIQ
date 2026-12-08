import { useState } from 'react';
import { ChevronDown, Search, X } from 'lucide-react';

interface Props {
  options: string[];
  value: string;
  onChange: (v: string) => void;
  placeholder: string;
}

const REGION_GROUPS = [
  { label: 'North', states: ['Delhi', 'Haryana', 'Himachal Pradesh', 'Jammu and Kashmir', 'Punjab', 'Rajasthan', 'Uttarakhand', 'Uttar Pradesh', 'Chandigarh'] },
  { label: 'South', states: ['Andhra Pradesh', 'Karnataka', 'Kerala', 'Tamil Nadu', 'Telangana', 'Puducherry', 'Andaman and Nicobar'] },
  { label: 'East', states: ['Bihar', 'Jharkhand', 'Odisha', 'West Bengal'] },
  { label: 'West', states: ['Goa', 'Gujarat', 'Maharashtra'] },
  { label: 'Northeast', states: ['Arunachal Pradesh', 'Assam', 'Manipur', 'Meghalaya', 'Mizoram', 'Nagaland', 'Sikkim', 'Tripura'] },
];

export default function StateSelectDropdown({ options, value, onChange, placeholder }: Props) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState('');

  const filtered = options.filter((o) => o.toLowerCase().includes(search.toLowerCase()));

  return (
    <div className="relative">
      <button
        onClick={() => setOpen(!open)}
        className="w-full flex items-center justify-between bg-[var(--color-bg-primary)] border border-[var(--color-border)] rounded-lg px-3 py-2.5 text-base text-left focus:border-[var(--color-accent-cyan)] outline-none transition-colors"
      >
        <span style={{ color: value ? 'var(--color-text-primary)' : 'var(--color-text-muted)' }}>
          {value || placeholder}
        </span>
        <ChevronDown className="w-3.5 h-3.5 text-[var(--color-text-muted)]" />
      </button>
      {open && (
        <>
          <div className="fixed inset-0 z-40" onClick={() => setOpen(false)} />
          <div className="absolute top-full mt-1 left-0 right-0 z-50 rounded-xl border border-[var(--color-border-strong)] bg-[#0B1220] shadow-2xl overflow-hidden max-h-[300px] flex flex-col">
            <div className="flex items-center gap-2 px-3 py-2 border-b border-[var(--color-border-subtle)]">
              <Search className="w-3.5 h-3.5 text-[var(--color-text-muted)]" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search states..."
                className="flex-1 bg-transparent text-base text-[var(--color-text-primary)] outline-none placeholder-[var(--color-text-muted)]"
                autoFocus
              />
              {search && (
                <X className="w-3 h-3 text-[var(--color-text-muted)] cursor-pointer" onClick={() => setSearch('')} />
              )}
            </div>
            <div className="overflow-y-auto flex-1">
              {filtered.length === 0 ? (
                <p className="text-sm text-[var(--color-text-muted)] text-center py-6">No states match "{search}"</p>
              ) : search ? (
                filtered.map((s) => (
                  <button
                    key={s}
                    onClick={() => {
                      onChange(s);
                      setOpen(false);
                      setSearch('');
                    }}
                    className={`w-full text-left px-3 py-2 text-base transition-colors ${
                      s === value
                        ? 'text-[var(--color-accent-cyan)] bg-[var(--color-surface-2)]'
                        : 'text-[var(--color-text-secondary)] hover:bg-[var(--color-surface-1)]'
                    }`}
                  >
                    {s}
                  </button>
                ))
              ) : (
                REGION_GROUPS.map((g) => {
                  const match = g.states.filter((s) => options.includes(s));
                  if (match.length === 0) return null;
                  return (
                    <div key={g.label}>
                      <p className="px-3 py-1.5 text-[10px] font-mono text-[var(--color-text-muted)] uppercase tracking-wider">
                        {g.label}
                      </p>
                      {match.map((s) => (
                        <button
                          key={s}
                          onClick={() => {
                            onChange(s);
                            setOpen(false);
                          }}
                          className={`w-full text-left px-3 py-2 text-base transition-colors flex items-center gap-2 ${
                            s === value
                              ? 'text-[var(--color-accent-cyan)] bg-[var(--color-surface-2)]'
                              : 'text-[var(--color-text-secondary)] hover:bg-[var(--color-surface-1)]'
                          }`}
                        >
                          <span
                            className="w-1.5 h-1.5 rounded-full bg-[var(--color-accent-emerald)]"
                            style={{ opacity: options.includes(s) ? 1 : 0.3 }}
                          />
                          {s}
                        </button>
                      ))}
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
