import { Search, X } from 'lucide-react';

const STATUS = {
  paid: { label: 'Paid', cls: 'bg-emerald-50 text-emerald-700 ring-emerald-600/15', dot: 'bg-emerald-500' },
  unpaid: { label: 'Unpaid', cls: 'bg-slate-100 text-slate-700 ring-slate-500/15', dot: 'bg-slate-400' },
  partial: { label: 'Partially Paid', cls: 'bg-amber-50 text-amber-700 ring-amber-600/15', dot: 'bg-amber-500' },
  overdue: { label: 'Overdue', cls: 'bg-rose-50 text-rose-700 ring-rose-600/15', dot: 'bg-rose-500' },
};

export function StatusBadge({ status }) {
  const s = STATUS[status] || STATUS.unpaid;
  return (
    <span className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ring-inset ${s.cls}`}>
      <span className={`h-1.5 w-1.5 rounded-full ${s.dot}`} />
      {s.label}
    </span>
  );
}

export function SearchInput({ value, onChange, placeholder = 'Search…', className = '' }) {
  return (
    <div className={`relative ${className}`}>
      <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-faint" />
      <input
        type="search"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        aria-label={placeholder}
        className="h-10 w-full rounded-lg border border-slate-200 bg-white pl-9 pr-8 text-sm text-ink shadow-sm placeholder:text-ink-faint focus:border-brand-400 focus:outline-none focus:ring-4 focus:ring-brand-500/15 [&::-webkit-search-cancel-button]:hidden"
      />
      {value && (
        <button type="button" onClick={() => onChange('')} className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1 text-ink-faint hover:text-ink" aria-label="Clear search">
          <X className="h-3.5 w-3.5" />
        </button>
      )}
    </div>
  );
}

/** Small icon button with an accessible label and hover tooltip. */
export function IconAction({ icon: Icon, label, onClick, danger = false, disabled = false, busy = false }) {
  return (
    <span className="group/tt relative inline-flex">
      <button
        type="button"
        onClick={onClick}
        disabled={disabled || busy}
        aria-label={label}
        className={`flex h-8 w-8 items-center justify-center rounded-lg transition focus:outline-none focus-visible:ring-4 disabled:opacity-40 ${danger
          ? 'text-ink-faint hover:bg-rose-50 hover:text-rose-600 focus-visible:ring-rose-500/20'
          : 'text-ink-muted hover:bg-brand-50 hover:text-brand-600 focus-visible:ring-brand-500/20'}`}
      >
        <Icon className={`h-4 w-4 ${busy ? 'animate-pulse' : ''}`} />
      </button>
      <span className="pointer-events-none absolute bottom-full left-1/2 z-30 mb-1.5 -translate-x-1/2 whitespace-nowrap rounded-md bg-slate-900 px-2 py-1 text-[11px] font-medium text-white opacity-0 shadow transition group-hover/tt:opacity-100">
        {label}
      </span>
    </span>
  );
}

export function Spinner({ className = 'h-5 w-5' }) {
  return <span className={`inline-block animate-spin rounded-full border-2 border-brand-200 border-t-brand-500 ${className}`} />;
}
