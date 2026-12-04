import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { BarChart3, Download, IndianRupee, CheckCircle2, Clock, Percent, Plus } from 'lucide-react';
import { Card, CardHeader, EmptyState, PageHeader } from '../components/ui/Card.jsx';
import Button from '../components/ui/Button.jsx';
import { Select } from '../components/ui/Field.jsx';
import { useInvoiceRows } from '../hooks/useInvoiceActions.js';
import { formatINR } from '../lib/money.js';
import { toISODate } from '../lib/dates.js';
import { availableYears, monthlyReport, periodLabel, reportCsv, yearlyReport } from '../lib/reports.js';

function Tile({ icon: Icon, label, value, tone }) {
  return (
    <Card className="p-5">
      <div className="flex items-center justify-between">
        <span className="text-[13px] font-medium text-ink-muted">{label}</span>
        <span className={`flex h-8 w-8 items-center justify-center rounded-lg ${tone}`}><Icon className="h-4 w-4" /></span>
      </div>
      <div className="tabular mt-3 text-[22px] font-semibold tracking-tight text-ink">{value}</div>
    </Card>
  );
}

function ReportTable({ buckets, total, firstColumn }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[720px]">
        <thead className="table-head">
          <tr>
            <th>{firstColumn}</th>
            <th className="!text-right">Invoices</th>
            <th className="!text-right">Taxable</th>
            <th className="!text-right">GST</th>
            <th className="!text-right">Billed</th>
            <th className="!text-right">Received</th>
            <th className="!text-right">Outstanding</th>
          </tr>
        </thead>
        <tbody>
          {buckets.map((b) => (
            <tr key={b.key} className={`table-row ${b.count ? '' : 'text-ink-faint'}`}>
              <td className="font-medium text-ink">{b.label}</td>
              <td className="tabular text-right">{b.count}</td>
              <td className="tabular text-right">{formatINR(b.taxable)}</td>
              <td className="tabular text-right">{formatINR(b.tax)}</td>
              <td className="tabular text-right font-medium text-ink">{formatINR(b.billed)}</td>
              <td className="tabular text-right text-emerald-700">{formatINR(b.received)}</td>
              <td className="tabular text-right">{formatINR(b.outstanding)}</td>
            </tr>
          ))}
          {total && (
            <tr className="table-row bg-slate-50/80 font-semibold">
              <td className="!text-ink">Total</td>
              <td className="tabular text-right !text-ink">{total.count}</td>
              <td className="tabular text-right !text-ink">{formatINR(total.taxable)}</td>
              <td className="tabular text-right !text-ink">{formatINR(total.tax)}</td>
              <td className="tabular text-right !text-ink">{formatINR(total.billed)}</td>
              <td className="tabular text-right !text-emerald-700">{formatINR(total.received)}</td>
              <td className="tabular text-right !text-ink">{formatINR(total.outstanding)}</td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );
}

function downloadCsv(name, text) {
  const url = URL.createObjectURL(new Blob([`﻿${text}`], { type: 'text/csv;charset=utf-8' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export default function Reports() {
  const rows = useInvoiceRows();
  const navigate = useNavigate();
  const [basis, setBasis] = useState('fy');
  const years = useMemo(() => availableYears(rows, basis), [rows, basis]);
  const [picked, setPicked] = useState(null);
  const year = years.includes(picked) ? picked : years[0];

  const monthly = useMemo(() => monthlyReport(rows, basis, year), [rows, basis, year]);
  const yearly = useMemo(() => yearlyReport(rows, basis), [rows, basis]);
  const label = periodLabel(basis, year);
  const t = monthly.total;

  const header = (
    <PageHeader
      title="Reports"
      description="Monthly and yearly billing, grouped by invoice date."
      actions={rows.length > 0 && (
        <div className="flex flex-wrap items-center gap-2">
          <Select aria-label="Year type" value={basis} onChange={(e) => setBasis(e.target.value)} className="w-44">
            <option value="fy">Financial year</option>
            <option value="cy">Calendar year</option>
          </Select>
          <Select aria-label="Year" value={year} onChange={(e) => setPicked(Number(e.target.value))} className="w-36">
            {years.map((y) => <option key={y} value={y}>{periodLabel(basis, y)}</option>)}
          </Select>
          <Button variant="secondary" icon={Download}
            onClick={() => downloadCsv(`Webincoder-report-${label.replace(/\s+/g, '')}-${toISODate()}.csv`, reportCsv(monthly.months, monthly.total))}>
            Export CSV
          </Button>
        </div>
      )}
    />
  );

  if (!rows.length) {
    return (
      <>
        {header}
        <Card>
          <EmptyState icon={BarChart3} title="No billing data yet" description="Reports will appear here once you save your first invoice."
            action={<Button icon={Plus} onClick={() => navigate('/invoices/new')}>Create invoice</Button>} />
        </Card>
      </>
    );
  }

  return (
    <>
      {header}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Tile icon={IndianRupee} tone="bg-brand-50 text-brand-600" label={`Billed · ${label}`} value={formatINR(t.billed)} />
        <Tile icon={CheckCircle2} tone="bg-emerald-50 text-emerald-600" label="Received" value={formatINR(t.received)} />
        <Tile icon={Clock} tone="bg-amber-50 text-amber-600" label="Outstanding" value={formatINR(t.outstanding)} />
        <Tile icon={Percent} tone="bg-slate-100 text-slate-600" label="GST billed" value={formatINR(t.tax)} />
      </div>

      <Card className="mt-6">
        <CardHeader icon={BarChart3} title={`Monthly report · ${label}`} description={`${t.count} ${t.count === 1 ? 'invoice' : 'invoices'} in this period`} />
        <ReportTable buckets={monthly.months} total={monthly.total} firstColumn="Month" />
      </Card>

      <Card className="mt-6">
        <CardHeader title="Yearly summary" description={basis === 'fy' ? 'Financial years (April – March)' : 'Calendar years'}
          actions={<Button size="sm" variant="ghost" icon={Download} onClick={() => downloadCsv(`Webincoder-yearly-report-${toISODate()}.csv`, reportCsv(yearly))}>CSV</Button>} />
        <ReportTable buckets={yearly} firstColumn="Year" />
      </Card>
    </>
  );
}
