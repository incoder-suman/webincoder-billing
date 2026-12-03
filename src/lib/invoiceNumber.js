/**
 * Invoice numbers look like WEB-2026-001.
 * `counters` maps a year to the last sequence number ever issued for that year.
 * Counters only move forward, so a deleted invoice's number is never reused.
 */
export function formatInvoiceNumber(prefix, year, seq, padding = 3) {
  return `${prefix}-${year}-${String(seq).padStart(padding, '0')}`;
}

export function peekNextNumber({ counters = {}, invoices = [], prefix = 'WEB', padding = 3, year }) {
  const existing = new Set(invoices.map((i) => i.number));
  let seq = (counters[year] || 0) + 1;
  let number = formatInvoiceNumber(prefix, year, seq, padding);
  while (existing.has(number)) {
    seq += 1;
    number = formatInvoiceNumber(prefix, year, seq, padding);
  }
  return { number, seq };
}

/** Parse "WEB-2026-014" -> { year: 2026, seq: 14 } for counter bookkeeping. */
export function parseInvoiceNumber(number, prefix = 'WEB') {
  const m = new RegExp(`^${prefix.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}-(\\d{4})-(\\d+)$`).exec(String(number || ''));
  return m ? { year: Number(m[1]), seq: Number(m[2]) } : null;
}

/** After saving an invoice, advance the counter so the number is never issued again. */
export function bumpCounters(counters, number, prefix) {
  const parsed = parseInvoiceNumber(number, prefix);
  if (!parsed) return counters;
  const current = counters[parsed.year] || 0;
  return parsed.seq > current ? { ...counters, [parsed.year]: parsed.seq } : counters;
}
