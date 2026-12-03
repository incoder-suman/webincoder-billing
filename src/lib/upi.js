import QRCode from 'qrcode';

export const UPI_ID_REGEX = /^[a-zA-Z0-9.\-_]{2,256}@[a-zA-Z][a-zA-Z0-9.\-]{1,64}$/;

/**
 * Standard UPI deep link (NPCI linking spec):
 * upi://pay?pa=<vpa>&pn=<payee name>&am=<amount>&cu=INR&tn=<note>
 */
export function buildUpiUri({ upiId, payeeName, amountPaise, note, reference, merchant = false }) {
  if (!upiId) return '';
  const params = [
    ['pa', upiId.trim()],
    ['pn', (payeeName || '').trim()],
  ];
  if (amountPaise && amountPaise > 0) params.push(['am', (amountPaise / 100).toFixed(2)]);
  params.push(['cu', 'INR']);
  if (note) params.push(['tn', note.slice(0, 80)]);
  // `tr` (transaction ref) is only for registered merchants; apps like GPay may
  // reject personal UPI IDs when it is present, so the invoice number goes in `tn`.
  if (reference && merchant) params.push(['tr', reference.replace(/[^A-Za-z0-9-]/g, '').slice(0, 35)]);
  return `upi://pay?${params
    .filter(([, v]) => v)
    // keep a literal '@' in pa: some UPI apps do not decode %40
    .map(([k, v]) => `${k}=${encodeURIComponent(v).replace(/%40/g, '@')}`)
    .join('&')}`;
}

/** Returns a boolean matrix for the QR code (true = dark module). */
export function qrMatrix(text) {
  const qr = QRCode.create(text, { errorCorrectionLevel: 'M' });
  const size = qr.modules.size;
  const data = qr.modules.data;
  const rows = [];
  for (let y = 0; y < size; y += 1) {
    const row = [];
    for (let x = 0; x < size; x += 1) row.push(!!data[y * size + x]);
    rows.push(row);
  }
  return rows;
}

/** SVG path data for a QR matrix in a viewBox of size x size. */
export function qrSvgPath(matrix) {
  let d = '';
  matrix.forEach((row, y) => {
    let x = 0;
    while (x < row.length) {
      if (row[x]) {
        let w = 1;
        while (x + w < row.length && row[x + w]) w += 1;
        d += `M${x} ${y}h${w}v1h-${w}z`;
        x += w;
      } else x += 1;
    }
  });
  return d;
}

/** Everything the invoice needs to render the payment QR. */
export function paymentQrFor(invoice, totals, business, prefs) {
  if (totals.balanceDue <= 0) return null;
  if (business.qrMode === 'uploaded' && business.qrImage) return { kind: 'image', src: business.qrImage };
  if (business.qrMode === 'none' || !business.upiId) return null;
  const uri = buildUpiUri({
    upiId: business.upiId,
    payeeName: business.upiName || business.accountHolder || business.name,
    amountPaise: prefs.includeAmountInQr ? totals.balanceDue : 0,
    note: `Invoice ${invoice.number}`,
    reference: invoice.number,
  });
  return { kind: 'matrix', uri, matrix: qrMatrix(uri), amountIncluded: !!prefs.includeAmountInQr };
}
