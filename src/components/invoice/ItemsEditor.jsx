import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { Plus, Trash2, GripVertical, Package } from 'lucide-react';
import Combobox from './Combobox.jsx';
import Button from '../ui/Button.jsx';
import { GST_PRESETS } from '../../lib/calc.js';
import { formatINR, formatRate, toPaise } from '../../lib/money.js';
import { UNITS, emptyItem } from '../../lib/defaults.js';
import { useStore } from '../../context/StoreContext.jsx';

const cell = 'block h-10 w-full rounded-lg border bg-white px-3 text-sm text-ink shadow-sm placeholder:text-ink-faint focus:outline-none focus:ring-4';
const okCls = 'border-slate-200 focus:border-brand-400 focus:ring-brand-500/15';
const badCls = 'border-rose-300 focus:border-rose-400 focus:ring-rose-500/15';
const numberKeys = (e) => { if (['e', 'E', '+'].includes(e.key)) e.preventDefault(); };

function MiniLabel({ children, htmlFor }) {
  return <label htmlFor={htmlFor} className="mb-1 block text-[11px] font-semibold uppercase tracking-wide text-ink-faint">{children}</label>;
}

function ItemRow({ item, index, line, gstEnabled, errors = {}, onChange, onRemove, canRemove, serviceOptions, services }) {
  const set = (patch) => onChange({ ...item, ...patch });
  const isPreset = !item.gstCustom && GST_PRESETS.map(String).includes(String(Number(item.gstRate || 0)));
  const gstSelect = isPreset ? String(Number(item.gstRate || 0)) : 'custom';
  const id = (k) => `item-${item.id}-${k}`;

  const pickService = (o) => {
    const s = services.find((x) => x.id === o.id);
    if (!s) return;
    set({
      serviceId: s.id, name: s.name, description: s.description || '', rate: s.price ?? '', gstRate: String(s.gstRate ?? item.gstRate),
      unit: s.unit || 'Nos', sac: s.sac || '', gstCustom: !GST_PRESETS.map(String).includes(String(Number(s.gstRate || 0))),
    });
  };

  return (
    <div className="group relative rounded-xl border border-slate-200 bg-white p-4 transition hover:border-slate-300 hover:shadow-card">
      <div className="mb-3 flex items-center justify-between">
        <span className="flex items-center gap-1.5 text-xs font-semibold text-ink-muted">
          <GripVertical className="h-3.5 w-3.5 text-ink-faint" /> Item {index + 1}
        </span>
        <button
          type="button"
          onClick={onRemove}
          disabled={!canRemove}
          className="flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium text-ink-faint transition hover:bg-rose-50 hover:text-rose-600 disabled:pointer-events-none disabled:opacity-0"
          aria-label={`Remove item ${index + 1}`}
        >
          <Trash2 className="h-3.5 w-3.5" /> Remove
        </button>
      </div>

      <div className="grid grid-cols-2 gap-3 md:grid-cols-12">
        <div className="col-span-2 md:col-span-5">
          <MiniLabel htmlFor={id('name')}>Service / Item</MiniLabel>
          <Combobox
            inputId={id('name')}
            value={item.name}
            onChange={(name) => set({ name, serviceId: '' })}
            onPick={pickService}
            options={serviceOptions}
            placeholder="Search saved services or type a custom item"
            error={errors.name}
            emptyHint={item.name ? `“${item.name}” will be added as a custom item.` : 'No saved services yet.'}
            footer={services.length === 0 && (
              <Link to="/services" className="block px-3 py-2 text-xs font-medium text-brand-600 hover:underline">Set up your service library →</Link>
            )}
          />
          {errors.name && <p className="mt-1 text-xs text-rose-600">{errors.name}</p>}
        </div>
        <div className="md:col-span-2">
          <MiniLabel htmlFor={id('qty')}>Qty</MiniLabel>
          <input id={id('qty')} type="number" min="0" step="any" inputMode="decimal" value={item.qty} onKeyDown={numberKeys}
            onChange={(e) => set({ qty: e.target.value })} className={`${cell} ${errors.qty ? badCls : okCls} tabular`} />
          {errors.qty && <p className="mt-1 text-xs text-rose-600">{errors.qty}</p>}
        </div>
        <div className="md:col-span-2">
          <MiniLabel htmlFor={id('unit')}>Unit</MiniLabel>
          <select id={id('unit')} value={item.unit} onChange={(e) => set({ unit: e.target.value })} className={`${cell} ${okCls}`}>
            {[...new Set([...UNITS, item.unit].filter(Boolean))].map((u) => <option key={u}>{u}</option>)}
          </select>
        </div>
        <div className="col-span-2 md:col-span-3">
          <MiniLabel htmlFor={id('rate')}>Unit Price</MiniLabel>
          <div className="relative">
            <span className="pointer-events-none absolute inset-y-0 left-3 flex items-center text-sm text-ink-faint">₹</span>
            <input id={id('rate')} type="number" min="0" step="0.01" inputMode="decimal" placeholder="0.00" value={item.rate} onKeyDown={numberKeys}
              onChange={(e) => set({ rate: e.target.value })} className={`${cell} ${errors.rate ? badCls : okCls} tabular pl-7`} />
          </div>
          {errors.rate && <p className="mt-1 text-xs text-rose-600">{errors.rate}</p>}
        </div>

        <div className="col-span-2 md:col-span-5">
          <MiniLabel htmlFor={id('desc')}>Description</MiniLabel>
          <textarea id={id('desc')} rows={2} value={item.description} placeholder="Optional details shown on the invoice"
            onChange={(e) => set({ description: e.target.value })} className={`${cell} ${okCls} h-auto min-h-[40px] resize-y py-2 leading-snug`} />
        </div>
        <div className="md:col-span-2">
          <MiniLabel htmlFor={id('sac')}>HSN / SAC</MiniLabel>
          <input id={id('sac')} value={item.sac || ''} placeholder="998314" onChange={(e) => set({ sac: e.target.value.replace(/[^0-9A-Za-z]/g, '').slice(0, 10) })} className={`${cell} ${okCls}`} />
        </div>
        <div className="md:col-span-2">
          <MiniLabel htmlFor={id('disc')}>Discount</MiniLabel>
          <div className="flex">
            <input id={id('disc')} type="number" min="0" step="0.01" placeholder="0" value={item.discount} onKeyDown={numberKeys}
              onChange={(e) => set({ discount: e.target.value })} className={`${cell} ${errors.discount ? badCls : okCls} tabular rounded-r-none`} />
            <button
              type="button"
              onClick={() => set({ discountType: item.discountType === 'percent' ? 'amount' : 'percent' })}
              className="h-10 flex-none rounded-r-lg border border-l-0 border-slate-200 bg-slate-50 px-2.5 text-sm font-semibold text-ink-soft hover:bg-slate-100"
              aria-label="Toggle discount type between percent and rupees"
              title="Switch between % and ₹"
            >
              {item.discountType === 'percent' ? '%' : '₹'}
            </button>
          </div>
          {errors.discount && <p className="mt-1 text-xs text-rose-600">{errors.discount}</p>}
        </div>
        <div className="col-span-2 md:col-span-3">
          <MiniLabel htmlFor={id('gst')}>GST</MiniLabel>
          <div className="flex gap-2">
            <select
              id={id('gst')}
              disabled={!gstEnabled}
              value={gstEnabled ? gstSelect : '0'}
              onChange={(e) => (e.target.value === 'custom'
                ? set({ gstCustom: true })
                : set({ gstRate: e.target.value, gstCustom: false }))}
              className={`${cell} ${okCls} min-w-0 flex-1`}
            >
              <option value="0">No GST</option>
              {GST_PRESETS.filter(Boolean).map((r) => <option key={r} value={String(r)}>{r}%</option>)}
              <option value="custom">Custom…</option>
            </select>
            {gstEnabled && gstSelect === 'custom' && (
              <div className="relative w-24">
                <input type="number" min="0" max="100" step="0.01" aria-label="Custom GST percentage" value={item.gstRate} onKeyDown={numberKeys}
                  onChange={(e) => set({ gstRate: e.target.value })} className={`${cell} ${errors.gst ? badCls : okCls} tabular pr-7`} />
                <span className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-sm text-ink-faint">%</span>
              </div>
            )}
          </div>
          {errors.gst && <p className="mt-1 text-xs text-rose-600">{errors.gst}</p>}
        </div>
      </div>

      <div className="mt-3 flex flex-wrap items-center justify-end gap-x-5 gap-y-1 border-t border-dashed border-slate-200 pt-3 text-[13px]">
        {line.discount > 0 && <span className="text-ink-muted">Discount <b className="tabular font-medium text-ink-soft">-{formatINR(line.discount)}</b></span>}
        <span className="text-ink-muted">Taxable <b className="tabular font-medium text-ink-soft">{formatINR(line.taxable)}</b></span>
        {gstEnabled && <span className="text-ink-muted">GST {formatRate(line.gstCenti)}% <b className="tabular font-medium text-ink-soft">{formatINR(line.tax)}</b></span>}
        <span className="text-ink-muted">Total <b className="tabular text-[15px] font-semibold text-ink">{formatINR(line.total)}</b></span>
      </div>
    </div>
  );
}

export default function ItemsEditor({ items, lines, gstEnabled, errors, defaultGst, onChange }) {
  const { services } = useStore();
  const serviceOptions = useMemo(() => services.map((s) => ({
    id: s.id,
    label: s.name,
    sub: s.description,
    right: s.price ? `${formatINR(toPaise(s.price))} · ${s.gstRate || 0}%` : `${s.gstRate || 0}% GST`,
  })), [services]);

  const update = (idx, item) => onChange(items.map((it, i) => (i === idx ? item : it)));
  const remove = (idx) => onChange(items.filter((_, i) => i !== idx));
  const add = () => {
    onChange([...items, emptyItem(defaultGst)]);
    setTimeout(() => {
      const inputs = document.querySelectorAll('[id^="item-"][id$="-name"]');
      inputs[inputs.length - 1]?.focus();
    }, 30);
  };

  return (
    <div className="space-y-3">
      {items.map((item, i) => (
        <ItemRow
          key={item.id}
          item={item}
          index={i}
          line={lines[i]}
          gstEnabled={gstEnabled}
          errors={errors?.[item.id]}
          onChange={(it) => update(i, it)}
          onRemove={() => remove(i)}
          canRemove={items.length > 1}
          serviceOptions={serviceOptions}
          services={services}
        />
      ))}
      <div className="flex flex-wrap items-center gap-2">
        <Button variant="soft" icon={Plus} onClick={add}>Add item</Button>
        {services.length === 0 && (
          <Link to="/services" className="inline-flex items-center gap-1.5 text-[13px] font-medium text-ink-muted hover:text-brand-600">
            <Package className="h-3.5 w-3.5" /> Save frequently used services to fill items faster
          </Link>
        )}
      </div>
    </div>
  );
}
