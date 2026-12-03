import { useMemo, useRef, useState } from 'react';
import {
  Building2, ImageUp, Phone, Landmark, QrCode, FileCog, Save, Trash2, Upload, RotateCcw,
} from 'lucide-react';
import { Card, CardHeader, PageHeader } from '../components/ui/Card.jsx';
import Button from '../components/ui/Button.jsx';
import { Input, Select, Textarea, Toggle } from '../components/ui/Field.jsx';
import { useStore } from '../context/StoreContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { STATES, isValidGstin } from '../lib/states.js';
import { GST_PRESETS } from '../lib/calc.js';
import { UPI_ID_REGEX, buildUpiUri, qrMatrix, qrSvgPath } from '../lib/upi.js';
import { processImageFile } from '../lib/image.js';
import { formatInvoiceNumber } from '../lib/invoiceNumber.js';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const IFSC_RE = /^[A-Z]{4}0[A-Z0-9]{6}$/;

function ImageDrop({ label, help, value, onFile, onRemove, busy, aspect = 'wide' }) {
  const input = useRef(null);
  return (
    <div className="flex flex-wrap items-center gap-5">
      <div className={`flex flex-none items-center justify-center overflow-hidden rounded-xl border border-dashed border-slate-300 bg-[repeating-conic-gradient(#f8fafc_0_25%,#fff_0_50%)] bg-[length:16px_16px] ${aspect === 'wide' ? 'h-24 w-56' : 'h-32 w-32'}`}>
        {value ? <img src={value} alt={label} className="max-h-full max-w-full object-contain p-2" /> : <ImageUp className="h-7 w-7 text-ink-faint" />}
      </div>
      <div>
        <p className="text-sm font-medium text-ink">{label}</p>
        <p className="mt-0.5 max-w-xs text-xs text-ink-muted">{help}</p>
        <div className="mt-3 flex gap-2">
          <input ref={input} type="file" accept="image/png,image/jpeg,image/webp,image/svg+xml" className="hidden"
            onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) onFile(f); }} />
          <Button size="sm" variant="secondary" icon={Upload} loading={busy} onClick={() => input.current?.click()}>{value ? 'Replace' : 'Upload'}</Button>
          {value && <Button size="sm" variant="danger-ghost" icon={Trash2} onClick={onRemove}>Remove</Button>}
        </div>
      </div>
    </div>
  );
}

export default function Settings() {
  const { business, prefs, saveBusiness, savePrefs, counters, invoices } = useStore();
  const toast = useToast();
  const [b, setB] = useState(business);
  const [p, setP] = useState(prefs);
  const [errors, setErrors] = useState({});
  const [uploading, setUploading] = useState('');

  const dirty = JSON.stringify(b) !== JSON.stringify(business) || JSON.stringify(p) !== JSON.stringify(prefs);
  const setBiz = (patch) => setB((s) => ({ ...s, ...patch }));
  const setPref = (patch) => setP((s) => ({ ...s, ...patch }));

  const upload = async (file, kind) => {
    setUploading(kind);
    try {
      const { dataUrl, width, height } = await processImageFile(file, { maxSize: kind === 'logo' ? 800 : 600 });
      if (kind === 'logo') setBiz({ logo: dataUrl, logoWidth: width, logoHeight: height });
      else setBiz({ qrImage: dataUrl, qrMode: 'uploaded' });
      if (kind === 'logo' && Math.max(width, height) < 400) {
        toast.warning('Low-resolution logo', `This image is only ${width}×${height}px and may look blurry in PDFs. A logo 600px+ wide is recommended.`);
      } else {
        toast.info('Image ready', 'Click “Save changes” to keep it.');
      }
    } catch (e) {
      toast.error('Upload failed', e.message);
    } finally {
      setUploading('');
    }
  };

  const gstSelect = GST_PRESETS.map(String).includes(String(Number(p.defaultGstRate || 0))) ? String(Number(p.defaultGstRate || 0)) : 'custom';
  const year = new Date().getFullYear();
  const nextNumber = useMemo(() => {
    const prefix = (p.invoicePrefix || 'WEB').trim();
    let seq = (counters[year] || 0) + 1;
    const taken = new Set(invoices.map((i) => i.number));
    let n = formatInvoiceNumber(prefix, year, seq, Number(p.numberPadding) || 3);
    while (taken.has(n)) { seq += 1; n = formatInvoiceNumber(prefix, year, seq, Number(p.numberPadding) || 3); }
    return n;
  }, [p.invoicePrefix, p.numberPadding, counters, invoices, year]);

  const sampleUri = b.upiId ? buildUpiUri({
    upiId: b.upiId, payeeName: b.upiName || b.accountHolder || b.name, amountPaise: p.includeAmountInQr ? 1180000 : 0, note: `Invoice ${nextNumber}`, reference: nextNumber,
  }) : '';
  const sampleQr = useMemo(() => {
    if (!sampleUri || !UPI_ID_REGEX.test(b.upiId)) return null;
    const m = qrMatrix(sampleUri);
    return { n: m.length, d: qrSvgPath(m) };
  }, [sampleUri, b.upiId]);

  const save = (ev) => {
    ev?.preventDefault();
    const e = {};
    if (!b.name.trim()) e.name = 'Business name is required.';
    if (b.gstin && !isValidGstin(b.gstin)) e.gstin = 'GSTIN should be 15 characters, e.g. 07ABCDE1234F1Z5.';
    if (b.email && !EMAIL_RE.test(b.email)) e.email = 'Enter a valid email address.';
    if (b.ifsc && !IFSC_RE.test(b.ifsc.toUpperCase())) e.ifsc = 'IFSC should look like HDFC0001234.';
    if (b.accountNumber && !/^\d{6,20}$/.test(b.accountNumber)) e.accountNumber = 'Account number should be 6–20 digits.';
    if (b.upiId && !UPI_ID_REGEX.test(b.upiId.trim())) e.upiId = 'UPI ID should look like name@bank.';
    if (!/^[A-Za-z0-9]{1,10}$/.test((p.invoicePrefix || '').trim())) e.invoicePrefix = 'Use 1–10 letters or numbers.';
    const days = Number(p.defaultDueDays);
    if (!Number.isInteger(days) || days < 0 || days > 365) e.defaultDueDays = 'Enter 0–365 days.';
    setErrors(e);
    if (Object.keys(e).length) {
      toast.error('Please fix the highlighted fields');
      setTimeout(() => document.querySelector('[aria-invalid="true"]')?.focus(), 50);
      return;
    }
    const nb = { ...b, name: b.name.trim(), gstin: b.gstin.trim().toUpperCase(), ifsc: b.ifsc.trim().toUpperCase(), upiId: b.upiId.trim() };
    const np = { ...p, invoicePrefix: p.invoicePrefix.trim().toUpperCase(), numberPadding: Number(p.numberPadding) || 3, defaultDueDays: days };
    if (saveBusiness(nb) && savePrefs(np)) {
      setB(nb);
      setP(np);
      toast.success('Settings saved', 'Your invoices will use these details.');
    }
  };

  return (
    <form onSubmit={save} noValidate className="pb-24">
      <PageHeader
        title="Business Settings"
        description="These details appear automatically on every invoice, print and PDF."
        actions={<Button type="submit" icon={Save} disabled={!dirty}>Save changes</Button>}
      />

      <div className="grid gap-6 xl:grid-cols-2">
        <Card>
          <CardHeader icon={Building2} title="Business profile" description="Shown in the FROM section" />
          <div className="grid gap-4 p-5 sm:grid-cols-2 sm:p-6">
            <Input label="Business name" required value={b.name} error={errors.name} onChange={(e) => setBiz({ name: e.target.value })} />
            <Input label="GSTIN" value={b.gstin} error={errors.gstin} inputClassName="uppercase tabular" onChange={(e) => setBiz({ gstin: e.target.value.toUpperCase().replace(/\s/g, '').slice(0, 15) })} />
            <Textarea label="Address" rows={5} value={b.address} onChange={(e) => setBiz({ address: e.target.value })} className="sm:col-span-2" help="Line breaks are kept tidy on the invoice." />
            <Select label="Business state" value={b.state} onChange={(e) => setBiz({ state: e.target.value })} help="Used to decide CGST + SGST vs IGST.">
              {STATES.map((s) => <option key={s.code} value={s.name}>{s.name} ({s.code})</option>)}
            </Select>
            <Input label="Authorised signatory" hint="Optional" value={b.signatoryName} onChange={(e) => setBiz({ signatoryName: e.target.value })} placeholder="Name printed above the signature line" />
          </div>
        </Card>

        <div className="space-y-6">
          <Card>
            <CardHeader icon={ImageUp} title="Logo" description="Appears top-left on invoices (aspect ratio preserved)" />
            <div className="p-5 sm:p-6">
              <ImageDrop label="Business logo" help="PNG with transparent background works best. Wide logos look great." value={b.logo}
                busy={uploading === 'logo'} onFile={(f) => upload(f, 'logo')} onRemove={() => setBiz({ logo: '', logoWidth: 0, logoHeight: 0 })} />
            </div>
          </Card>
          <Card>
            <CardHeader icon={Phone} title="Contact" description="Shown in FROM and the invoice footer" />
            <div className="grid gap-4 p-5 sm:grid-cols-2 sm:p-6">
              <Input label="Phone" type="tel" value={b.phone} onChange={(e) => setBiz({ phone: e.target.value })} placeholder="+91 98xxxxxxx" />
              <Input label="Email" type="email" value={b.email} error={errors.email} onChange={(e) => setBiz({ email: e.target.value })} placeholder="hello@webincoder.com" />
              <Input label="Website" value={b.website} onChange={(e) => setBiz({ website: e.target.value })} className="sm:col-span-2" placeholder="www.webincoder.com" />
            </div>
          </Card>
        </div>

        <Card>
          <CardHeader icon={Landmark} title="Bank details" description="Printed in the payment section" />
          <div className="grid gap-4 p-5 sm:grid-cols-2 sm:p-6">
            <Input label="Bank name" value={b.bankName} onChange={(e) => setBiz({ bankName: e.target.value })} placeholder="HDFC Bank" />
            <Input label="Account holder name" value={b.accountHolder} onChange={(e) => setBiz({ accountHolder: e.target.value })} />
            <Input label="Account number" inputMode="numeric" value={b.accountNumber} error={errors.accountNumber} inputClassName="tabular" onChange={(e) => setBiz({ accountNumber: e.target.value.replace(/\s/g, '') })} />
            <Input label="IFSC" value={b.ifsc} error={errors.ifsc} inputClassName="uppercase tabular" onChange={(e) => setBiz({ ifsc: e.target.value.toUpperCase().replace(/\s/g, '').slice(0, 11) })} />
            <Input label="Branch" value={b.branch} onChange={(e) => setBiz({ branch: e.target.value })} className="sm:col-span-2" />
          </div>
        </Card>

        <Card>
          <CardHeader icon={QrCode} title="UPI payments" description="“Scan to pay” QR on unpaid invoices" />
          <div className="grid gap-5 p-5 sm:p-6 md:grid-cols-[1fr_auto]">
            <div className="space-y-4">
              <Input label="UPI ID" value={b.upiId} error={errors.upiId} onChange={(e) => setBiz({ upiId: e.target.value.trim() })} placeholder="yourname@okhdfcbank" />
              <Input label="Payee name" hint="Optional" value={b.upiName} onChange={(e) => setBiz({ upiName: e.target.value })} placeholder={b.accountHolder || b.name} help="Name shown in the payer’s UPI app." />
              <div>
                <p className="mb-1.5 text-[13px] font-medium text-ink-soft">QR code on invoices</p>
                <div className="inline-flex w-full rounded-lg bg-slate-100 p-1">
                  {[['dynamic', 'Dynamic UPI QR'], ['uploaded', 'Uploaded image'], ['none', 'Don’t show']].map(([v, l]) => (
                    <button key={v} type="button" onClick={() => setBiz({ qrMode: v })}
                      className={`flex-1 rounded-md px-2 py-1.5 text-[13px] font-medium transition ${b.qrMode === v ? 'bg-white text-ink shadow-sm' : 'text-ink-muted hover:text-ink'}`}>{l}</button>
                  ))}
                </div>
              </div>
              {b.qrMode === 'dynamic' && (
                <Toggle checked={!!p.includeAmountInQr} onChange={(v) => setPref({ includeAmountInQr: v })}
                  label="Include invoice amount" description="The QR pre-fills the balance due, so clients just confirm and pay." />
              )}
              {b.qrMode === 'uploaded' && (
                <ImageDrop aspect="square" label="Payment QR image" help="Upload the QR from your bank or UPI app. The amount is not pre-filled." value={b.qrImage}
                  busy={uploading === 'qr'} onFile={(f) => upload(f, 'qr')} onRemove={() => setBiz({ qrImage: '' })} />
              )}
            </div>
            {b.qrMode === 'dynamic' && (
              <div className="flex flex-col items-center rounded-xl bg-brand-50 p-4 md:w-48">
                <div className="flex h-36 w-36 items-center justify-center rounded-lg bg-white p-2.5 shadow-sm">
                  {sampleQr ? (
                    <svg viewBox={`0 0 ${sampleQr.n} ${sampleQr.n}`} shapeRendering="crispEdges" className="h-full w-full" role="img" aria-label="Sample UPI QR">
                      <path d={sampleQr.d} fill="#0f172a" />
                    </svg>
                  ) : <QrCode className="h-10 w-10 text-slate-300" />}
                </div>
                <p className="mt-3 text-[11px] font-semibold tracking-[0.2em] text-brand-600">SCAN TO PAY</p>
                <p className="mt-1 text-center text-[11px] text-ink-muted">{sampleQr ? (p.includeAmountInQr ? 'Sample: ₹11,800.00' : 'Any amount') : 'Enter a valid UPI ID'}</p>
              </div>
            )}
          </div>
          {b.qrMode === 'dynamic' && sampleQr && (
            <div className="border-t border-slate-100 px-5 py-3 sm:px-6">
              <p className="break-all font-mono text-[11px] text-ink-faint">{sampleUri}</p>
            </div>
          )}
        </Card>

        <Card className="xl:col-span-2">
          <CardHeader icon={FileCog} title="Invoice preferences" description={`Next invoice number: ${nextNumber}`} />
          <div className="grid gap-4 p-5 sm:grid-cols-2 sm:p-6 lg:grid-cols-4">
            <Input label="Number prefix" value={p.invoicePrefix} error={errors.invoicePrefix} onChange={(e) => setPref({ invoicePrefix: e.target.value.toUpperCase() })} help={`Format: ${(p.invoicePrefix || 'WEB').toUpperCase()}-${year}-001`} />
            <Select label="Number digits" value={String(p.numberPadding)} onChange={(e) => setPref({ numberPadding: Number(e.target.value) })}>
              {[3, 4, 5].map((n) => <option key={n} value={n}>{n} digits ({'0'.repeat(n - 1)}1)</option>)}
            </Select>
            <Input label="Default due in (days)" type="number" min="0" max="365" value={p.defaultDueDays} error={errors.defaultDueDays} onChange={(e) => setPref({ defaultDueDays: e.target.value })} />
            <div>
              <Select label="Default GST rate" value={gstSelect} onChange={(e) => setPref({ defaultGstRate: e.target.value === 'custom' ? '' : e.target.value })}>
                <option value="0">No GST</option>
                {GST_PRESETS.filter(Boolean).map((r) => <option key={r} value={String(r)}>{r}%</option>)}
                <option value="custom">Custom…</option>
              </Select>
              {gstSelect === 'custom' && <Input className="mt-2" type="number" min="0" max="100" step="0.01" suffix="%" aria-label="Custom default GST" value={p.defaultGstRate} onChange={(e) => setPref({ defaultGstRate: e.target.value })} />}
            </div>
            <Textarea label="Default notes" rows={3} value={p.defaultNotes} onChange={(e) => setPref({ defaultNotes: e.target.value })} className="sm:col-span-2" />
            <Textarea label="Default terms & conditions" rows={3} value={p.defaultTerms} onChange={(e) => setPref({ defaultTerms: e.target.value })} className="sm:col-span-2" />
            <div className="sm:col-span-2 lg:col-span-4">
              <Toggle checked={!!p.roundOffDefault} onChange={(v) => setPref({ roundOffDefault: v })} label="Round off totals by default" description="New invoices start with the grand total rounded to the nearest rupee." />
            </div>
          </div>
        </Card>
      </div>

      {dirty && (
        <div className="fixed inset-x-0 bottom-0 z-40 lg:left-64">
          <div className="mx-auto mb-4 flex max-w-3xl animate-pop-in items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white/95 px-5 py-3 shadow-lift backdrop-blur max-sm:mx-3">
            <p className="text-sm font-medium text-ink">You have unsaved changes</p>
            <div className="flex gap-2">
              <Button variant="ghost" icon={RotateCcw} onClick={() => { setB(business); setP(prefs); setErrors({}); }}>Discard</Button>
              <Button type="submit" icon={Save}>Save changes</Button>
            </div>
          </div>
        </div>
      )}
    </form>
  );
}
