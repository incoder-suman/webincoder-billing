import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Users, Plus, Pencil, Trash2, SearchX, FilePlus2, Mail, Phone } from 'lucide-react';
import { Card, EmptyState, PageHeader } from '../components/ui/Card.jsx';
import Button from '../components/ui/Button.jsx';
import Modal from '../components/ui/Modal.jsx';
import { Input, Select, Textarea } from '../components/ui/Field.jsx';
import { SearchInput, IconAction } from '../components/ui/misc.jsx';
import { useStore } from '../context/StoreContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { useConfirm } from '../context/ConfirmContext.jsx';
import { STATES, isValidGstin, stateFromGstin } from '../lib/states.js';

const EMPTY = { name: '', company: '', gstin: '', phone: '', email: '', address: '', state: '', pin: '' };
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function ClientForm({ initial, onCancel, onSave }) {
  const [c, setC] = useState({ ...EMPTY, ...initial });
  const [errors, setErrors] = useState({});
  const set = (patch) => setC((s) => ({ ...s, ...patch }));

  const submit = (ev) => {
    ev.preventDefault();
    const e = {};
    if (!c.name.trim() && !c.company.trim()) e.name = 'Enter a client or company name.';
    if (c.gstin && !isValidGstin(c.gstin)) e.gstin = 'GSTIN should be 15 characters, e.g. 07ABCDE1234F1Z5.';
    if (c.email && !EMAIL_RE.test(c.email)) e.email = 'Enter a valid email address.';
    if (c.pin && !/^\d{6}$/.test(c.pin)) e.pin = 'PIN code should be 6 digits.';
    setErrors(e);
    if (Object.keys(e).length) return;
    onSave({ ...c, name: c.name.trim(), company: c.company.trim(), gstin: c.gstin.trim().toUpperCase() });
  };

  return (
    <form onSubmit={submit} noValidate>
      <div className="grid gap-4 px-6 py-5 sm:grid-cols-2">
        <Input label="Client name" value={c.name} error={errors.name} onChange={(e) => set({ name: e.target.value })} placeholder="Contact person" />
        <Input label="Company name" value={c.company} onChange={(e) => set({ company: e.target.value })} />
        <Input
          label="GSTIN"
          hint="Optional"
          value={c.gstin}
          error={errors.gstin}
          inputClassName="uppercase tabular"
          placeholder="07ABCDE1234F1Z5"
          onChange={(e) => {
            const g = e.target.value.toUpperCase().replace(/\s/g, '').slice(0, 15);
            const st = stateFromGstin(g);
            set(st && !c.state ? { gstin: g, state: st } : { gstin: g });
          }}
        />
        <Input label="Phone" type="tel" value={c.phone} onChange={(e) => set({ phone: e.target.value })} />
        <Input label="Email" type="email" value={c.email} error={errors.email} onChange={(e) => set({ email: e.target.value })} className="sm:col-span-2" />
        <Textarea label="Billing address" rows={3} value={c.address} onChange={(e) => set({ address: e.target.value })} className="sm:col-span-2" />
        <Select label="State" value={c.state} onChange={(e) => set({ state: e.target.value })}>
          <option value="">Select state…</option>
          {STATES.map((s) => <option key={s.code} value={s.name}>{s.name}</option>)}
        </Select>
        <Input label="PIN code" inputMode="numeric" value={c.pin} error={errors.pin} onChange={(e) => set({ pin: e.target.value.replace(/\D/g, '').slice(0, 6) })} />
      </div>
      <div className="flex justify-end gap-2 border-t border-slate-100 bg-slate-50/60 px-6 py-3.5">
        <Button variant="secondary" onClick={onCancel}>Cancel</Button>
        <Button type="submit">{initial?.id ? 'Save changes' : 'Add client'}</Button>
      </div>
    </form>
  );
}

export default function Clients() {
  const { clients, invoices, upsertClient, deleteClient } = useStore();
  const toast = useToast();
  const confirm = useConfirm();
  const navigate = useNavigate();
  const [q, setQ] = useState('');
  const [editing, setEditing] = useState(null); // null | {} | client

  const usage = useMemo(() => {
    const m = {};
    invoices.forEach((i) => { if (i.clientId) m[i.clientId] = (m[i.clientId] || 0) + 1; });
    return m;
  }, [invoices]);

  const list = useMemo(() => {
    const n = q.trim().toLowerCase();
    const sorted = [...clients].sort((a, b) => (a.company || a.name).localeCompare(b.company || b.name));
    if (!n) return sorted;
    return sorted.filter((c) => [c.name, c.company, c.gstin, c.phone, c.email, c.state].join(' ').toLowerCase().includes(n));
  }, [clients, q]);

  const save = (c) => {
    const rec = upsertClient(c);
    if (rec) {
      toast.success(c.id ? 'Client updated' : 'Client added', rec.company || rec.name);
      setEditing(null);
    }
  };

  const remove = async (c) => {
    const ok = await confirm({
      title: `Delete ${c.company || c.name}?`,
      message: usage[c.id]
        ? `This client is used on ${usage[c.id]} invoice(s). Those invoices keep their saved client details.`
        : 'This client will be removed from your saved clients.',
      confirmText: 'Delete client',
      danger: true,
    });
    if (ok && deleteClient(c.id)) toast.success('Client deleted', c.company || c.name);
  };

  return (
    <>
      <PageHeader
        title="Clients"
        description="Saved clients auto-fill their details on new invoices."
        actions={<Button icon={Plus} onClick={() => setEditing({})}>Add client</Button>}
      />
      <Card>
        {clients.length === 0 ? (
          <EmptyState icon={Users} title="No clients yet" description="Add clients once and pick them in seconds when invoicing." action={<Button icon={Plus} onClick={() => setEditing({})}>Add your first client</Button>} />
        ) : (
          <>
            <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-4 sm:px-6">
              <SearchInput value={q} onChange={setQ} placeholder="Search clients…" className="w-full sm:max-w-sm" />
              <span className="text-[13px] text-ink-muted">{list.length} of {clients.length} clients</span>
            </div>
            {list.length === 0 ? (
              <EmptyState icon={SearchX} title="No matching clients" description="Try a different name, GSTIN or phone number." />
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[760px]">
                  <thead className="table-head">
                    <tr><th>Client</th><th>GSTIN</th><th>Contact</th><th>Location</th><th>Invoices</th><th className="!text-right">Actions</th></tr>
                  </thead>
                  <tbody>
                    {list.map((c) => (
                      <tr key={c.id} className="table-row">
                        <td className="max-w-[260px]">
                          <div className="flex items-center gap-3">
                            <div className="flex h-9 w-9 flex-none items-center justify-center rounded-full bg-gradient-to-br from-brand-100 to-brand-50 text-sm font-semibold text-brand-700">
                              {(c.company || c.name || '?')[0].toUpperCase()}
                            </div>
                            <div className="min-w-0">
                              <div className="truncate font-medium text-ink">{c.company || c.name}</div>
                              {c.company && c.name && <div className="truncate text-xs text-ink-faint">{c.name}</div>}
                            </div>
                          </div>
                        </td>
                        <td className="tabular text-xs">{c.gstin || <span className="text-ink-faint">—</span>}</td>
                        <td className="text-xs">
                          {c.phone && <div className="flex items-center gap-1.5"><Phone className="h-3 w-3 text-ink-faint" />{c.phone}</div>}
                          {c.email && <div className="mt-0.5 flex items-center gap-1.5"><Mail className="h-3 w-3 text-ink-faint" />{c.email}</div>}
                          {!c.phone && !c.email && <span className="text-ink-faint">—</span>}
                        </td>
                        <td className="text-xs">{[c.state, c.pin].filter(Boolean).join(' – ') || <span className="text-ink-faint">—</span>}</td>
                        <td><span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs font-medium text-ink-soft">{usage[c.id] || 0}</span></td>
                        <td>
                          <div className="flex justify-end gap-0.5">
                            <IconAction icon={FilePlus2} label="New invoice" onClick={() => navigate(`/invoices/new?client=${c.id}`)} />
                            <IconAction icon={Pencil} label="Edit" onClick={() => setEditing(c)} />
                            <IconAction icon={Trash2} label="Delete" danger onClick={() => remove(c)} />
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

      <Modal open={!!editing} onClose={() => setEditing(null)} title={editing?.id ? 'Edit client' : 'Add client'} description="Details are copied onto invoices you create for this client.">
        {editing && <ClientForm initial={editing} onCancel={() => setEditing(null)} onSave={save} />}
      </Modal>
    </>
  );
}
