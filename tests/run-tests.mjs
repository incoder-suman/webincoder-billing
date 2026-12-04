// Run with: npm test   (optionally: npm test -- <output-dir> to also write sample PDFs)
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import { calcInvoice, calcItem, resolveTaxType, effectiveStatus } from '../src/lib/calc.js';
import { toPaise, parseScaled, amountInWords, formatINR } from '../src/lib/money.js';
import { peekNextNumber, bumpCounters } from '../src/lib/invoiceNumber.js';
import { buildUpiUri, qrMatrix } from '../src/lib/upi.js';
import { buildBackup, validateBackup, withBusinessDefaults } from '../src/lib/storage.js';
import { addPaymentPatch, markPaidPatch, paymentSummary, removePaymentPatch } from '../src/lib/payments.js';
import { fyOf, monthlyReport, yearlyReport, availableYears } from '../src/lib/reports.js';
import { buildInvoiceView, invoiceFileName } from '../src/lib/invoiceView.js';
import { renderInvoicePdf } from '../src/lib/pdf.js';
import { DEFAULT_BUSINESS, DEFAULT_PREFS } from '../src/lib/defaults.js';

let passed = 0;
const failures = [];
function test(name, fn) {
  try {
    fn();
    passed += 1;
  } catch (e) {
    failures.push({ name, e });
  }
}

// ---------- money parsing ----------
test('parseScaled avoids float errors', () => {
  assert.equal(toPaise('1.005'), 101);
  assert.equal(toPaise('0.1'), 10);
  assert.equal(toPaise('19999.99'), 1999999);
  assert.equal(toPaise('1,25,000'), 12500000);
  assert.equal(toPaise(''), 0);
  assert.equal(toPaise('abc'), 0);
  assert.equal(parseScaled('2.5', 3), 2500);
});

test('0.1 + 0.2 style sums are exact', () => {
  const inv = { invoiceType: 'regular', items: [{ qty: '1', rate: '0.1' }, { qty: '1', rate: '0.2' }] };
  assert.equal(calcInvoice(inv, 'Delhi').grandTotal, 30);
});

// ---------- GST ----------
test('intra-state 18% splits into equal CGST/SGST', () => {
  const t = calcInvoice({ invoiceType: 'tax', taxMode: 'auto', placeOfSupply: 'Delhi', items: [{ qty: '1', rate: '10000', gstRate: '18' }] }, 'Delhi');
  assert.equal(t.taxType, 'intra');
  assert.equal(t.cgst, 90000);
  assert.equal(t.sgst, 90000);
  assert.equal(t.igst, 0);
  assert.equal(t.grandTotal, 1180000);
});

test('inter-state uses IGST', () => {
  const t = calcInvoice({ invoiceType: 'tax', taxMode: 'auto', placeOfSupply: 'Maharashtra', items: [{ qty: '2', rate: '2500', gstRate: '18' }] }, 'Delhi');
  assert.equal(t.taxType, 'inter');
  assert.equal(t.igst, 90000);
  assert.equal(t.cgst + t.sgst, 0);
  assert.equal(t.grandTotal, 590000);
});

test('manual override beats auto detection', () => {
  assert.equal(resolveTaxType('inter', 'Delhi', 'Delhi'), 'inter');
  assert.equal(resolveTaxType('intra', 'Delhi', 'Goa'), 'intra');
});

test('odd paise round half-up per CGST/SGST half', () => {
  // 333.33 * 5% = 16.6665 -> half 8.33325 -> 8.33 each
  const l = calcItem({ qty: '1', rate: '333.33', gstRate: '5' }, { gstEnabled: true, taxType: 'intra' });
  assert.equal(l.cgst, 833);
  assert.equal(l.sgst, 833);
  assert.equal(l.total, 33333 + 1666);
});

test('custom GST rate 7.5% and discounts', () => {
  const pct = calcItem({ qty: '3', rate: '1000', discount: '10', discountType: 'percent', gstRate: '7.5' }, { taxType: 'inter' });
  assert.equal(pct.gross, 300000);
  assert.equal(pct.discount, 30000);
  assert.equal(pct.taxable, 270000);
  assert.equal(pct.igst, 20250);
  const amt = calcItem({ qty: '1', rate: '500', discount: '900', discountType: 'amount', gstRate: '18' }, { taxType: 'intra' });
  assert.equal(amt.discount, 50000, 'discount is capped at the line amount');
  assert.equal(amt.taxable, 0);
});

test('fractional quantity', () => {
  const l = calcItem({ qty: '1.5', rate: '999.99', gstRate: '0' }, {});
  assert.equal(l.gross, 150000 - 2 + 1); // 1499.985 -> 1499.99
});

test('non-GST invoice ignores GST rates', () => {
  const t = calcInvoice({ invoiceType: 'regular', items: [{ qty: '1', rate: '1000', gstRate: '18' }] }, 'Delhi');
  assert.equal(t.tax, 0);
  assert.equal(t.grandTotal, 100000);
});

test('mixed rates grouped in tax breakdown', () => {
  const t = calcInvoice({ invoiceType: 'tax', placeOfSupply: 'Delhi', items: [
    { qty: '1', rate: '1000', gstRate: '18' }, { qty: '1', rate: '1000', gstRate: '5' }, { qty: '1', rate: '1000', gstRate: '18' },
  ] }, 'Delhi');
  assert.deepEqual(t.taxGroups.map((g) => [g.gstCenti, g.taxable, g.cgst]), [[500, 100000, 2500], [1800, 200000, 18000]]);
});

test('round off, paid, partial, balance', () => {
  const base = { invoiceType: 'tax', placeOfSupply: 'Delhi', roundOff: true, items: [{ qty: '1', rate: '999.5', gstRate: '18' }] };
  const t = calcInvoice({ ...base, status: 'partial', amountPaid: '500' }, 'Delhi');
  // 999.50 + 179.92 (89.96 x2) = 1179.42 -> 1179.00
  assert.equal(t.roundOff, -42);
  assert.equal(t.grandTotal, 117900);
  assert.equal(t.amountPaid, 50000);
  assert.equal(t.balanceDue, 67900);
  assert.equal(calcInvoice({ ...base, status: 'paid' }, 'Delhi').balanceDue, 0);
  assert.equal(calcInvoice({ ...base, status: 'unpaid', amountPaid: '100' }, 'Delhi').amountPaid, 0);
});

test('overdue derived from due date', () => {
  const today = new Date('2026-11-26T10:00:00');
  assert.equal(effectiveStatus({ status: 'unpaid', dueDate: '2026-11-25' }, today), 'overdue');
  assert.equal(effectiveStatus({ status: 'unpaid', dueDate: '2026-11-26' }, today), 'unpaid');
  assert.equal(effectiveStatus({ status: 'paid', dueDate: '2020-01-01' }, today), 'paid');
  assert.equal(effectiveStatus({ status: 'partial', dueDate: '2026-12-01' }, today), 'partial');
});

test('amount in words (Indian system)', () => {
  assert.equal(amountInWords(1180000), 'Indian Rupees Eleven Thousand Eight Hundred Only');
  assert.equal(amountInWords(12345678950), 'Indian Rupees Twelve Crore Thirty Four Lakh Fifty Six Thousand Seven Hundred Eighty Nine and Fifty Paise Only');
  assert.equal(formatINR(12345678), '₹1,23,456.78');
});

// ---------- invoice numbers ----------
test('invoice numbers increment and are never reused after delete', () => {
  let counters = {};
  let invoices = [];
  const next = () => peekNextNumber({ counters, invoices, prefix: 'WEB', padding: 3, year: 2026 }).number;
  const a = next();
  assert.equal(a, 'WEB-2026-001');
  invoices.push({ number: a });
  counters = bumpCounters(counters, a, 'WEB');
  const b = next();
  assert.equal(b, 'WEB-2026-002');
  invoices.push({ number: b });
  counters = bumpCounters(counters, b, 'WEB');
  invoices = invoices.filter((i) => i.number !== b); // delete latest
  assert.equal(next(), 'WEB-2026-003');
  invoices.push({ number: 'WEB-2026-004' }); // manually typed number
  counters = bumpCounters(counters, 'WEB-2026-004', 'WEB');
  assert.equal(next(), 'WEB-2026-005');
  assert.equal(peekNextNumber({ counters, invoices, year: 2027 }).number, 'WEB-2027-001');
});

// ---------- UPI ----------
test('UPI URI follows the standard format', () => {
  const uri = buildUpiUri({ upiId: 'demo.payee@example', payeeName: 'Webincoder', amountPaise: 1180050, note: 'Invoice WEB-2026-001', reference: 'WEB-2026-001' });
  assert.equal(uri, 'upi://pay?pa=demo.payee@example&pn=Webincoder&am=11800.50&cu=INR&tn=Invoice%20WEB-2026-001');
  const noAmt = buildUpiUri({ upiId: 'a@b', payeeName: 'X' });
  assert.ok(!noAmt.includes('am='));
  const m = qrMatrix(uri);
  assert.ok(m.length >= 21 && m.every((r) => r.length === m.length));
});

// ---------- backup ----------
test('backup round trip and validation', () => {
  const state = { business: DEFAULT_BUSINESS, clients: [{ id: 'c1', name: 'A' }], services: [], invoices: [{ id: 'i', number: 'WEB-2026-001' }], counters: { 2026: 1 }, prefs: DEFAULT_PREFS };
  const restored = validateBackup(JSON.parse(JSON.stringify(buildBackup(state))));
  assert.deepEqual(restored.clients, state.clients);
  assert.deepEqual(restored.counters, { 2026: 1 });
  assert.throws(() => validateBackup({ foo: 1 }), /not a Webincoder/);
  assert.throws(() => validateBackup({ app: 'webincoder-billing', data: { clients: 'x' } }), /corrupted/);
});

// ---------- PDF scenarios ----------
const fontsDir = path.resolve('public/fonts');
const fonts = {
  regular: fs.readFileSync(path.join(fontsDir, 'Roboto-Regular.ttf')).toString('base64'),
  medium: fs.readFileSync(path.join(fontsDir, 'Roboto-Medium.ttf')).toString('base64'),
};
const business = {
  ...DEFAULT_BUSINESS,
  gstin: '07ABCDE1234F1Z5', address: '101, Demo Business Centre\nNew Delhi – 110001\nIndia',
  phone: '+91 90000 00000', email: 'billing@example.com', website: 'www.example.com',
  bankName: 'Demo Bank', accountHolder: 'Webincoder (Demo)', accountNumber: '000000000000', ifsc: 'DEMO0000000', branch: 'Demo Branch',
  upiId: 'webincoder.demo@example', signatoryName: '',
};
const longDesc = 'Complete design and development of a responsive business website including home, about, services, portfolio, blog and contact pages, on-page SEO setup, Google Analytics integration, speed optimisation, SSL configuration and 30 days of post-launch support.';
const client = (over = {}) => ({ name: 'Rahul Sharma', company: 'Sharma Traders Pvt. Ltd.', gstin: '27ABCDE1234F1Z5', phone: '+91 99999 11111', email: 'accounts@sharmatraders.in', address: 'Office 402, Fourth Floor, Lotus Business Park', state: 'Maharashtra', pin: '400053', ...over });
const item = (name, rate, extra = {}) => ({ id: name, name, description: '', qty: '1', rate, gstRate: '18', discountType: 'amount', discount: '', sac: '998314', unit: 'Nos', ...extra });
const baseInv = (over) => ({ id: 'x', number: 'WEB-2026-001', invoiceDate: '2026-11-26', dueDate: '2026-12-11', invoiceType: 'tax', taxMode: 'auto', status: 'unpaid', amountPaid: '', roundOff: false, notes: '', terms: DEFAULT_PREFS.defaultTerms, ...over });

const scenarios = {
  'one-service': baseInv({ client: client({ state: 'Delhi', gstin: '07AAACW1234K1Z2' }), placeOfSupply: 'Delhi', items: [item('Website Development', '25000', { description: 'Responsive business website (5 pages)', unit: 'Project' })] }),
  'multiple-services': baseInv({ number: 'WEB-2026-002', client: client(), placeOfSupply: 'Maharashtra', status: 'partial', amountPaid: '10000', notes: 'Hosting renews annually on 1st December.', items: [
    item('Website Development', '35000', { description: 'Corporate website with CMS', unit: 'Project' }),
    item('SEO Services', '8000', { qty: '3', description: 'Monthly SEO retainer', unit: 'Month', sac: '998365', discount: '10', discountType: 'percent' }),
    item('Domain & Hosting', '4500', { description: '.com domain + business hosting (1 year)', unit: 'Year', gstRate: '18', sac: '998315' }),
    item('Graphic Designing', '1500', { qty: '4', description: 'Social media creatives', unit: 'Design', gstRate: '12', sac: '998391' }),
  ] }),
  'long-address-and-descriptions': baseInv({ number: 'WEB-2026-003', client: client({ company: 'Shree Ganesh Infrastructure & Real Estate Developers Private Limited', address: 'Plot No. 17-18, Second Floor, Sector 44, Behind Galaxy Shopping Complex, Near Indian Oil Petrol Pump, Industrial Area Phase II\nSouth City Road', state: 'Haryana', pin: '122003' }), placeOfSupply: 'Haryana', roundOff: true, items: [
    item('Website Development', '45999.5', { description: longDesc, unit: 'Project' }),
    item('Mobile App Development', '120000', { description: `${longDesc} Also includes Android and iOS builds, push notifications, Play Store and App Store submission.`, unit: 'Project' }),
  ] }),
  'large-multi-page': baseInv({ number: 'WEB-2026-004', client: client(), placeOfSupply: 'Maharashtra', notes: 'Thank you for the long-term partnership.', items: Array.from({ length: 38 }, (_, i) => item(
    ['Website Maintenance', 'SEO Services', 'Social Media Management', 'Landing Page Development'][i % 4],
    String(1500 + i * 125.25), { qty: String((i % 3) + 1), description: i % 5 === 0 ? longDesc : `Work package ${i + 1} — monthly deliverables`, unit: 'Month', gstRate: ['18', '5', '12', '28'][i % 4] },
  )) }),
  'paid-non-gst': baseInv({ number: 'WEB-2026-005', invoiceType: 'regular', status: 'paid', client: client({ gstin: '', company: '' }), items: [item('Custom Service', '7500', { description: 'Consultation and setup', sac: '' })] }),
};

// ---------- payments ----------
test('payment history: partial, full, overpay, delete', () => {
  let inv = baseInv({ client: client({ state: 'Delhi' }), placeOfSupply: 'Delhi', items: [item('Website Development', '10000')] }); // 11,800.00
  const T = () => calcInvoice(inv, 'Delhi');
  assert.throws(() => addPaymentPatch(inv, T(), { date: '2026-12-01', amount: '20000' }), /more than the balance/);
  assert.throws(() => addPaymentPatch(inv, T(), { date: '2026-12-01', amount: '0' }), /amount/);
  inv = { ...inv, ...addPaymentPatch(inv, T(), { date: '2026-12-01', amount: '5000', method: 'UPI', reference: 'UTR1' }) };
  assert.equal(inv.status, 'partial');
  assert.equal(T().balanceDue, 680000);
  inv = { ...inv, ...markPaidPatch(inv, T(), 'Bank Transfer') };
  assert.equal(inv.status, 'paid');
  assert.equal(inv.payments.length, 2);
  assert.equal(inv.payments[1].amount, '6800.00');
  assert.equal(T().balanceDue, 0);
  inv = { ...inv, ...removePaymentPatch(inv, T(), inv.payments[0].id) };
  assert.equal(inv.status, 'partial');
  assert.equal(T().amountPaid, 680000);
});

test('legacy invoices without payment history keep their paid amount', () => {
  const inv = baseInv({ client: client({ state: 'Delhi' }), placeOfSupply: 'Delhi', status: 'partial', amountPaid: '3000', items: [item('X', '10000')] });
  const s = paymentSummary(inv, calcInvoice(inv, 'Delhi'));
  assert.equal(s.history.length, 0);
  assert.equal(s.earlier, 300000);
});

// ---------- reports ----------
test('monthly and yearly reports (financial + calendar year)', () => {
  const mk = (date, status) => {
    const invoice = baseInv({ invoiceDate: date, status, client: client({ state: 'Delhi' }), placeOfSupply: 'Delhi', items: [item('X', '1000')] }); // 1,180.00
    return { invoice, totals: calcInvoice(invoice, 'Delhi') };
  };
  const rows = [mk('2026-04-01', 'paid'), mk('2026-12-15', 'unpaid'), mk('2027-03-31', 'paid'), mk('2027-04-01', 'unpaid')];
  assert.equal(fyOf('2027-03-31'), 2026);
  assert.equal(fyOf('2027-04-01'), 2027);
  const fy = monthlyReport(rows, 'fy', 2026);
  assert.equal(fy.months[0].label, 'Apr 2026');
  assert.equal(fy.months[11].label, 'Mar 2027');
  assert.equal(fy.total.count, 3);
  assert.equal(fy.total.billed, 354000);
  assert.equal(fy.total.received, 236000);
  assert.equal(fy.total.outstanding, 118000);
  assert.equal(fy.total.tax, 54000);
  assert.equal(monthlyReport(rows, 'cy', 2027).total.count, 2);
  assert.deepEqual(yearlyReport(rows, 'fy').map((b) => [b.label, b.count]), [['FY 2027–28', 1], ['FY 2026–27', 3]]);
  assert.deepEqual(availableYears([], 'cy', new Date('2026-12-04')), [2026]);
});

test('saved business settings are never overwritten by defaults', () => {
  assert.equal(withBusinessDefaults({ gstin: '27ABCDE1234F1Z5' }).gstin, '27ABCDE1234F1Z5');
  assert.equal(withBusinessDefaults({ gstin: '' }).gstin, DEFAULT_BUSINESS.gstin);
  assert.equal(withBusinessDefaults({ upiId: 'me@bank' }).upiId, 'me@bank');
  assert.equal(DEFAULT_BUSINESS.upiId, '');
  assert.equal(DEFAULT_BUSINESS.accountNumber, '');
});

test('backup keeps payment history', () => {
  const inv = { id: 'i', number: 'WEB-2026-001', payments: [{ id: 'p', date: '2026-12-01', amount: '100.00' }] };
  const state = { business: DEFAULT_BUSINESS, clients: [], services: [], invoices: [inv], counters: {}, prefs: DEFAULT_PREFS };
  assert.deepEqual(validateBackup(JSON.parse(JSON.stringify(buildBackup(state)))).invoices[0].payments, inv.payments);
});

const outDir = process.argv[2];
Object.entries(scenarios).forEach(([name, inv]) => {
  test(`PDF renders: ${name}`, () => {
    const view = buildInvoiceView(inv, business, DEFAULT_PREFS);
    const doc = renderInvoicePdf(view, fonts);
    if (outDir) {
      fs.mkdirSync(outDir, { recursive: true });
      fs.writeFileSync(path.join(outDir, `${name}.pdf`), Buffer.from(doc.output('arraybuffer')));
    }
    const pages = doc.getNumberOfPages();
    assert.ok(pages >= 1);
    if (name === 'large-multi-page') assert.ok(pages >= 2, 'large invoice spans pages');
    if (name === 'one-service') assert.equal(pages, 1);
  });
});

test('PDF filename format', () => {
  assert.equal(invoiceFileName({ number: 'WEB-2026-001', client: { company: 'Sharma Traders Pvt. Ltd.' } }, { name: 'Webincoder' }), 'Webincoder-WEB-2026-001-Sharma-Traders-Pvt-Ltd.pdf');
  assert.equal(invoiceFileName({ number: 'WEB-2026-002', client: { name: 'Rahul Sharma' } }, { name: 'Webincoder' }), 'Webincoder-WEB-2026-002-Rahul-Sharma.pdf');
});

failures.forEach(({ name, e }) => console.error(`✗ ${name}\n  ${e.message}`));
console.log(`\n${passed} passed, ${failures.length} failed`);
if (failures.length) process.exit(1);
