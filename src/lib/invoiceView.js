import { calcInvoice, effectiveStatus } from './calc.js';
import { formatINR, formatRate, formatQty, amountInWords } from './money.js';
import { formatDate } from './dates.js';
import { stateLabel } from './states.js';
import { paymentQrFor } from './upi.js';

export const STATUS_LABEL = {
  paid: 'Paid', unpaid: 'Unpaid', partial: 'Partially Paid', overdue: 'Overdue',
};

const splitLines = (s) => String(s || '').split(/\r?\n/).map((l) => l.trim()).filter(Boolean);

export function sanitizeFilePart(s) {
  return String(s || '').normalize('NFKD').replace(/[^\w\s-]/g, '').trim().replace(/\s+/g, '-').slice(0, 60) || 'Client';
}

export function invoiceFileName(invoice, business) {
  const brand = sanitizeFilePart(business?.name || 'Webincoder');
  const client = sanitizeFilePart(invoice.client?.company || invoice.client?.name);
  return `${brand}-${invoice.number}-${client}.pdf`;
}

/**
 * Builds a render-ready description of an invoice. Both the HTML document
 * (preview + print) and the jsPDF renderer consume this, so they always match.
 */
export function buildInvoiceView(invoice, business, prefs) {
  const t = calcInvoice(invoice, business.state);
  const client = invoice.client || {};
  const status = effectiveStatus(invoice);
  const hasDiscount = t.discount > 0;

  const columns = [
    { key: 'item', label: 'Item', align: 'left' },
    { key: 'description', label: 'Description', align: 'left' },
    { key: 'qty', label: 'Qty', align: 'center' },
    { key: 'rate', label: 'Rate', align: 'right' },
    ...(hasDiscount ? [{ key: 'discount', label: 'Disc.', align: 'right' }] : []),
    ...(t.gstEnabled ? [{ key: 'gst', label: 'GST', align: 'center' }] : []),
    { key: 'amount', label: 'Amount', align: 'right' },
  ];

  const rows = (invoice.items || []).map((it, i) => {
    const l = t.lines[i];
    const unit = it.unit && it.unit !== 'Nos' ? it.unit : '';
    return {
      item: { main: it.name || 'Item', sub: it.sac ? `SAC ${it.sac}` : '' },
      description: { main: it.description || '' },
      qty: { main: formatQty(l.qtyMilli), sub: unit },
      rate: { main: formatINR(l.ratePaise) },
      discount: { main: l.discount ? `-${formatINR(l.discount)}` : '—' },
      gst: { main: `${formatRate(l.gstCenti)}%` },
      amount: { main: formatINR(l.taxable) },
    };
  });

  const summary = [{ label: 'Subtotal', value: formatINR(t.subtotal) }];
  if (hasDiscount) summary.push({ label: 'Discount', value: `-${formatINR(t.discount)}` });
  if (t.gstEnabled) {
    summary.push({ label: 'Taxable Amount', value: formatINR(t.taxable) });
    t.taxGroups.forEach((g) => {
      if (t.taxType === 'inter') {
        summary.push({ label: `IGST @ ${formatRate(g.gstCenti)}%`, value: formatINR(g.igst) });
      } else {
        const half = formatRate(g.gstCenti / 2);
        summary.push({ label: `CGST @ ${half}%`, value: formatINR(g.cgst) });
        summary.push({ label: `SGST @ ${half}%`, value: formatINR(g.sgst) });
      }
    });
  }
  if (t.roundOff) summary.push({ label: 'Round Off', value: `${t.roundOff > 0 ? '+' : '-'}${formatINR(Math.abs(t.roundOff))}` });

  const after = [];
  if (t.amountPaid > 0) {
    after.push({ label: 'Amount Paid', value: `-${formatINR(t.amountPaid)}` });
    after.push({ label: 'Balance Due', value: formatINR(t.balanceDue), strong: true });
  }

  // Addresses flow as comma-separated text so tall multi-line addresses stay compact.
  const fromLines = [splitLines(business.address).join(', ')].filter(Boolean);
  const fromContact = [
    business.phone && { label: 'Phone', value: business.phone },
    business.email && { label: 'Email', value: business.email },
    business.website && { label: 'Web', value: business.website },
  ].filter(Boolean);

  const addrParts = splitLines(client.address);
  const addrText = addrParts.join(' ').toLowerCase();
  const cityLine = [client.state && !addrText.includes(client.state.toLowerCase()) ? client.state : '',
    client.pin && !addrText.includes(client.pin) ? client.pin : ''].filter(Boolean).join(' – ');
  if (cityLine) addrParts.push(cityLine);
  const clientAddress = [addrParts.join(', ')].filter(Boolean);
  const billName = client.company || client.name || 'Client';
  const billAttn = client.company && client.name ? client.name : '';
  const billContact = [
    client.phone && { label: 'Phone', value: client.phone },
    client.email && { label: 'Email', value: client.email },
  ].filter(Boolean);

  const bank = [
    business.bankName && { label: 'Bank Name', value: business.bankName },
    business.accountHolder && { label: 'Account Holder', value: business.accountHolder },
    business.accountNumber && { label: 'Account Number', value: business.accountNumber },
    business.ifsc && { label: 'IFSC', value: business.ifsc.toUpperCase() },
    business.branch && { label: 'Branch', value: business.branch },
    business.upiId && { label: 'UPI ID', value: business.upiId },
  ].filter(Boolean);

  const qr = paymentQrFor(invoice, t, business, prefs);

  const meta = [
    t.gstEnabled && { label: 'Place of Supply', value: stateLabel(invoice.placeOfSupply) || '—' },
    t.gstEnabled && { label: 'GST Type', value: t.taxType === 'inter' ? 'Inter-state (IGST)' : 'Intra-state (CGST + SGST)' },
    { label: 'Payment Status', value: STATUS_LABEL[status] },
    { label: t.balanceDue > 0 ? 'Amount Due' : 'Amount Paid', value: formatINR(t.balanceDue > 0 ? t.balanceDue : t.amountPaid) },
  ].filter(Boolean);

  return {
    title: t.gstEnabled ? 'TAX INVOICE' : 'INVOICE',
    number: invoice.number,
    dates: [
      { label: 'Invoice No.', value: invoice.number },
      { label: 'Invoice Date', value: formatDate(invoice.invoiceDate) },
      { label: 'Due Date', value: formatDate(invoice.dueDate) },
    ],
    status,
    statusLabel: STATUS_LABEL[status],
    business: {
      name: business.name || 'Webincoder',
      gstin: business.gstin,
      lines: fromLines,
      contact: fromContact,
      logo: business.logo ? { src: business.logo, w: business.logoWidth || 1, h: business.logoHeight || 1 } : null,
    },
    billTo: {
      name: billName,
      attn: billAttn,
      gstin: client.gstin,
      lines: clientAddress,
      contact: billContact,
    },
    meta,
    columns,
    rows,
    summary,
    grandTotal: { label: 'Grand Total', value: formatINR(t.grandTotal) },
    after,
    words: amountInWords(t.grandTotal),
    notes: invoice.notes || '',
    terms: invoice.terms || '',
    bank,
    qr,
    paid: t.balanceDue <= 0 && t.grandTotal > 0,
    amountDueLabel: formatINR(t.balanceDue),
    footerContact: [business.website, business.email, business.phone].filter(Boolean),
    thankYou: `Thank you for trusting ${business.name || 'Webincoder'} with your business.`,
    signatory: business.signatoryName || '',
    fileName: invoiceFileName(invoice, business),
    totals: t,
  };
}
