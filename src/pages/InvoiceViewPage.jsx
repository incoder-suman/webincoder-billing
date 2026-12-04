import { useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Pencil, Download, Printer, Trash2, CheckCircle2, FileQuestion, Copy, Wallet, X } from 'lucide-react';
import { Card, EmptyState } from '../components/ui/Card.jsx';
import Button from '../components/ui/Button.jsx';
import { StatusBadge } from '../components/ui/misc.jsx';
import Modal from '../components/ui/Modal.jsx';
import { Input, Select } from '../components/ui/Field.jsx';
import { useConfirm } from '../context/ConfirmContext.jsx';
import ScaledSheet from '../components/invoice/ScaledSheet.jsx';
import { useStore } from '../context/StoreContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { useInvoiceOutput } from '../context/InvoiceOutputContext.jsx';
import { useInvoiceActions } from '../hooks/useInvoiceActions.js';
import { formatINR, paiseToRupeeString, toPaise } from '../lib/money.js';
import { formatDate, toISODate } from '../lib/dates.js';
import { PAYMENT_METHODS, addPaymentPatch, markPaidPatch, paymentSummary, removePaymentPatch } from '../lib/payments.js';

function RecordPaymentModal({ open, onClose, invoice, totals, onSave }) {
  const [form, setForm] = useState(null);
  const [error, setError] = useState('');
  const f = form || { date: toISODate(), amount: paiseToRupeeString(totals.balanceDue), method: 'UPI', reference: '', note: '' };
  const set = (patch) => { setForm({ ...f, ...patch }); setError(''); };
  const close = () => { setForm(null); setError(''); onClose(); };
  const submit = (e) => {
    e.preventDefault();
    try {
      onSave(addPaymentPatch(invoice, totals, f));
      setForm(null);
    } catch (err) {
      setError(err.message);
    }
  };
  return (
    <Modal open={open} onClose={close} size="sm" title="Record payment" description={`${invoice.number} · Balance due ${formatINR(totals.balanceDue)}`}
      footer={(
        <>
          <Button variant="secondary" onClick={close}>Cancel</Button>
          <Button type="submit" form="record-payment" icon={Wallet}>Save payment</Button>
        </>
      )}>
      <form id="record-payment" onSubmit={submit} className="grid gap-4 px-6 py-5 sm:grid-cols-2">
        <Input label="Amount received" required type="number" min="0" step="0.01" prefix="₹" inputClassName="tabular" value={f.amount}
          error={error} onChange={(e) => set({ amount: e.target.value })} />
        <Input label="Payment date" required type="date" value={f.date} max={toISODate()} onChange={(e) => set({ date: e.target.value })} />
        <Select label="Method" value={f.method} onChange={(e) => set({ method: e.target.value })}>
          {PAYMENT_METHODS.map((m) => <option key={m} value={m}>{m}</option>)}
        </Select>
        <Input label="Reference" hint="Optional" placeholder="UTR / cheque no." value={f.reference} onChange={(e) => set({ reference: e.target.value })} />
        <Input className="sm:col-span-2" label="Note" hint="Optional" value={f.note} onChange={(e) => set({ note: e.target.value })} />
      </form>
    </Modal>
  );
}

export default function InvoiceViewPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { invoices, updateInvoice } = useStore();
  const toast = useToast();
  const confirm = useConfirm();
  const [paying, setPaying] = useState(false);
  const { viewFor } = useInvoiceOutput();
  const { download, print, remove, busy } = useInvoiceActions();
  const invoice = invoices.find((i) => i.id === id);
  const view = useMemo(() => (invoice ? viewFor(invoice) : null), [invoice, viewFor]);

  if (!invoice) {
    return (
      <Card>
        <EmptyState
          icon={FileQuestion}
          title="Invoice not found"
          description="It may have been deleted."
          action={<Button onClick={() => navigate('/invoices')}>Back to invoices</Button>}
        />
      </Card>
    );
  }

  const t = view.totals;
  const pay = paymentSummary(invoice, t);
  const markPaid = async () => {
    const ok = await confirm({
      title: `Mark ${invoice.number} as paid?`,
      message: <p>A payment of <b>{formatINR(t.balanceDue)}</b> dated today will be added to the payment history. To record a different date or amount, use <b>Record payment</b>.</p>,
      confirmText: 'Mark as paid',
    });
    if (ok && updateInvoice(invoice.id, markPaidPatch(invoice, t))) toast.success('Marked as paid', invoice.number);
  };
  const savePayment = (patch) => {
    if (updateInvoice(invoice.id, patch)) {
      setPaying(false);
      toast.success('Payment recorded', `${invoice.number} · ${patch.status === 'paid' ? 'Fully paid' : 'Partially paid'}`);
    }
  };
  const deletePayment = async (p) => {
    const ok = await confirm({
      title: 'Delete this payment?',
      message: <p>The payment of <b>{formatINR(toPaise(p.amount))}</b> on {formatDate(p.date)} will be removed and the balance due will increase.</p>,
      confirmText: 'Delete payment',
      danger: true,
    });
    const patch = ok && removePaymentPatch(invoice, t, p.id);
    if (patch && updateInvoice(invoice.id, patch)) toast.success('Payment deleted', invoice.number);
  };

  return (
    <>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <Link to="/invoices" className="flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 bg-white text-ink-muted shadow-sm hover:text-ink" aria-label="Back to invoices">
            <ArrowLeft className="h-4 w-4" />
          </Link>
          <div>
            <div className="flex items-center gap-2.5">
              <h1 className="text-2xl font-semibold tracking-tight text-ink">{invoice.number}</h1>
              <StatusBadge status={view.status} />
            </div>
            <p className="mt-0.5 text-sm text-ink-muted">{view.billTo.name} · {formatDate(invoice.invoiceDate)}</p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          {view.status !== 'paid' && t.balanceDue > 0 && <Button variant="secondary" icon={Wallet} onClick={() => setPaying(true)}>Record payment</Button>}
          {view.status !== 'paid' && <Button variant="secondary" icon={CheckCircle2} onClick={markPaid}>Mark as Paid</Button>}
          <Button variant="secondary" icon={Pencil} onClick={() => navigate(`/invoices/${invoice.id}/edit`)}>Edit</Button>
          <Button variant="secondary" icon={Copy} onClick={() => navigate(`/invoices/new?from=${invoice.id}`)}>Duplicate</Button>
          <Button variant="secondary" icon={Printer} onClick={() => print(invoice)}>Print</Button>
          <Button icon={Download} loading={busy === invoice.id} onClick={() => download(invoice)}>Download PDF</Button>
        </div>
      </div>

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_300px]">
        <div className="rounded-2xl bg-slate-200/50 p-3 sm:p-8">
          <ScaledSheet view={view} />
        </div>
        <div className="space-y-4">
          <Card className="p-5">
            <p className="text-[13px] font-medium text-ink-muted">Grand Total</p>
            <p className="tabular mt-1 text-3xl font-semibold tracking-tight text-ink">{formatINR(t.grandTotal)}</p>
            <dl className="mt-4 space-y-2.5 border-t border-slate-100 pt-4 text-sm">
              <div className="flex justify-between"><dt className="text-ink-muted">Taxable</dt><dd className="tabular text-ink">{formatINR(t.taxable)}</dd></div>
              <div className="flex justify-between"><dt className="text-ink-muted">Tax</dt><dd className="tabular text-ink">{formatINR(t.tax)}</dd></div>
              <div className="flex justify-between"><dt className="text-ink-muted">Paid</dt><dd className="tabular text-emerald-600">{formatINR(t.amountPaid)}</dd></div>
              <div className="flex justify-between font-semibold"><dt className="text-ink">Balance due</dt><dd className="tabular text-ink">{formatINR(t.balanceDue)}</dd></div>
            </dl>
          </Card>
          <Card className="p-5 text-sm">
            <div className="flex items-center justify-between">
              <p className="text-[13px] font-semibold text-ink">Payment history</p>
              {t.balanceDue > 0 && <button type="button" onClick={() => setPaying(true)} className="text-[13px] font-medium text-brand-600 hover:text-brand-700">+ Add</button>}
            </div>
            {pay.history.length === 0 && pay.earlier === 0 ? (
              <p className="mt-2 text-[13px] text-ink-muted">No payments recorded yet.</p>
            ) : (
              <ul className="mt-3 space-y-2.5">
                {pay.earlier > 0 && (
                  <li className="flex justify-between gap-3">
                    <span className="text-ink-muted">Earlier payment<span className="block text-xs text-ink-faint">Before payment history was kept</span></span>
                    <span className="tabular text-emerald-600">{formatINR(pay.earlier)}</span>
                  </li>
                )}
                {pay.history.map((p) => (
                  <li key={p.id} className="group flex justify-between gap-3">
                    <span className="min-w-0 text-ink">
                      {formatDate(p.date)}
                      <span className="block truncate text-xs text-ink-faint">{[p.method, p.reference, p.note].filter(Boolean).join(' · ') || '—'}</span>
                    </span>
                    <span className="flex items-start gap-1.5">
                      <span className="tabular text-emerald-600">{formatINR(toPaise(p.amount))}</span>
                      <button type="button" onClick={() => deletePayment(p)} className="rounded p-0.5 text-ink-faint opacity-60 hover:bg-rose-50 hover:text-rose-600 hover:opacity-100" aria-label={`Delete payment of ${p.amount}`}>
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </span>
                  </li>
                ))}
              </ul>
            )}
            {pay.mismatch && <p className="mt-3 rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-800">The paid amount was changed in the invoice editor and no longer matches these payments.</p>}
          </Card>
          <Card className="p-5 text-sm">
            <dl className="space-y-2.5">
              <div className="flex justify-between gap-3"><dt className="text-ink-muted">Invoice date</dt><dd className="text-ink">{formatDate(invoice.invoiceDate)}</dd></div>
              <div className="flex justify-between gap-3"><dt className="text-ink-muted">Due date</dt><dd className="text-ink">{formatDate(invoice.dueDate)}</dd></div>
              <div className="flex justify-between gap-3"><dt className="text-ink-muted">Type</dt><dd className="text-ink">{invoice.invoiceType === 'regular' ? 'Non-GST' : 'GST Tax Invoice'}</dd></div>
              {t.gstEnabled && <div className="flex justify-between gap-3"><dt className="text-ink-muted">GST</dt><dd className="text-ink">{t.taxType === 'inter' ? 'IGST' : 'CGST + SGST'}</dd></div>}
              <div className="flex justify-between gap-3"><dt className="text-ink-muted">Items</dt><dd className="text-ink">{invoice.items.length}</dd></div>
            </dl>
            <p className="mt-4 border-t border-slate-100 pt-3 text-xs text-ink-faint">PDF file: {view.fileName}</p>
          </Card>
          <RecordPaymentModal open={paying} onClose={() => setPaying(false)} invoice={invoice} totals={t} onSave={savePayment} />
          <Button variant="danger-ghost" icon={Trash2} className="w-full justify-center" onClick={() => remove(invoice, () => navigate('/invoices'))}>
            Delete invoice
          </Button>
        </div>
      </div>
    </>
  );
}
