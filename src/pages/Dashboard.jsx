import { useMemo } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  FileText, IndianRupee, CheckCircle2, Clock, AlertCircle, Plus, ArrowRight, Building2, Landmark, QrCode, Users, Package, Wallet,
} from 'lucide-react';
import { Card, CardHeader, EmptyState, PageHeader } from '../components/ui/Card.jsx';
import Button from '../components/ui/Button.jsx';
import InvoiceTable from '../components/InvoiceTable.jsx';
import { useInvoiceRows } from '../hooks/useInvoiceActions.js';
import { useStore } from '../context/StoreContext.jsx';
import { formatINR } from '../lib/money.js';

function greeting() {
  const h = new Date().getHours();
  if (h < 12) return 'Good morning';
  if (h < 17) return 'Good afternoon';
  return 'Good evening';
}

function Stat({ icon: Icon, label, value, sub, tone = 'brand', highlight = false }) {
  const tones = {
    brand: 'bg-brand-50 text-brand-600',
    green: 'bg-emerald-50 text-emerald-600',
    amber: 'bg-amber-50 text-amber-600',
    rose: 'bg-rose-50 text-rose-600',
    slate: 'bg-slate-100 text-slate-600',
  };
  if (highlight) {
    return (
      <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-brand-500 via-brand-600 to-brand-800 p-5 text-white shadow-lg shadow-brand-600/20">
        <div className="absolute -right-8 -top-10 h-32 w-32 rounded-full bg-white/10" />
        <div className="absolute -bottom-12 right-10 h-24 w-24 rounded-full bg-white/5" />
        <div className="relative">
          <div className="flex items-center gap-2 text-[13px] font-medium text-white/80">
            <Icon className="h-4 w-4" /> {label}
          </div>
          <div className="tabular mt-3 text-[26px] font-semibold tracking-tight">{value}</div>
          {sub && <div className="mt-1 text-xs text-white/75">{sub}</div>}
        </div>
      </div>
    );
  }
  return (
    <Card className="p-5">
      <div className="flex items-center justify-between">
        <span className="text-[13px] font-medium text-ink-muted">{label}</span>
        <span className={`flex h-8 w-8 items-center justify-center rounded-lg ${tones[tone]}`}><Icon className="h-4 w-4" /></span>
      </div>
      <div className="tabular mt-3 text-[26px] font-semibold tracking-tight text-ink">{value}</div>
      {sub && <div className="tabular mt-1 text-xs text-ink-muted">{sub}</div>}
    </Card>
  );
}

export default function Dashboard() {
  const rows = useInvoiceRows();
  const { business, clients, services } = useStore();
  const navigate = useNavigate();

  const stats = useMemo(() => {
    const s = {
      total: rows.length, billed: 0, received: 0, outstanding: 0,
      paid: 0, paidAmt: 0, pending: 0, overdue: 0, overdueAmt: 0,
    };
    rows.forEach(({ totals, status }) => {
      s.billed += totals.grandTotal;
      s.received += totals.amountPaid;
      s.outstanding += totals.balanceDue;
      if (status === 'paid') { s.paid += 1; s.paidAmt += totals.grandTotal; return; }
      s.pending += 1; // unpaid, partially paid and overdue
      if (status === 'overdue') { s.overdue += 1; s.overdueAmt += totals.balanceDue; }
    });
    return s;
  }, [rows]);

  const recent = useMemo(() => [...rows]
    .sort((a, b) => (b.invoice.invoiceDate || '').localeCompare(a.invoice.invoiceDate || '') || (b.invoice.createdAt || '').localeCompare(a.invoice.createdAt || ''))
    .slice(0, 8), [rows]);

  const setup = [
    { done: !!(business.phone && business.email), label: 'Add phone & email', icon: Building2 },
    { done: !!(business.bankName && business.accountNumber && business.ifsc), label: 'Add bank details', icon: Landmark },
    { done: !!(business.upiId || (business.qrMode === 'uploaded' && business.qrImage)), label: 'Set up UPI payments', icon: QrCode },
    { done: !!business.logo, label: 'Upload your logo', icon: FileText },
  ];
  const pendingSetup = setup.filter((s) => !s.done);

  return (
    <>
      <PageHeader
        title={`${greeting()} 👋`}
        description={`Here’s how ${business.name || 'your business'} is doing.`}
        actions={<Button icon={Plus} size="lg" onClick={() => navigate('/invoices/new')}>Create New Invoice</Button>}
      />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <Stat highlight icon={IndianRupee} label="Total Billing" value={formatINR(stats.billed)} sub={`Across ${stats.total} ${stats.total === 1 ? 'invoice' : 'invoices'}`} />
        <Stat icon={Wallet} tone="green" label="Total Received" value={formatINR(stats.received)} sub="Payments recorded against invoices" />
        <Stat icon={AlertCircle} tone={stats.overdue ? 'rose' : 'slate'} label="Outstanding" value={formatINR(stats.outstanding)}
          sub={stats.overdue ? `${formatINR(stats.overdueAmt)} overdue` : 'Nothing overdue'} />
        <Stat icon={FileText} label="Total Invoices" value={stats.total} sub={`${clients.length} clients · ${services.length} services`} />
        <Stat icon={CheckCircle2} tone="green" label="Paid Invoices" value={stats.paid} sub={formatINR(stats.paidAmt)} />
        <Stat icon={Clock} tone="amber" label="Pending Invoices" value={stats.pending}
          sub={stats.overdue ? `Unpaid or part-paid · ${stats.overdue} overdue` : 'Unpaid or part-paid'} />
      </div>

      {pendingSetup.length > 0 && (
        <Card className="mt-6 overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-4 bg-gradient-to-r from-brand-50/80 to-white px-5 py-4 sm:px-6">
            <div>
              <p className="text-sm font-semibold text-ink">Finish setting up your invoices</p>
              <p className="mt-0.5 text-[13px] text-ink-muted">These details appear on every invoice and PDF you send.</p>
            </div>
            <div className="flex flex-wrap gap-2">
              {pendingSetup.map(({ label, icon: Icon }) => (
                <Link key={label} to="/settings" className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-[13px] font-medium text-ink-soft shadow-sm hover:border-brand-200 hover:text-brand-700">
                  <Icon className="h-3.5 w-3.5 text-brand-500" /> {label}
                </Link>
              ))}
            </div>
          </div>
        </Card>
      )}

      <Card className="mt-6">
        <CardHeader
          title="Recent invoices"
          description="Your latest invoices across all clients"
          actions={rows.length > 0 && (
            <Link to="/invoices" className="inline-flex items-center gap-1 text-sm font-medium text-brand-600 hover:text-brand-700">
              View all <ArrowRight className="h-4 w-4" />
            </Link>
          )}
        />
        {recent.length ? <InvoiceTable rows={recent} compact /> : (
          <EmptyState
            icon={FileText}
            title="No invoices yet"
            description="Create your first professional GST invoice in under a minute."
            action={(
              <div className="flex flex-wrap justify-center gap-2">
                <Button icon={Plus} onClick={() => navigate('/invoices/new')}>Create invoice</Button>
                {clients.length === 0 && <Button variant="secondary" icon={Users} onClick={() => navigate('/clients')}>Add a client</Button>}
                {services.length === 0 && <Button variant="secondary" icon={Package} onClick={() => navigate('/services')}>Set up services</Button>}
              </div>
            )}
          />
        )}
      </Card>
    </>
  );
}
