import { useEffect, useId, useMemo, useRef, useState } from 'react';

/**
 * Text input with a keyboard-navigable suggestion list.
 * - options: [{ id, label, sub, right }]
 * - value / onChange: the free text
 * - onPick(option): called when a suggestion is chosen
 */
export default function Combobox({
  value, onChange, onPick, options, placeholder, error, inputClassName = '', emptyHint, footer, inputId, ariaLabel, filter = true,
}) {
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const wrap = useRef(null);
  const listId = useId();

  const filtered = useMemo(() => {
    if (!filter) return options;
    const q = String(value || '').trim().toLowerCase();
    if (!q) return options;
    return options.filter((o) => `${o.label} ${o.sub || ''} ${o.search || ''}`.toLowerCase().includes(q));
  }, [options, value, filter]);

  useEffect(() => {
    const onDoc = (e) => { if (wrap.current && !wrap.current.contains(e.target)) setOpen(false); };
    document.addEventListener('mousedown', onDoc);
    return () => document.removeEventListener('mousedown', onDoc);
  }, []);
  useEffect(() => { setActive(0); }, [value]);

  const pick = (o) => {
    onPick(o);
    setOpen(false);
  };

  const onKeyDown = (e) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setOpen(true);
      setActive((a) => Math.min(a + 1, filtered.length - 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActive((a) => Math.max(a - 1, 0));
    } else if (e.key === 'Enter' && open && filtered[active]) {
      e.preventDefault();
      pick(filtered[active]);
    } else if (e.key === 'Escape' && open) {
      e.stopPropagation();
      setOpen(false);
    } else if (e.key === 'Tab') {
      setOpen(false);
    }
  };

  const showList = open && (filtered.length > 0 || emptyHint || footer);

  return (
    <div ref={wrap} className="relative">
      <input
        id={inputId}
        type="text"
        role="combobox"
        aria-label={ariaLabel}
        aria-expanded={showList}
        aria-controls={listId}
        aria-autocomplete="list"
        autoComplete="off"
        value={value}
        placeholder={placeholder}
        onChange={(e) => { onChange(e.target.value); setOpen(true); }}
        onFocus={() => setOpen(true)}
        onKeyDown={onKeyDown}
        className={`block h-10 w-full rounded-lg border bg-white px-3 text-sm text-ink shadow-sm placeholder:text-ink-faint focus:outline-none focus:ring-4 ${error ? 'border-rose-300 focus:border-rose-400 focus:ring-rose-500/15' : 'border-slate-200 focus:border-brand-400 focus:ring-brand-500/15'} ${inputClassName}`}
      />
      {showList && (
        <div id={listId} role="listbox" className="absolute left-0 right-0 top-full z-40 mt-1 max-h-72 min-w-[280px] animate-pop-in overflow-y-auto rounded-xl border border-slate-200 bg-white p-1 shadow-lift">
          {filtered.map((o, i) => (
            <button
              type="button"
              role="option"
              aria-selected={i === active}
              key={o.id}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => pick(o)}
              onMouseEnter={() => setActive(i)}
              className={`flex w-full items-start justify-between gap-3 rounded-lg px-3 py-2 text-left ${i === active ? 'bg-brand-50' : ''}`}
            >
              <span className="min-w-0">
                <span className="block truncate text-sm font-medium text-ink">{o.label}</span>
                {o.sub && <span className="block truncate text-xs text-ink-muted">{o.sub}</span>}
              </span>
              {o.right && <span className="tabular flex-none text-xs font-medium text-ink-soft">{o.right}</span>}
            </button>
          ))}
          {filtered.length === 0 && emptyHint && <p className="px-3 py-2 text-xs text-ink-muted">{emptyHint}</p>}
          {footer && <div className="mt-1 border-t border-slate-100 pt-1">{footer}</div>}
        </div>
      )}
    </div>
  );
}
