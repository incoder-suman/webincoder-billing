import { parseScaled, toPaise, divRound } from './money.js';

export const GST_PRESETS = [0, 5, 12, 18, 28];

/**
 * Determine whether the supply is intra-state (CGST + SGST) or inter-state (IGST).
 * taxMode: 'auto' | 'intra' | 'inter'
 */
export function resolveTaxType(taxMode, businessState, placeOfSupply) {
  if (taxMode === 'intra' || taxMode === 'inter') return taxMode;
  if (!placeOfSupply || !businessState) return 'intra';
  return businessState.trim().toLowerCase() === placeOfSupply.trim().toLowerCase() ? 'intra' : 'inter';
}

/**
 * Calculate a single line item. Inputs are the raw (string) form values.
 * Returns integer paise and scaled integers.
 */
export function calcItem(item, { gstEnabled = true, taxType = 'intra' } = {}) {
  const qtyMilli = Math.max(0, parseScaled(item.qty, 3));
  const ratePaise = Math.max(0, toPaise(item.rate));
  const gross = divRound(qtyMilli * ratePaise, 1000);

  let discount = 0;
  if (item.discountType === 'percent') {
    const pct = Math.min(10000, Math.max(0, parseScaled(item.discount, 2)));
    discount = divRound(gross * pct, 10000);
  } else {
    discount = Math.max(0, toPaise(item.discount));
  }
  discount = Math.min(discount, gross);

  const taxable = gross - discount;
  const gstCenti = gstEnabled ? Math.max(0, parseScaled(item.gstRate, 2)) : 0;

  let cgst = 0;
  let sgst = 0;
  let igst = 0;
  if (gstCenti > 0) {
    if (taxType === 'inter') {
      igst = divRound(taxable * gstCenti, 10000);
    } else {
      // Each half is rounded independently so CGST always equals SGST.
      cgst = divRound(taxable * gstCenti, 20000);
      sgst = cgst;
    }
  }
  const tax = cgst + sgst + igst;
  return { qtyMilli, ratePaise, gross, discount, taxable, gstCenti, cgst, sgst, igst, tax, total: taxable + tax };
}

/** Calculate totals for a whole invoice. */
export function calcInvoice(invoice, businessState) {
  const gstEnabled = invoice.invoiceType !== 'regular';
  const taxType = resolveTaxType(invoice.taxMode, businessState, invoice.placeOfSupply);
  const lines = (invoice.items || []).map((it) => calcItem(it, { gstEnabled, taxType }));

  const sum = (k) => lines.reduce((acc, l) => acc + l[k], 0);
  const subtotal = sum('gross');
  const discount = sum('discount');
  const taxable = sum('taxable');
  const cgst = sum('cgst');
  const sgst = sum('sgst');
  const igst = sum('igst');
  const tax = cgst + sgst + igst;
  const beforeRound = taxable + tax;

  let roundOff = 0;
  if (invoice.roundOff) roundOff = Math.round(beforeRound / 100) * 100 - beforeRound;
  const grandTotal = beforeRound + roundOff;

  // Tax breakdown grouped by rate, for "CGST @ 9%" style summary lines.
  const byRate = new Map();
  lines.forEach((l) => {
    if (!l.gstCenti) return;
    const g = byRate.get(l.gstCenti) || { gstCenti: l.gstCenti, taxable: 0, cgst: 0, sgst: 0, igst: 0 };
    g.taxable += l.taxable;
    g.cgst += l.cgst;
    g.sgst += l.sgst;
    g.igst += l.igst;
    byRate.set(l.gstCenti, g);
  });
  const taxGroups = [...byRate.values()].sort((a, b) => a.gstCenti - b.gstCenti);

  let amountPaid = Math.max(0, toPaise(invoice.amountPaid));
  if (invoice.status === 'paid') amountPaid = grandTotal;
  if (invoice.status === 'unpaid') amountPaid = 0;
  amountPaid = Math.min(amountPaid, Math.max(grandTotal, 0));
  const balanceDue = grandTotal - amountPaid;

  return {
    lines, subtotal, discount, taxable, cgst, sgst, igst, tax, roundOff, grandTotal,
    amountPaid, balanceDue, taxType, gstEnabled, taxGroups,
  };
}

/** Effective status including overdue (derived, never stored). */
export function effectiveStatus(invoice, today = new Date()) {
  if (invoice.status === 'paid') return 'paid';
  if (invoice.dueDate) {
    const t = new Date(today);
    t.setHours(0, 0, 0, 0);
    const due = new Date(`${invoice.dueDate}T00:00:00`);
    if (due < t) return 'overdue';
  }
  return invoice.status === 'partial' ? 'partial' : 'unpaid';
}
