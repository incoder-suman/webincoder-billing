import { DEFAULT_BUSINESS, DEFAULT_PREFS, STARTER_SERVICES } from './defaults.js';
import { addDays, toISODate } from './dates.js';
import { bumpCounters, formatInvoiceNumber } from './invoiceNumber.js';

/**
 * Demo / showcase mode.
 *
 * On by default in production builds (`npm run build`), so a public deployment never
 * shows real business data. Off in `npm run dev`. Override with VITE_DEMO_MODE=true|false,
 * or use `npm run build:private` for a non-demo production build.
 *
 * In demo mode the app uses a separate LocalStorage namespace, so it can never read or
 * overwrite real data saved by the non-demo app on the same origin.
 */
const env = import.meta.env || {};
export const DEMO_MODE = env.VITE_DEMO_MODE
  ? env.VITE_DEMO_MODE === 'true'
  : !!env.PROD && env.MODE !== 'private';

/* All details below are fictional. GSTINs only match the format; the UPI ID uses a
   non-existent handle so a scanned demo QR cannot send money to anyone. */
export const DEMO_BUSINESS = {
  ...DEFAULT_BUSINESS,
  name: 'Webincoder',
  gstin: '07ABCDE1234F1Z5',
  address: '101, Demo Business Centre\nConnaught Place\nNew Delhi – 110001\nIndia',
  state: 'Delhi',
  phone: '+91 90000 00000',
  email: 'billing@example.com',
  website: 'www.example.com',
  bankName: 'Demo Bank',
  accountHolder: 'Webincoder (Demo)',
  accountNumber: '000000000000',
  ifsc: 'DEMO0000000',
  branch: 'Demo Branch',
  upiId: 'webincoder.demo@example',
  upiName: 'Webincoder Demo',
  qrMode: 'dynamic',
  qrImage: '',
  signatoryName: 'Demo Signatory',
};

const CLIENTS = [
  { id: 'demo-c1', name: 'Aarav Mehta', company: 'Northwind Retail Pvt. Ltd.', gstin: '07AABCN1234A1Z2', phone: '+91 90000 11111', email: 'accounts@northwind.example', address: 'Unit 12, Sample Trade Tower\nNehru Place', state: 'Delhi', pin: '110019' },
  { id: 'demo-c2', name: 'Priya Nair', company: 'Bluefin Foods LLP', gstin: '27AAFFB5678C1Z9', phone: '+91 90000 22222', email: 'finance@bluefin.example', address: '4th Floor, Example Business Park\nAndheri East', state: 'Maharashtra', pin: '400069' },
  { id: 'demo-c3', name: 'Rohan Iyer', company: 'Sunrise Wellness Clinic', gstin: '29AAJCS9012D1Z4', phone: '+91 90000 33333', email: 'admin@sunrise.example', address: '22, Demo Main Road\nIndiranagar', state: 'Karnataka', pin: '560038' },
  { id: 'demo-c4', name: 'Neha Kapoor', company: 'Kapoor Design Studio', gstin: '', phone: '+91 90000 44444', email: 'neha@kapoordesign.example', address: '8, Sample Lane, Sector 15', state: 'Haryana', pin: '122001' },
];

const PRICES = {
  'Website Development': '35000', 'Landing Page Development': '12000', 'WordPress Development': '25000',
  'SEO Services': '8000', 'Social Media Management': '10000', 'Graphic Designing': '1500',
  'Mobile App Development': '120000', 'Domain & Hosting': '4500', 'Website Maintenance': '3000', 'Custom Service': '',
};

const item = (n, name, description, rate, extra = {}) => {
  const s = STARTER_SERVICES.find((x) => x.name === name) || {};
  return {
    id: `demo-i${n}`, serviceId: `demo-s-${name}`, name, description, sac: s.sac || '', unit: s.unit || 'Nos',
    qty: '1', rate, discount: '', discountType: 'amount', gstRate: '18', ...extra,
  };
};

/** Fresh sample data, with dates relative to today so the dashboard always looks current. */
export function buildDemoData(today = toISODate()) {
  const now = new Date().toISOString();
  const services = STARTER_SERVICES.map((s) => ({
    ...s, id: `demo-s-${s.name}`, price: PRICES[s.name] || '', gstRate: '18', createdAt: now, updatedAt: now,
  }));
  const clients = CLIENTS.map((c) => ({ ...c, createdAt: now, updatedAt: now }));
  const byId = Object.fromEntries(clients.map((c) => [c.id, c]));

  const plan = [
    { daysAgo: 75, client: 'demo-c1', status: 'paid', items: [item(1, 'Website Development', 'Responsive business website (6 pages)', '35000'), item(2, 'Domain & Hosting', '.com domain + business hosting (1 year)', '4500')] },
    { daysAgo: 52, client: 'demo-c2', status: 'paid', items: [item(3, 'SEO Services', 'Monthly SEO retainer', '8000', { qty: '3', discount: '10', discountType: 'percent' })] },
    { daysAgo: 40, client: 'demo-c3', status: 'unpaid', items: [item(4, 'Landing Page Development', 'Appointment booking landing page', '12000'), item(5, 'Graphic Designing', 'Social media creatives', '1500', { qty: '4', gstRate: '12' })] },
    { daysAgo: 21, client: 'demo-c2', status: 'partial', amountPaid: '20000', items: [item(6, 'Mobile App Development', 'Android ordering app — phase 1', '60000')], notes: 'Balance payable on delivery of phase 1.' },
    { daysAgo: 12, client: 'demo-c4', status: 'unpaid', invoiceType: 'regular', items: [item(7, 'Graphic Designing', 'Logo and brand kit', '1500', { qty: '6' })] },
    { daysAgo: 4, client: 'demo-c1', status: 'unpaid', roundOff: true, items: [item(8, 'Website Maintenance', 'Updates, backups and security', '3000', { qty: '3' }), item(9, 'Social Media Management', 'Instagram + Facebook management', '10000')] },
  ];

  let counters = {};
  const seqByYear = {};
  const invoices = plan.map((p, i) => {
    const invoiceDate = addDays(today, -p.daysAgo);
    const year = Number(invoiceDate.slice(0, 4));
    seqByYear[year] = (seqByYear[year] || 0) + 1;
    const number = formatInvoiceNumber(DEFAULT_PREFS.invoicePrefix, year, seqByYear[year], DEFAULT_PREFS.numberPadding);
    counters = bumpCounters(counters, number, DEFAULT_PREFS.invoicePrefix);
    const client = byId[p.client];
    return {
      id: `demo-inv-${i + 1}`,
      number,
      invoiceDate,
      dueDate: addDays(invoiceDate, DEFAULT_PREFS.defaultDueDays),
      invoiceType: p.invoiceType || 'tax',
      taxMode: 'auto',
      status: p.status,
      amountPaid: p.amountPaid || '',
      roundOff: !!p.roundOff,
      clientId: client.id,
      client: { name: client.name, company: client.company, gstin: client.gstin, phone: client.phone, email: client.email, address: client.address, state: client.state, pin: client.pin },
      placeOfSupply: client.state,
      items: p.items,
      notes: p.notes || 'Thank you for your business!',
      terms: DEFAULT_PREFS.defaultTerms,
      createdAt: now,
      updatedAt: now,
    };
  }).reverse(); // newest first, matching how the store adds invoices

  return {
    business: { ...DEMO_BUSINESS },
    prefs: { ...DEFAULT_PREFS, defaultNotes: 'Thank you for your business!' },
    clients,
    services,
    invoices,
    counters,
  };
}
