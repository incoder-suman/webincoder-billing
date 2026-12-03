import { useMemo, useState } from 'react';
import { Package, Plus, Pencil, Trash2, SearchX, Sparkles } from 'lucide-react';
import { Card, EmptyState, PageHeader } from '../components/ui/Card.jsx';
import Button from '../components/ui/Button.jsx';
import Modal from '../components/ui/Modal.jsx';
import { Input, Select, Textarea } from '../components/ui/Field.jsx';
import { SearchInput, IconAction } from '../components/ui/misc.jsx';
import { useStore } from '../context/StoreContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { useConfirm } from '../context/ConfirmContext.jsx';
import { GST_PRESETS } from '../lib/calc.js';
import { UNITS } from '../lib/defaults.js';
import { formatINR, parseScaled, toPaise } from '../lib/money.js';

function ServiceForm({ initial, defaultGst, onCancel, onSave }) {
  const [s, setS] = useState({ name: '', description: '', price: '', gstRate: defaultGst, unit: 'Nos', sac: '', ...initial });
  const isPreset = GST_PRESETS.map(String).includes(String(Number(s.gstRate || 0)));
  const [custom, setCustom] = useState(!isPreset);
  const [errors, setErrors] = useState({});
  const set = (patch) => setS((x) => ({ ...x, ...patch }));

  const submit = (ev) => {
    ev.preventDefault();
    const e = {};
    if (!s.name.trim()) e.name = 'Service name is required.';
    if (s.price !== '' && toPaise(s.price) < 0) e.price = 'Price cannot be negative.';
    const g = parseScaled(s.gstRate, 2);
    if (g < 0 || g > 10000) e.gstRate = 'GST must be between 0 and 100%.';
    setErrors(e);
    if (Object.keys(e).length) return;
    onSave({ ...s, name: s.name.trim(), gstRate: String(s.gstRate || '0') });
  };

  return (
    <form onSubmit={submit} noValidate>
      <div className="grid gap-4 px-6 py-5 sm:grid-cols-2">
        <Input label="Service name" required value={s.name} error={errors.name} onChange={(e) => set({ name: e.target.value })} className="sm:col-span-2" placeholder="e.g. Website Development" />
        <Textarea label="Description" rows={2} value={s.description} onChange={(e) => set({ description: e.target.value })} className="sm:col-span-2" />
        <Input label="Price" type="number" min="0" step="0.01" prefix="₹" value={s.price} error={errors.price} onChange={(e) => set({ price: e.target.value })} inputClassName="tabular" placeholder="0.00" />
        <Select label="Unit" value={s.unit} onChange={(e) => set({ unit: e.target.value })}>
          {[...new Set([...UNITS, s.unit].filter(Boolean))].map((u) => <option key={u}>{u}</option>)}
        </Select>
        <div>
          <Select
            label="Default GST rate"
            value={custom ? 'custom' : String(Number(s.gstRate || 0))}
            error={!custom ? errors.gstRate : undefined}
            onChange={(e) => {
              if (e.target.value === 'custom') setCustom(true);
              else { setCustom(false); set({ gstRate: e.target.value }); }
            }}
          >
            <option value="0">No GST</option>
            {GST_PRESETS.filter(Boolean).map((r) => <option key={r} value={String(r)}>{r}%</option>)}
            <option value="custom">Custom…</option>
          </Select>
          {custom && (
            <Input className="mt-2" type="number" min="0" max="100" step="0.01" suffix="%" aria-label="Custom GST rate" value={s.gstRate} error={errors.gstRate} onChange={(e) => set({ gstRate: e.target.value })} />
          )}
        </div>
        <Input label="HSN / SAC code" hint="Optional" value={s.sac} onChange={(e) => set({ sac: e.target.value.replace(/[^0-9A-Za-z]/g, '').slice(0, 10) })} placeholder="998314" />
      </div>
      <div className="flex justify-end gap-2 border-t border-slate-100 bg-slate-50/60 px-6 py-3.5">
        <Button variant="secondary" onClick={onCancel}>Cancel</Button>
        <Button type="submit">{initial?.id ? 'Save changes' : 'Add service'}</Button>
      </div>
    </form>
  );
}

export default function Services() {
  const { services, prefs, upsertService, deleteService, addStarterServices } = useStore();
  const toast = useToast();
  const confirm = useConfirm();
  const [q, setQ] = useState('');
  const [editing, setEditing] = useState(null);

  const list = useMemo(() => {
    const n = q.trim().toLowerCase();
    const sorted = [...services].sort((a, b) => a.name.localeCompare(b.name));
    return n ? sorted.filter((s) => `${s.name} ${s.description} ${s.sac}`.toLowerCase().includes(n)) : sorted;
  }, [services, q]);

  const save = (s) => {
    const rec = upsertService(s);
    if (rec) {
      toast.success(s.id ? 'Service updated' : 'Service added', rec.name);
      setEditing(null);
    }
  };

  const remove = async (s) => {
    const ok = await confirm({ title: `Delete “${s.name}”?`, message: 'Existing invoices that use this service are not affected.', confirmText: 'Delete service', danger: true });
    if (ok && deleteService(s.id)) toast.success('Service deleted', s.name);
  };

  const starter = () => {
    const n = addStarterServices(prefs.defaultGstRate || '18');
    if (n) toast.success(`${n} services added`, 'Set your prices by editing each service.');
    else toast.info('Already added', 'All starter services are already in your library.');
  };

  return (
    <>
      <PageHeader
        title="Services"
        description="Your service library — pick these when adding invoice items."
        actions={(
          <>
            {services.length > 0 && services.length < 10 && <Button variant="secondary" icon={Sparkles} onClick={starter}>Add common services</Button>}
            <Button icon={Plus} onClick={() => setEditing({})}>Add service</Button>
          </>
        )}
      />
      <Card>
        {services.length === 0 ? (
          <EmptyState
            icon={Package}
            title="Your service library is empty"
            description="Start with common Webincoder services (Website Development, SEO, Hosting and more) and set your own prices, or add your own."
            action={(
              <div className="flex flex-wrap justify-center gap-2">
                <Button icon={Sparkles} onClick={starter}>Add common services</Button>
                <Button variant="secondary" icon={Plus} onClick={() => setEditing({})}>Add custom service</Button>
              </div>
            )}
          />
        ) : (
          <>
            <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-4 sm:px-6">
              <SearchInput value={q} onChange={setQ} placeholder="Search services…" className="w-full sm:max-w-sm" />
              <span className="text-[13px] text-ink-muted">{list.length} of {services.length} services</span>
            </div>
            {list.length === 0 ? (
              <EmptyState icon={SearchX} title="No matching services" description="Try another search term." />
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[720px]">
                  <thead className="table-head">
                    <tr><th>Service</th><th>SAC</th><th>Unit</th><th className="!text-right">Price</th><th className="!text-center">GST</th><th className="!text-right">Actions</th></tr>
                  </thead>
                  <tbody>
                    {list.map((s) => (
                      <tr key={s.id} className="table-row">
                        <td className="max-w-[360px] !whitespace-normal">
                          <div className="font-medium text-ink">{s.name}</div>
                          {s.description && <div className="mt-0.5 line-clamp-1 text-xs text-ink-faint">{s.description}</div>}
                        </td>
                        <td className="tabular text-xs">{s.sac || <span className="text-ink-faint">—</span>}</td>
                        <td className="text-xs">{s.unit}</td>
                        <td className="tabular text-right font-medium text-ink">
                          {s.price !== '' && s.price !== undefined ? formatINR(toPaise(s.price)) : <button type="button" onClick={() => setEditing(s)} className="text-xs font-medium text-amber-600 hover:underline">Set price</button>}
                        </td>
                        <td className="text-center"><span className="rounded-full bg-brand-50 px-2 py-0.5 text-xs font-medium text-brand-700">{Number(s.gstRate || 0)}%</span></td>
                        <td>
                          <div className="flex justify-end gap-0.5">
                            <IconAction icon={Pencil} label="Edit" onClick={() => setEditing(s)} />
                            <IconAction icon={Trash2} label="Delete" danger onClick={() => remove(s)} />
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </>
        )}
      </Card>
      <Modal open={!!editing} onClose={() => setEditing(null)} title={editing?.id ? 'Edit service' : 'Add service'}>
        {editing && <ServiceForm initial={editing} defaultGst={prefs.defaultGstRate || '18'} onCancel={() => setEditing(null)} onSave={save} />}
      </Modal>
    </>
  );
}
