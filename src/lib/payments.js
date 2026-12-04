import { toPaise, paiseToRupeeString } from './money.js';
import { toISODate } from './dates.js';
import { uid } from './defaults.js';

export const PAYMENT_METHODS = ['UPI', 'Bank Transfer', 'Cash', 'Cheque', 'Card', 'Other'];

/**
 * Payment history is stored on the invoice as `payments: [{ id, date, amount, method, reference, note }]`
 * (amount is a rupee string, like other money inputs). `amountPaid` + `status` stay the source of
 * truth for totals, so invoices created before payment history existed keep working unchanged:
 * any paid amount not covered by recorded payments is shown as an "earlier payment".
 */
export function paymentSummary(invoice, totals) {
  const history = [...(invoice.payments || [])].sort((a, b) => (a.date || '').localeCompare(b.date || ''));
  const recorded = history.reduce((s, p) => s + Math.max(0, toPaise(p.amount)), 0);
  return {
    history,
    recorded,
    earlier: Math.max(0, totals.amountPaid - recorded),
    mismatch: recorded > totals.amountPaid,
  };
}

function statusFor(paidPaise, grandTotal) {
  if (paidPaise <= 0) return 'unpaid';
  return paidPaise >= grandTotal ? 'paid' : 'partial';
}

/** Patch that records a payment. Throws a readable error for invalid input. */
export function addPaymentPatch(invoice, totals, { date, amount, method, reference, note }) {
  const paise = toPaise(amount);
  if (!(paise > 0)) throw new Error('Enter the amount received.');
  if (paise > totals.balanceDue) throw new Error('Amount is more than the balance due.');
  if (!date) throw new Error('Choose the payment date.');
  const paid = totals.amountPaid + paise;
  const payment = { id: uid(), date, amount: paiseToRupeeString(paise), method: method || '', reference: (reference || '').trim(), note: (note || '').trim(), createdAt: new Date().toISOString() };
  return {
    payments: [...(invoice.payments || []), payment],
    amountPaid: paiseToRupeeString(paid),
    status: statusFor(paid, totals.grandTotal),
  };
}

/** Patch that records the full remaining balance as one payment (used by "Mark as Paid"). */
export function markPaidPatch(invoice, totals, method = '') {
  if (totals.balanceDue <= 0) return { status: 'paid', amountPaid: paiseToRupeeString(totals.grandTotal) };
  return addPaymentPatch(invoice, totals, { date: toISODate(), amount: paiseToRupeeString(totals.balanceDue), method });
}

/** Patch that removes a recorded payment and reduces the paid amount accordingly. */
export function removePaymentPatch(invoice, totals, paymentId) {
  const p = (invoice.payments || []).find((x) => x.id === paymentId);
  if (!p) return null;
  const paid = Math.max(0, totals.amountPaid - Math.max(0, toPaise(p.amount)));
  return {
    payments: invoice.payments.filter((x) => x.id !== paymentId),
    amountPaid: paid > 0 ? paiseToRupeeString(paid) : '',
    status: statusFor(paid, totals.grandTotal),
  };
}
