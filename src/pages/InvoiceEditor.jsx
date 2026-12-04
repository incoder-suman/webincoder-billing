import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import {
  ArrowLeft, Eye, Save, Download, Printer, Pencil, X, FileText, UserRound, ListChecks, Wallet, StickyNote, FileQuestion, Users,
} from 'lucide-react';
import { Card, CardHeader, EmptyState } from '../components/ui/Card.jsx';
import Button from '../components/ui/Button.jsx';
import { Input, Select, Textarea, Toggle } from '../components/ui/Field.jsx';
import Combobox from '../components/invoice/Combobox.jsx';
import ItemsEditor from '../components/invoice/ItemsEditor.jsx';
import ScaledSheet from '../components/invoice/ScaledSheet.jsx';
import { useStore } from '../context/StoreContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { useConfirm } from '../context/ConfirmContext.jsx';
import { useInvoiceOutput } from '../context/InvoiceOutputContext.jsx';
import { calcInvoice, resolveTaxType } from '../lib/calc.js';
import { formatINR, formatRate, parseScaled, toPaise, paiseToRupeeString } from '../lib/money.js';
import { addDays, toISODate } from '../lib/dates.js';
import { STATES, isValidGstin, stateFromGstin } from '../lib/states.js';
import { emptyItem, uid } from '../lib/defaults.js';
import { parseInvoiceNumber } from '../lib/invoiceNumber.js';

const EMPTY_CLIENT = { name: '', company: '', gstin: '', phone: '', email: '', address: '', state: '', pin: '' };
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function Segmented({ value, onChange, options, ariaLabel }) {
  return (
    <div role="radiogroup" aria-label={ariaLabel} className="inline-flex w-full rounded-lg bg-slate-100 p-1">
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          role="radio"
          aria-checked={value === o.value}
          onClick={() => onChange(o.value)}
          className={`flex-1 whitespace-nowrap rounded-md px-3 py-1.5 text-[13px] font-medium transition ${value === o.value ? 'bg-white text-ink shadow-sm' : 'text-ink-muted hover:text-ink'}`}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

function validate(inv, totals, { isNumberTaken }) {
  const e = {};
  const items = {};
  if (!inv.number.trim()) e.number = 'Invoice number is required.';
  else if (isNumberTaken(inv.number.trim(), inv.id)) e.number = 'This invoice number is already used.';
  if (!inv.invoiceDate) e.invoiceDate = 'Choose the invoice date.';
  if (!inv.dueDate) e.dueDate = 'Choose a due date.';
  else if (inv.invoiceDate && inv.dueDate < inv.invoiceDate) e.dueDate = 'Due date cannot be before the invoice date.';
  if (!inv.client.name.trim() && !inv.client.company.trim()) e.clientName = 'Enter the client or company name.';
  if (inv.client.gstin && !isValidGstin(inv.client.gstin)) e.clientGstin = 'GSTIN should be 15 characters, e.g. 07ABCDE1234F1Z5.';
  if (inv.client.email && !EMAIL_RE.test(inv.client.email)) e.clientEmail = 'Enter a valid email address.';
  if (inv.client.pin && !/^\d{6}$/.test(inv.client.pin)) e.clientPin = 'PIN code should be 6 digits.';
  if (inv.invoiceType === 'tax' && !inv.placeOfSupply) e.placeOfSupply = 'Select the place of supply.';
  if (!inv.items.length) e.items = 'Add at least one item.';
  inv.items.forEach((it) => {
    const ie = {};
    if (!it.name.trim()) ie.name = 'Item name is required.';
    if (parseScaled(it.qty, 3) <= 0) ie.qty = 'Must be more than 0.';
    if (String(it.rate).trim() === '') ie.rate = 'Enter a price.';
    else if (toPaise(it.rate) < 0) ie.rate = 'Price cannot be negative.';
    if (it.discountType === 'percent' && parseScaled(it.discount, 2) > 10000) ie.discount = 'Max 100%.';
    if (inv.invoiceType === 'tax') {
      const g = parseScaled(it.gstRate, 2);
      if (g < 0 || g > 10000) ie.gst = 'GST must be 0–100%.';
    }
    if (Object.keys(ie).length) items[it.id] = ie;
  });
  if (Object.keys(items).length) e.itemErrors = items;
  if (inv.status === 'partial') {
    const paid = toPaise(inv.amountPaid);
    if (paid <= 0) e.amountPaid = 'Enter the amount received.';
    else if (paid >= totals.grandTotal) e.amountPaid = 'For full payment, choose “Paid”.';
  }
  return e;
}

export default function InvoiceEditor() {
  const { id } = useParams();
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const store = useStore();
  const { invoices, clients, business, prefs, saveInvoice, upsertClient, peekInvoiceNumber, isNumberTaken } = store;
  const toast = useToast();
  const confirm = useConfirm();
  const { viewFor, downloadPdf, print, busy } = useInvoiceOutput();

  const existing = id ? invoices.find((i) => i.id === id) : null;
  const isEdit = !!id;

  const initial = useMemo(() => {
    if (existing) return { ...existing, client: { ...EMPTY_CLIENT, ...existing.client }, items: existing.items.map((it) => ({ ...it })) };
    const today = toISODate();
    const base = {
      id: '',
      number: peekInvoiceNumber(new Date().getFullYear()),
      invoiceDate: today,
      dueDate: addDays(today, prefs.defaultDueDays || 15),
      invoiceType: 'tax',
      taxMode: 'auto',
      status: 'unpaid',
      amountPaid: '',
      roundOff: !!prefs.roundOffDefault,
      clientId: '',
      client: { ...EMPTY_CLIENT },
      placeOfSupply: '',
      items: [emptyItem(prefs.defaultGstRate)],
      notes: prefs.defaultNotes || '',
      terms: prefs.defaultTerms || '',
    };
    const from = params.get('from') && invoices.find((i) => i.id === params.get('from'));
    if (from) {
      return {
        ...base,
        invoiceType: from.invoiceType,
        taxMode: from.taxMode,
        roundOff: from.roundOff,
        clientId: from.clientId,
        client: { ...EMPTY_CLIENT, ...from.client },
        placeOfSupply: from.placeOfSupply,
        items: from.items.map((it) => ({ ...it, id: uid() })),
        notes: from.notes,
        terms: from.terms,
      };
    }
    const c = params.get('client') && clients.find((x) => x.id === params.get('client'));
    if (c) {
      return {
        ...base,
        clientId: c.id,
        client: { ...EMPTY_CLIENT, name: c.name || '', company: c.company || '', gstin: c.gstin || '', phone: c.phone || '', email: c.email || '', address: c.address || '', state: c.state || '', pin: c.pin || '' },
        placeOfSupply: c.state || '',
      };
    }
    return base;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  const [inv, setInv] = useState(initial);
  const [mode, setMode] = useState('edit'); // 'edit' | 'preview'
  const [errors, setErrors] = useState({});
  const [showErrors, setShowErrors] = useState(false);
  const [saveClient, setSaveClient] = useState(!initial.clientId);
  const [numberTouched, setNumberTouched] = useState(isEdit);
  const [posTouched, setPosTouched] = useState(isEdit || !!initial.placeOfSupply);
  const [saving, setSaving] = useState(false);
  const savedRef = useRef(false);

  useEffect(() => { setInv(initial); setMode('edit'); setErrors({}); setShowErrors(false); setSaveClient(!initial.clientId); }, [initial]);

  const dirty = JSON.stringify(inv) !== JSON.stringify(initial);
  const totals = useMemo(() => calcInvoice(inv, business.state), [inv, business.state]);
  const detectedTax = resolveTaxType('auto', business.state, inv.placeOfSupply);

  // Live validation once the user has tried to save.
  useEffect(() => {
    if (showErrors) setErrors(validate(inv, totals, { isNumberTaken }));
  }, [inv, totals, showErrors, isNumberTaken]);

  // Warn before closing the tab with unsaved changes.
  useEffect(() => {
    const handler = (e) => {
      if (dirty && !savedRef.current) {
        e.preventDefault();
        e.returnValue = '';
      }
    };
    window.addEventListener('beforeunload', handler);
    return () => window.removeEventListener('beforeunload', handler);
  }, [dirty]);

  const set = (patch) => setInv((s) => ({ ...s, ...patch }));
  const setClient = (patch) => setInv((s) => {
    const client = { ...s.client, ...patch };
    const next = { ...s, client };
    if ('state' in patch && !posTouched) next.placeOfSupply = patch.state;
    return next;
  });

  const onInvoiceDate = (date) => {
    setInv((s) => {
      const next = { ...s, invoiceDate: date };
      if (s.invoiceDate && s.dueDate && date) {
        const gap = Math.round((new Date(`${s.dueDate}T00:00:00`) - new Date(`${s.invoiceDate}T00:00:00`)) / 86400000);
        next.dueDate = addDays(date, Math.max(gap, 0));
      }
      // Keep the auto-generated number in sync with the invoice year.
      if (!numberTouched && !isEdit && date) {
        const y = Number(date.slice(0, 4));
        const parsed = parseInvoiceNumber(s.number, prefs.invoicePrefix || 'WEB');
        if (!parsed || parsed.year !== y) next.number = peekInvoiceNumber(y);
      }
      return next;
    });
  };

  const clientOptions = useMemo(() => clients.map((c) => ({
    id: c.id,
    label: c.company || c.name,
    sub: [c.company ? c.name : '', c.state, c.gstin].filter(Boolean).join(' · '),
    search: `${c.name} ${c.company} ${c.gstin} ${c.phone} ${c.email}`,
  })), [clients]);

  const pickClient = (o) => {
    const c = clients.find((x) => x.id === o.id);
    if (!c) return;
    setInv((s) => ({
      ...s,
      clientId: c.id,
      client: { ...EMPTY_CLIENT, name: c.name || '', company: c.company || '', gstin: c.gstin || '', phone: c.phone || '', email: c.email || '', address: c.address || '', state: c.state || '', pin: c.pin || '' },
      placeOfSupply: c.state || s.placeOfSupply,
    }));
    setPosTouched(false);
    setSaveClient(false);
  };

  const clearClient = () => {
    setInv((s) => ({ ...s, clientId: '', client: { ...EMPTY_CLIENT }, placeOfSupply: '' }));
    setSaveClient(true);
    setPosTouched(false);
  };

  const runValidation = () => {
    const e = validate(inv, totals, { isNumberTaken });
    setErrors(e);
    setShowErrors(true);
    if (Object.keys(e).length) {
      setMode('edit');
      const count = Object.keys(e).filter((k) => k !== 'itemErrors').length
        + Object.values(e.itemErrors || {}).reduce((n, ie) => n + Object.keys(ie).length, 0);
      toast.error('Please fix the highlighted fields', `${count} ${count === 1 ? 'issue needs' : 'issues need'} your attention.`);
      setTimeout(() => document.querySelector('[aria-invalid="true"]')?.focus(), 60);
      return false;
    }
    return true;
  };

  const normalized = useCallback(() => {
    const amountPaid = inv.status === 'paid' ? paiseToRupeeString(totals.grandTotal) : inv.status === 'unpaid' ? '' : inv.amountPaid;
    return {
      ...inv,
      number: inv.number.trim(),
      amountPaid,
      client: { ...inv.client, gstin: inv.client.gstin.trim().toUpperCase() },
      items: inv.items.map((it) => ({ ...it, gstRate: inv.invoiceType === 'regular' ? it.gstRate : String(it.gstRate || '0') })),
    };
  }, [inv, totals.grandTotal]);

  const save = useCallback(() => {
    if (saving) return;
    if (!runValidation()) return;
    setSaving(true);
    try {
      const data = normalized();
      let clientId = data.clientId;
      if (!clientId && saveClient) {
        const rec = upsertClient({ ...data.client });
        if (rec) clientId = rec.id;
      } else if (clientId && saveClient) {
        const prev = clients.find((c) => c.id === clientId);
        if (prev) upsertClient({ ...prev, ...data.client });
      }
      const record = saveInvoice({ ...data, clientId });
      if (record) {
        savedRef.current = true;
        toast.success(isEdit ? 'Invoice updated' : 'Invoice saved', `${record.number} · ${formatINR(totals.grandTotal)}`);
        navigate(`/invoices/${record.id}`, { replace: true });
      }
    } finally {
      setSaving(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [inv, totals, saveClient, saving, clients]);

  // Ctrl/Cmd + S saves.
  useEffect(() => {
    const onKey = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
        e.preventDefault();
        save();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [save]);

  const cancel = async () => {
    if (dirty) {
      const ok = await confirm({ title: 'Discard changes?', message: 'You have unsaved changes on this invoice.', confirmText: 'Discard', danger: true });
      if (!ok) return;
    }
    savedRef.current = true;
    navigate(isEdit ? `/invoices/${id}` : '/');
  };

  const exportDraft = (fn) => {
    if (!runValidation()) return;
    fn({ ...normalized(), id: inv.id || 'draft' });
  };

  if (isEdit && !existing) {
    return (
      <Card>
        <EmptyState icon={FileQuestion} title="Invoice not found" description="It may have been deleted." action={<Button onClick={() => navigate('/invoices')}>Back to invoices</Button>} />
      </Card>
    );
  }

  const e = showErrors ? errors : {};
  const view = mode === 'preview' ? viewFor(normalized()) : null;

  const summaryRows = [
    ['Subtotal', formatINR(totals.subtotal)],
    totals.discount > 0 && ['Discount', `-${formatINR(totals.discount)}`],
    totals.gstEnabled && ['Taxable amount', formatINR(totals.taxable)],
    totals.gstEnabled && totals.taxType === 'intra' && ['CGST', formatINR(totals.cgst)],
    totals.gstEnabled && totals.taxType === 'intra' && ['SGST', formatINR(totals.sgst)],
    totals.gstEnabled && totals.taxType === 'inter' && ['IGST', formatINR(totals.igst)],
    totals.roundOff !== 0 && ['Round off', `${totals.roundOff > 0 ? '+' : '-'}${formatINR(Math.abs(totals.roundOff))}`],
  ].filter(Boolean);

  return (
    <>
      {/* header */}
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <button type="button" onClick={cancel} className="flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 bg-white text-ink-muted shadow-sm hover:text-ink" aria-label="Back">
            <ArrowLeft className="h-4 w-4" />
          </button>
          <div>
            <h1 className="text-2xl font-semibold tracking-tight text-ink">{isEdit ? `Edit ${existing.number}` : 'Create Invoice'}</h1>
            <p className="mt-0.5 text-sm text-ink-muted">
              {mode === 'preview' ? 'This is exactly how your PDF and printout will look.' : 'Fill in the details — totals update as you type.'}
              <span className="ml-2 hidden text-xs text-ink-faint sm:inline">Ctrl + S to save</span>
            </p>
          </div>
        </div>
        <div className="inline-flex rounded-lg bg-white p-1 shadow-sm ring-1 ring-slate-200">
          {[['edit', 'Edit', Pencil], ['preview', 'Preview', Eye]].map(([m, label, Icon]) => (
            <button key={m} type="button" onClick={() => setMode(m)}
              className={`flex items-center gap-1.5 rounded-md px-3.5 py-1.5 text-sm font-medium transition ${mode === m ? 'bg-brand-500 text-white shadow-sm' : 'text-ink-muted hover:text-ink'}`}>
              <Icon className="h-4 w-4" /> {label}
            </button>
          ))}
        </div>
      </div>

      {mode === 'preview' ? (
        <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_280px]">
          <div className="rounded-2xl bg-slate-200/50 p-3 sm:p-8">
            <ScaledSheet view={view} />
          </div>
          <div className="space-y-3 xl:sticky xl:top-8 xl:self-start">
            <Card className="p-5">
              <p className="text-[13px] font-medium text-ink-muted">Grand Total</p>
              <p className="tabular mt-1 text-3xl font-semibold tracking-tight text-ink">{formatINR(totals.grandTotal)}</p>
              <p className="mt-1 text-xs text-ink-faint">{view.fileName}</p>
              <div className="mt-5 grid gap-2">
                <Button icon={Save} loading={saving} onClick={save} className="justify-center">Save Invoice</Button>
                <Button variant="secondary" icon={Download} loading={busy === (inv.id || 'draft')} onClick={() => exportDraft(downloadPdf)} className="justify-center">Download PDF</Button>
                <Button variant="secondary" icon={Printer} onClick={() => exportDraft(print)} className="justify-center">Print</Button>
                <Button variant="secondary" icon={Pencil} onClick={() => setMode('edit')} className="justify-center">Edit Invoice</Button>
                <Button variant="ghost" icon={X} onClick={cancel} className="justify-center">Cancel</Button>
              </div>
            </Card>
            {!dirty && isEdit ? null : <p className="px-1 text-xs text-ink-faint">Unsaved draft — remember to save.</p>}
          </div>
        </div>
      ) : (
        <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_340px]">
          <div className="min-w-0 space-y-6">
            {/* details */}
            <Card>
              <CardHeader icon={FileText} title="Invoice details" description="Numbering, dates and tax type" />
              <div className="grid gap-4 p-5 sm:grid-cols-2 sm:p-6 lg:grid-cols-3">
                <Input label="Invoice number" required value={inv.number} error={e.number}
                  help={!isEdit && !numberTouched ? 'Auto-generated · never reused' : undefined}
                  onChange={(ev) => { setNumberTouched(true); set({ number: ev.target.value.toUpperCase() }); }} inputClassName="font-semibold tabular" />
                <Input type="date" label="Invoice date" required value={inv.invoiceDate} error={e.invoiceDate} onChange={(ev) => onInvoiceDate(ev.target.value)} />
                <Input type="date" label="Due date" required value={inv.dueDate} error={e.dueDate} onChange={(ev) => set({ dueDate: ev.target.value })} />
                <div>
                  <p className="mb-1.5 text-[13px] font-medium text-ink-soft">Invoice type</p>
                  <Segmented ariaLabel="Invoice type" value={inv.invoiceType} onChange={(v) => set({ invoiceType: v })}
                    options={[{ value: 'tax', label: 'GST Invoice' }, { value: 'regular', label: 'Non-GST' }]} />
                </div>
                <Select label="Place of supply" required={inv.invoiceType === 'tax'} value={inv.placeOfSupply} error={e.placeOfSupply}
                  onChange={(ev) => { setPosTouched(true); set({ placeOfSupply: ev.target.value }); }} disabled={inv.invoiceType !== 'tax'}>
                  <option value="">Select state…</option>
                  {STATES.map((s) => <option key={s.code} value={s.name}>{s.name} ({s.code})</option>)}
                </Select>
                <div>
                  <p className="mb-1.5 text-[13px] font-medium text-ink-soft">GST type</p>
                  <Segmented ariaLabel="GST type" value={inv.taxMode} onChange={(v) => set({ taxMode: v })}
                    options={[{ value: 'auto', label: 'Auto' }, { value: 'intra', label: 'CGST+SGST' }, { value: 'inter', label: 'IGST' }]} />
                  <p className="mt-1 text-xs text-ink-faint">
                    {inv.invoiceType !== 'tax' ? 'Not applicable for non-GST invoices.'
                      : inv.taxMode === 'auto'
                        ? `Detected: ${detectedTax === 'inter' ? 'IGST (inter-state)' : 'CGST + SGST (intra-state)'} · business in ${business.state || '—'}`
                        : 'Manual override active.'}
                  </p>
                </div>
              </div>
            </Card>

            {/* client */}
            <Card>
              <CardHeader icon={UserRound} title="Bill to" description="Choose a saved client or enter new details"
                actions={inv.clientId && <Button size="sm" variant="ghost" icon={X} onClick={clearClient}>Clear</Button>} />
              <div className="p-5 sm:p-6">
                {clients.length > 0 && (
                  <div className="mb-5">
                    <p className="mb-1.5 text-[13px] font-medium text-ink-soft">Saved clients</p>
                    <ClientSearch options={clientOptions} onPick={pickClient} />
                  </div>
                )}
                <div className="grid gap-4 sm:grid-cols-2">
                  <Input label="Client name" value={inv.client.name} error={e.clientName} onChange={(ev) => setClient({ name: ev.target.value })} placeholder="Contact person" />
                  <Input label="Company name" value={inv.client.company} onChange={(ev) => setClient({ company: ev.target.value })} placeholder="Business / organisation" />
                  <Input label="GSTIN" value={inv.client.gstin} error={e.clientGstin} hint="Optional"
                    onChange={(ev) => {
                      const g = ev.target.value.toUpperCase().replace(/\s/g, '').slice(0, 15);
                      const st = stateFromGstin(g);
                      setClient(st && !inv.client.state ? { gstin: g, state: st } : { gstin: g });
                    }} placeholder="07ABCDE1234F1Z5" inputClassName="uppercase tabular" />
                  <Input label="Phone" type="tel" value={inv.client.phone} onChange={(ev) => setClient({ phone: ev.target.value })} placeholder="+91" />
                  <Input label="Email" type="email" value={inv.client.email} error={e.clientEmail} onChange={(ev) => setClient({ email: ev.target.value })} className="sm:col-span-2" />
                  <Textarea label="Billing address" rows={2} value={inv.client.address} onChange={(ev) => setClient({ address: ev.target.value })} className="sm:col-span-2" />
                  <Select label="State" value={inv.client.state} onChange={(ev) => setClient({ state: ev.target.value })}>
                    <option value="">Select state…</option>
                    {STATES.map((s) => <option key={s.code} value={s.name}>{s.name}</option>)}
                  </Select>
                  <Input label="PIN code" inputMode="numeric" value={inv.client.pin} error={e.clientPin} onChange={(ev) => setClient({ pin: ev.target.value.replace(/\D/g, '').slice(0, 6) })} />
                </div>
                <label className="mt-4 flex cursor-pointer items-center gap-2.5 text-sm text-ink-soft">
                  <input type="checkbox" className="h-4 w-4 rounded border-slate-300 text-brand-500 accent-[#0F97C0]" checked={saveClient} onChange={(ev) => setSaveClient(ev.target.checked)} />
                  {inv.clientId ? 'Also update the saved client with these details' : 'Save this client for future invoices'}
                </label>
              </div>
            </Card>

            {/* items */}
            <Card>
              <CardHeader icon={ListChecks} title="Items" description="Services or products on this invoice" />
              <div className="p-4 sm:p-6">
                {e.items && <p className="mb-3 text-sm text-rose-600">{e.items}</p>}
                <ItemsEditor
                  items={inv.items}
                  lines={totals.lines}
                  gstEnabled={totals.gstEnabled}
                  errors={e.itemErrors}
                  defaultGst={prefs.defaultGstRate}
                  onChange={(items) => set({ items })}
                />
              </div>
            </Card>

            {/* notes */}
            <Card>
              <CardHeader icon={StickyNote} title="Notes & terms" description="Shown at the bottom of the invoice" />
              <div className="grid gap-4 p-5 sm:p-6 md:grid-cols-2">
                <Textarea label="Notes" rows={3} value={inv.notes} onChange={(ev) => set({ notes: ev.target.value })} placeholder="e.g. Thank you for your business!" />
                <Textarea label="Terms & conditions" rows={3} value={inv.terms} onChange={(ev) => set({ terms: ev.target.value })} />
              </div>
            </Card>
          </div>

          {/* summary sidebar */}
          <div className="space-y-4 xl:sticky xl:top-8 xl:self-start">
            <Card>
              <CardHeader icon={Wallet} title="Summary" />
              <div className="p-5">
                <dl className="space-y-2.5 text-sm">
                  {summaryRows.map(([k, v]) => (
                    <div key={k} className="flex justify-between gap-3">
                      <dt className="text-ink-muted">{k}</dt>
                      <dd className="tabular text-ink">{v}</dd>
                    </div>
                  ))}
                </dl>
                {totals.gstEnabled && totals.taxGroups.length > 1 && (
                  <p className="mt-2 text-xs text-ink-faint">Mixed rates: {totals.taxGroups.map((g) => `${formatRate(g.gstCenti)}%`).join(', ')}</p>
                )}
                <div className="mt-4 rounded-xl bg-gradient-to-br from-brand-500 to-brand-700 px-4 py-3.5 text-white shadow-md shadow-brand-600/20">
                  <p className="text-xs font-medium uppercase tracking-wider text-white/75">Grand Total</p>
                  <p className="tabular mt-0.5 text-2xl font-semibold tracking-tight">{formatINR(totals.grandTotal)}</p>
                </div>
                <div className="mt-4">
                  <Toggle checked={!!inv.roundOff} onChange={(v) => set({ roundOff: v })} label="Round off total" description="Round the grand total to the nearest rupee" />
                </div>

                <div className="mt-5 border-t border-slate-100 pt-5">
                  <p className="mb-1.5 text-[13px] font-medium text-ink-soft">Payment status</p>
                  <Segmented ariaLabel="Payment status" value={inv.status} onChange={(v) => set({ status: v })}
                    options={[{ value: 'unpaid', label: 'Unpaid' }, { value: 'partial', label: 'Partial' }, { value: 'paid', label: 'Paid' }]} />
                  {inv.payments?.length > 0 && (
                    <p className="mt-2 text-xs text-ink-faint">{inv.payments.length} {inv.payments.length === 1 ? 'payment is' : 'payments are'} recorded for this invoice. To keep the history accurate, record or delete payments from the invoice page.</p>
                  )}
                  {inv.status === 'partial' && (
                    <Input className="mt-3" label="Amount paid" type="number" min="0" step="0.01" prefix="₹" value={inv.amountPaid} error={e.amountPaid}
                      onChange={(ev) => set({ amountPaid: ev.target.value })} inputClassName="tabular" />
                  )}
                  <dl className="mt-4 space-y-2 text-sm">
                    <div className="flex justify-between"><dt className="text-ink-muted">Amount paid</dt><dd className="tabular text-emerald-600">{formatINR(totals.amountPaid)}</dd></div>
                    <div className="flex justify-between font-semibold"><dt className="text-ink">Balance due</dt><dd className="tabular text-ink">{formatINR(totals.balanceDue)}</dd></div>
                  </dl>
                </div>
              </div>
              <div className="grid gap-2 border-t border-slate-100 p-4">
                <Button icon={Save} size="lg" loading={saving} onClick={save} className="justify-center">Save Invoice</Button>
                <div className="grid grid-cols-2 gap-2">
                  <Button variant="secondary" icon={Eye} onClick={() => setMode('preview')} className="justify-center">Preview</Button>
                  <Button variant="ghost" onClick={cancel} className="justify-center">Cancel</Button>
                </div>
              </div>
            </Card>
            {clients.length === 0 && (
              <p className="flex items-center gap-2 px-1 text-xs text-ink-faint"><Users className="h-3.5 w-3.5" /> Clients you bill are saved automatically.</p>
            )}
          </div>
        </div>
      )}
    </>
  );
}

function ClientSearch({ options, onPick }) {
  const [q, setQ] = useState('');
  return (
    <Combobox
      value={q}
      onChange={setQ}
      onPick={(o) => { onPick(o); setQ(''); }}
      options={options}
      ariaLabel="Search saved clients"
      placeholder="Search by name, company, GSTIN or phone…"
      emptyHint="No saved client matches. Enter the details below."
    />
  );
}
