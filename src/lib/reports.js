/**
 * Billing reports, grouped by invoice date.
 * Rows are { invoice, totals } (totals from calcInvoice). All amounts are integer paise.
 */
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

const emptyBucket = (key, label) => ({ key, label, count: 0, taxable: 0, tax: 0, billed: 0, received: 0, outstanding: 0 });

function add(b, totals) {
  b.count += 1;
  b.taxable += totals.taxable;
  b.tax += totals.tax;
  b.billed += totals.grandTotal;
  b.received += totals.amountPaid;
  b.outstanding += totals.balanceDue;
}

/** Indian financial year (April–March) that a YYYY-MM-DD date falls in, named by its start year. */
export function fyOf(iso) {
  const [y, m] = iso.split('-').map(Number);
  return m >= 4 ? y : y - 1;
}

export const periodLabel = (basis, year) => (basis === 'fy' ? `FY ${year}–${String((year + 1) % 100).padStart(2, '0')}` : String(year));

/** Years (FY start years or calendar years) that have invoices, plus the current one, newest first. */
export function availableYears(rows, basis, today = new Date()) {
  const iso = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-01`;
  const set = new Set([basis === 'fy' ? fyOf(iso) : today.getFullYear()]);
  rows.forEach(({ invoice }) => {
    if (invoice.invoiceDate) set.add(basis === 'fy' ? fyOf(invoice.invoiceDate) : Number(invoice.invoiceDate.slice(0, 4)));
  });
  return [...set].sort((a, b) => b - a);
}

/** Twelve monthly buckets for one year, in order, plus a total. */
export function monthlyReport(rows, basis, year) {
  const months = Array.from({ length: 12 }, (_, i) => {
    const m = basis === 'fy' ? (i + 3) % 12 : i; // FY starts in April
    const y = basis === 'fy' && m < 3 ? year + 1 : year;
    return emptyBucket(`${y}-${String(m + 1).padStart(2, '0')}`, `${MONTHS[m]} ${y}`);
  });
  const byKey = Object.fromEntries(months.map((b) => [b.key, b]));
  const total = emptyBucket('total', 'Total');
  rows.forEach(({ invoice, totals }) => {
    const b = invoice.invoiceDate && byKey[invoice.invoiceDate.slice(0, 7)];
    if (!b) return;
    add(b, totals);
    add(total, totals);
  });
  return { months, total };
}

/** One bucket per year that has invoices, newest first. */
export function yearlyReport(rows, basis) {
  const map = new Map();
  rows.forEach(({ invoice, totals }) => {
    if (!invoice.invoiceDate) return;
    const y = basis === 'fy' ? fyOf(invoice.invoiceDate) : Number(invoice.invoiceDate.slice(0, 4));
    if (!map.has(y)) map.set(y, emptyBucket(String(y), periodLabel(basis, y)));
    add(map.get(y), totals);
  });
  return [...map.entries()].sort((a, b) => b[0] - a[0]).map(([, v]) => v);
}

/** CSV text for a list of buckets (amounts in rupees). */
export function reportCsv(buckets, total) {
  const r = (p) => (p / 100).toFixed(2);
  const lines = [['Period', 'Invoices', 'Taxable', 'GST', 'Billed', 'Received', 'Outstanding']];
  [...buckets, ...(total ? [total] : [])].forEach((b) => lines.push([b.label, b.count, r(b.taxable), r(b.tax), r(b.billed), r(b.received), r(b.outstanding)]));
  return lines.map((l) => l.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(',')).join('\r\n');
}
