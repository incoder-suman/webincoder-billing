import { useNavigate } from 'react-router-dom';
import { Eye, Pencil, Download, Printer, Trash2 } from 'lucide-react';
import { StatusBadge, IconAction } from './ui/misc.jsx';
import { formatINR } from '../lib/money.js';
import { formatDate } from '../lib/dates.js';
import { useInvoiceActions } from '../hooks/useInvoiceActions.js';

/** rows: [{ invoice, totals, status }] */
export default function InvoiceTable({ rows, compact = false }) {
  const navigate = useNavigate();
  const { download, print, remove, busy } = useInvoiceActions();

  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[760px]">
        <thead className="table-head">
          <tr>
            <th>Invoice</th>
            <th>Client</th>
            <th>Invoice Date</th>
            {!compact && <th>Due Date</th>}
            <th className="!text-right">Total</th>
            {!compact && <th className="!text-right">Balance</th>}
            <th>Status</th>
            <th className="!text-right">Actions</th>
          </tr>
        </thead>
        <tbody>
          {rows.map(({ invoice, totals, status }) => (
            <tr key={invoice.id} className="table-row cursor-pointer" onClick={() => navigate(`/invoices/${invoice.id}`)}>
              <td>
                <span className="font-semibold text-ink">{invoice.number}</span>
                {invoice.invoiceType === 'regular' && <span className="ml-2 rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold uppercase text-ink-muted">Non-GST</span>}
              </td>
              <td className="max-w-[240px]">
                <div className="truncate font-medium text-ink">{invoice.client?.company || invoice.client?.name}</div>
                {invoice.client?.company && invoice.client?.name && <div className="truncate text-xs text-ink-faint">{invoice.client.name}</div>}
              </td>
              <td className="tabular">{formatDate(invoice.invoiceDate)}</td>
              {!compact && <td className="tabular">{formatDate(invoice.dueDate)}</td>}
              <td className="tabular text-right font-semibold text-ink">{formatINR(totals.grandTotal)}</td>
              {!compact && <td className={`tabular text-right ${totals.balanceDue > 0 ? 'text-ink-soft' : 'text-ink-faint'}`}>{formatINR(totals.balanceDue)}</td>}
              <td><StatusBadge status={status} /></td>
              <td onClick={(e) => e.stopPropagation()}>
                <div className="flex justify-end gap-0.5">
                  <IconAction icon={Eye} label="View" onClick={() => navigate(`/invoices/${invoice.id}`)} />
                  <IconAction icon={Pencil} label="Edit" onClick={() => navigate(`/invoices/${invoice.id}/edit`)} />
                  <IconAction icon={Download} label="Download PDF" busy={busy === invoice.id} onClick={() => download(invoice)} />
                  <IconAction icon={Printer} label="Print" onClick={() => print(invoice)} />
                  <IconAction icon={Trash2} label="Delete" danger onClick={() => remove(invoice)} />
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
