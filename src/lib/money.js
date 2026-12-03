// All money is handled as integer paise to avoid floating-point errors.
// Decimal inputs (rates, quantities, percentages) are parsed from strings into
// scaled integers, so values like "1.005" never pass through binary floats.

/** Parse a decimal string/number into an integer scaled by 10^places (half-up rounding). */
export function parseScaled(value, places) {
  if (value === null || value === undefined) return 0;
  let s = String(value).trim().replace(/,/g, '');
  if (s === '' || s === '-' || s === '.') return 0;
  const neg = s.startsWith('-');
  if (neg) s = s.slice(1);
  if (!/^\d*\.?\d*$/.test(s)) return 0;
  const [intPart = '0', fracPart = ''] = s.split('.');
  const frac = (fracPart + '0'.repeat(places + 1)).slice(0, places + 1);
  let n = Number(intPart || '0') * 10 ** places + Number(frac.slice(0, places) || '0');
  if (Number(frac[places]) >= 5) n += 1; // half-up on the next digit
  return neg ? -n : n;
}

export const toPaise = (rupees) => parseScaled(rupees, 2);
export const paiseToRupeeString = (paise) => (paise / 100).toFixed(2);

/** Integer division with half-up rounding (works for non-negative numerators). */
export function divRound(numerator, denominator) {
  if (denominator === 0) return 0;
  const sign = Math.sign(numerator) * Math.sign(denominator);
  const n = Math.abs(numerator);
  const d = Math.abs(denominator);
  return sign * Math.floor((n * 2 + d) / (2 * d));
}

const inrFormatter = new Intl.NumberFormat('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

/** 123456 paise -> "1,234.56" */
export function formatAmount(paise) {
  return inrFormatter.format((paise || 0) / 100);
}

/** 123456 paise -> "₹1,234.56" (negative shown as "-₹…") */
export function formatINR(paise) {
  const p = paise || 0;
  return `${p < 0 ? '-' : ''}₹${formatAmount(Math.abs(p))}`;
}

/** Format a percentage stored as hundredths (1800 -> "18", 750 -> "7.5"). */
export function formatRate(centi) {
  const v = (centi || 0) / 100;
  return Number.isInteger(v) ? String(v) : String(Number(v.toFixed(2)));
}

/** Format a quantity stored as thousandths. */
export function formatQty(milli) {
  const v = (milli || 0) / 1000;
  return Number.isInteger(v) ? String(v) : String(Number(v.toFixed(3)));
}

// ---------- Amount in words (Indian numbering) ----------
const ONES = ['', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Eleven',
  'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen'];
const TENS = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];

function twoDigits(n) {
  if (n < 20) return ONES[n];
  return `${TENS[Math.floor(n / 10)]}${n % 10 ? ` ${ONES[n % 10]}` : ''}`;
}
function threeDigits(n) {
  const h = Math.floor(n / 100);
  const r = n % 100;
  return [h ? `${ONES[h]} Hundred` : '', r ? twoDigits(r) : ''].filter(Boolean).join(' ');
}
function integerToWords(n) {
  if (n === 0) return 'Zero';
  const parts = [];
  const crore = Math.floor(n / 10000000);
  n %= 10000000;
  const lakh = Math.floor(n / 100000);
  n %= 100000;
  const thousand = Math.floor(n / 1000);
  n %= 1000;
  if (crore) parts.push(`${integerToWords(crore)} Crore`);
  if (lakh) parts.push(`${twoDigits(lakh)} Lakh`);
  if (thousand) parts.push(`${twoDigits(thousand)} Thousand`);
  if (n) parts.push(threeDigits(n));
  return parts.join(' ');
}

export function amountInWords(paise) {
  const p = Math.abs(Math.round(paise || 0));
  const rupees = Math.floor(p / 100);
  const ps = p % 100;
  let words = `Indian Rupees ${integerToWords(rupees)}`;
  if (ps) words += ` and ${twoDigits(ps)} Paise`;
  return `${words} Only`;
}
