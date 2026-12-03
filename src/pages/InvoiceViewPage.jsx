import { useMemo } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Pencil, Download, Printer, Trash2, CheckCircle2, FileQuestion, Copy } from 'lucide-react';
import { Card, EmptyState } from '../components/ui/Card.jsx';
import Button from '../components/ui/Button.jsx';
import { StatusBadge } from '../components/ui/misc.jsx';
import ScaledSheet from '../components/invoice/ScaledSheet.jsx';
import { useStore } from '../context/StoreContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { useInvoiceOutput } from '../context/InvoiceOutputContext.jsx';
import { useInvoiceActions } from '../hooks/useInvoiceActions.js';
import { formatINR, paiseToRupeeString } from '../lib/money.js';
import { formatDate } from '../lib/dates.js';

export default function InvoiceViewPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { invoices, updateInvoice } = useStore();
  const toast = useToast();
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
  const markPaid = () => {
    if (updateInvoice(invoice.id, { status: 'paid', amountPaid: paiseToRupeeString(t.grandTotal) })) {
      toast.success('Marked as paid', invoice.number);
    }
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
            <dl className="space-y-2.5">
              <div className="flex justify-between gap-3"><dt className="text-ink-muted">Invoice date</dt><dd className="text-ink">{formatDate(invoice.invoiceDate)}</dd></div>
              <div className="flex justify-between gap-3"><dt className="text-ink-muted">Due date</dt><dd className="text-ink">{formatDate(invoice.dueDate)}</dd></div>
              <div className="flex justify-between gap-3"><dt className="text-ink-muted">Type</dt><dd className="text-ink">{invoice.invoiceType === 'regular' ? 'Non-GST' : 'GST Tax Invoice'}</dd></div>
              {t.gstEnabled && <div className="flex justify-between gap-3"><dt className="text-ink-muted">GST</dt><dd className="text-ink">{t.taxType === 'inter' ? 'IGST' : 'CGST + SGST'}</dd></div>}
              <div className="flex justify-between gap-3"><dt className="text-ink-muted">Items</dt><dd className="text-ink">{invoice.items.length}</dd></div>
            </dl>
            <p className="mt-4 border-t border-slate-100 pt-3 text-xs text-ink-faint">PDF file: {view.fileName}</p>
          </Card>
          <Button variant="danger-ghost" icon={Trash2} className="w-full justify-center" onClick={() => remove(invoice, () => navigate('/invoices'))}>
            Delete invoice
          </Button>
        </div>
      </div>
    </>
  );
}
