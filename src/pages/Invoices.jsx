import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { FileText, Plus, SearchX, FilterX } from 'lucide-react';
import { Card, EmptyState, PageHeader } from '../components/ui/Card.jsx';
import Button from '../components/ui/Button.jsx';
import { Input, Select } from '../components/ui/Field.jsx';
import { SearchInput } from '../components/ui/misc.jsx';
import InvoiceTable from '../components/InvoiceTable.jsx';
import { useInvoiceRows } from '../hooks/useInvoiceActions.js';
import { formatINR } from '../lib/money.js';

const STATUS_TABS = [
  { key: 'all', label: 'All' },
  { key: 'paid', label: 'Paid' },
  { key: 'unpaid', label: 'Unpaid' },
  { key: 'partial', label: 'Partially Paid' },
  { key: 'overdue', label: 'Overdue' },
];

export default function Invoices() {
  const rows = useInvoiceRows();
  const navigate = useNavigate();
  const [q, setQ] = useState('');
  const [status, setStatus] = useState('all');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [sort, setSort] = useState('date-desc');

  const counts = useMemo(() => {
    const c = { all: rows.length, paid: 0, unpaid: 0, partial: 0, overdue: 0 };
    rows.forEach((r) => { c[r.status] += 1; });
    return c;
  }, [rows]);

  const filtered = useMemo(() => {
    const needle = q.trim().toLowerCase();
    const list = rows.filter(({ invoice, status: s }) => {
      if (status !== 'all' && s !== status) return false;
      if (from && invoice.invoiceDate < from) return false;
      if (to && invoice.invoiceDate > to) return false;
      if (!needle) return true;
      const hay = [invoice.number, invoice.client?.name, invoice.client?.company, invoice.client?.gstin].join(' ').toLowerCase();
      return hay.includes(needle);
    });
    const [key, dir] = sort.split('-');
    const m = dir === 'asc' ? 1 : -1;
    list.sort((a, b) => {
      if (key === 'amount') return (a.totals.grandTotal - b.totals.grandTotal) * m;
      if (key === 'number') return a.invoice.number.localeCompare(b.invoice.number, undefined, { numeric: true }) * m;
      return ((a.invoice.invoiceDate || '').localeCompare(b.invoice.invoiceDate || '')
        || (a.invoice.createdAt || '').localeCompare(b.invoice.createdAt || '')) * m;
    });
    return list;
  }, [rows, q, status, from, to, sort]);

  const filteredTotal = filtered.reduce((s, r) => s + r.totals.grandTotal, 0);
  const filteredDue = filtered.reduce((s, r) => s + r.totals.balanceDue, 0);
  const hasFilters = q || status !== 'all' || from || to;
  const clear = () => { setQ(''); setStatus('all'); setFrom(''); setTo(''); };

  return (
    <>
      <PageHeader
        title="Invoices"
        description="Search, filter and manage every invoice you’ve issued."
        actions={<Button icon={Plus} onClick={() => navigate('/invoices/new')}>Create Invoice</Button>}
      />

      {rows.length === 0 ? (
        <Card>
          <EmptyState
            icon={FileText}
            title="No invoices yet"
            description="Invoices you create are saved here automatically."
            action={<Button icon={Plus} onClick={() => navigate('/invoices/new')}>Create your first invoice</Button>}
          />
        </Card>
      ) : (
        <Card>
          <div className="border-b border-slate-100 px-5 pt-4 sm:px-6">
            <div className="-mb-px flex gap-1 overflow-x-auto">
              {STATUS_TABS.map((t) => (
                <button
                  type="button"
                  key={t.key}
                  onClick={() => setStatus(t.key)}
                  className={`flex items-center gap-2 whitespace-nowrap border-b-2 px-3 pb-3 text-sm font-medium transition ${status === t.key ? 'border-brand-500 text-brand-700' : 'border-transparent text-ink-muted hover:text-ink'}`}
                >
                  {t.label}
                  <span className={`rounded-full px-1.5 py-px text-[11px] font-semibold ${status === t.key ? 'bg-brand-50 text-brand-700' : 'bg-slate-100 text-ink-muted'}`}>{counts[t.key]}</span>
                </button>
              ))}
            </div>
          </div>
          <div className="grid gap-3 px-5 py-4 sm:px-6 md:grid-cols-[1fr_auto_auto_auto] md:items-end">
            <SearchInput value={q} onChange={setQ} placeholder="Search invoice number or client…" />
            <Input type="date" label="From" value={from} onChange={(e) => setFrom(e.target.value)} className="md:w-40" />
            <Input type="date" label="To" value={to} onChange={(e) => setTo(e.target.value)} className="md:w-40" />
            <Select label="Sort by" value={sort} onChange={(e) => setSort(e.target.value)} className="md:w-48">
              <option value="date-desc">Date: newest first</option>
              <option value="date-asc">Date: oldest first</option>
              <option value="amount-desc">Amount: high to low</option>
              <option value="amount-asc">Amount: low to high</option>
              <option value="number-desc">Number: descending</option>
              <option value="number-asc">Number: ascending</option>
            </Select>
          </div>
          {filtered.length ? (
            <>
              <InvoiceTable rows={filtered} />
              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 px-5 py-3 text-[13px] text-ink-muted sm:px-6">
                <span>{filtered.length} of {rows.length} invoices</span>
                <span className="tabular">Total <b className="font-semibold text-ink">{formatINR(filteredTotal)}</b> · Balance due <b className="font-semibold text-ink">{formatINR(filteredDue)}</b></span>
              </div>
            </>
          ) : (
            <EmptyState
              icon={SearchX}
              title="No matching invoices"
              description="Try a different search term, status or date range."
              action={hasFilters && <Button variant="secondary" icon={FilterX} onClick={clear}>Clear filters</Button>}
            />
          )}
        </Card>
      )}
    </>
  );
}
