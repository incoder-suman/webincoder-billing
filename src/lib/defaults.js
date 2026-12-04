export const BRAND = '#0F97C0';

export const DEFAULT_BUSINESS = {
  name: 'Webincoder',
  // Bank, UPI, phone and email are entered in Business Settings and stay in this browser only.
  gstin: '07HUJPK2883P1ZO',
  address: 'GRAM SABHA SEWAK PARK\nGALI NO-2\nNEAR METRO STATION\nUttam Nagar\nNew Delhi, South West Delhi\nDelhi – 110059, India',
  state: 'Delhi',
  phone: '',
  email: '',
  website: '',
  logo: '', // PNG data URL
  logoWidth: 0,
  logoHeight: 0,
  bankName: '',
  accountHolder: '',
  accountNumber: '',
  ifsc: '',
  branch: '',
  upiId: '',
  upiName: '',
  qrMode: 'dynamic', // 'dynamic' | 'uploaded' | 'none'
  qrImage: '', // uploaded payment QR (PNG data URL)
  signatoryName: '',
};

export const DEFAULT_PREFS = {
  invoicePrefix: 'WEB',
  numberPadding: 3,
  defaultDueDays: 15,
  defaultGstRate: '18',
  includeAmountInQr: true,
  roundOffDefault: false,
  defaultNotes: '',
  defaultTerms: 'Payment is due by the due date mentioned above.\nPlease quote the invoice number when making payment.',
};

/** Starter services offered (not auto-inserted) in the empty service library. */
export const STARTER_SERVICES = [
  { name: 'Website Development', description: 'Custom responsive website design and development', unit: 'Project', sac: '998314' },
  { name: 'Landing Page Development', description: 'High-converting single page website', unit: 'Page', sac: '998314' },
  { name: 'WordPress Development', description: 'WordPress website setup, theme customisation and plugins', unit: 'Project', sac: '998314' },
  { name: 'SEO Services', description: 'On-page and off-page search engine optimisation', unit: 'Month', sac: '998365' },
  { name: 'Social Media Management', description: 'Content planning, posting and account management', unit: 'Month', sac: '998366' },
  { name: 'Graphic Designing', description: 'Logos, banners, creatives and brand assets', unit: 'Design', sac: '998391' },
  { name: 'Mobile App Development', description: 'Android / iOS application development', unit: 'Project', sac: '998314' },
  { name: 'Domain & Hosting', description: 'Domain registration and web hosting (annual)', unit: 'Year', sac: '998315' },
  { name: 'Website Maintenance', description: 'Updates, backups, security and support', unit: 'Month', sac: '998316' },
  { name: 'Custom Service', description: '', unit: 'Nos', sac: '' },
];

export const UNITS = ['Nos', 'Project', 'Page', 'Hour', 'Day', 'Month', 'Year', 'Design', 'Item'];

export function uid() {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) return crypto.randomUUID();
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

export function emptyItem(gstRate = '18') {
  return {
    id: uid(), serviceId: '', name: '', description: '', sac: '', unit: 'Nos',
    qty: '1', rate: '', discount: '', discountType: 'amount', gstRate,
  };
}
