import { useRef, useState } from 'react';
import { Download, Upload, ShieldCheck, FileJson, AlertTriangle, HardDrive } from 'lucide-react';
import { Card, CardHeader, PageHeader } from '../components/ui/Card.jsx';
import Button from '../components/ui/Button.jsx';
import { useStore } from '../context/StoreContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { useConfirm } from '../context/ConfirmContext.jsx';
import { NS, OLD_DEMO_NS, buildBackup, validateBackup } from '../lib/storage.js';
import { toISODate } from '../lib/dates.js';

function storageUsageKb() {
  try {
    let bytes = 0;
    for (let i = 0; i < localStorage.length; i += 1) {
      const k = localStorage.key(i);
      if (k.startsWith(NS) && !k.startsWith(OLD_DEMO_NS)) bytes += (k.length + (localStorage.getItem(k) || '').length) * 2;
    }
    return Math.round(bytes / 1024);
  } catch {
    return 0;
  }
}

export default function Backup() {
  const store = useStore();
  const toast = useToast();
  const confirm = useConfirm();
  const fileRef = useRef(null);
  const [importing, setImporting] = useState(false);
  const usage = storageUsageKb();

  const exportData = () => {
    try {
      const json = JSON.stringify(buildBackup(store), null, 2);
      const blob = new Blob([json], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `webincoder-billing-backup-${toISODate()}.json`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      toast.success('Backup downloaded', `${store.invoices.length} invoices, ${store.clients.length} clients, ${store.services.length} services.`);
    } catch (e) {
      toast.error('Export failed', e.message);
    }
  };

  const importFile = async (file) => {
    setImporting(true);
    try {
      const text = await file.text();
      let json;
      try { json = JSON.parse(text); } catch { throw new Error('This file is not valid JSON.'); }
      const data = validateBackup(json);
      const ok = await confirm({
        title: 'Replace all current data?',
        message: (
          <>
            <p>This backup{json.exportedAt ? ` from ${new Date(json.exportedAt).toLocaleString('en-IN')}` : ''} contains:</p>
            <ul className="mt-2 list-inside list-disc text-ink-soft">
              <li>{data.invoices.length} invoices</li>
              <li>{data.clients.length} clients</li>
              <li>{data.services.length} services</li>
              <li>Business profile: {data.business.name}</li>
            </ul>
            <p className="mt-2">Your current data ({store.invoices.length} invoices, {store.clients.length} clients) will be <b>replaced</b>. Consider exporting a backup first.</p>
          </>
        ),
        confirmText: 'Replace data',
        danger: true,
      });
      if (!ok) return;
      if (store.replaceAll(data)) toast.success('Backup restored', 'All data has been replaced with the backup.');
    } catch (e) {
      toast.error('Import failed', e.message);
    } finally {
      setImporting(false);
    }
  };

  const stats = [
    ['Invoices', store.invoices.length],
    ['Clients', store.clients.length],
    ['Services', store.services.length],
    ['Storage used', `${usage} KB`],
  ];

  return (
    <>
      <PageHeader title="Backup & Restore" description="Your data lives in this browser. Export regular backups to keep it safe." />

      <div className="mb-6 grid grid-cols-2 gap-4 md:grid-cols-4">
        {stats.map(([k, v]) => (
          <Card key={k} className="p-4">
            <p className="text-[13px] text-ink-muted">{k}</p>
            <p className="tabular mt-1 text-xl font-semibold text-ink">{v}</p>
          </Card>
        ))}
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader icon={Download} title="Export backup" description="Download everything as a single JSON file" />
          <div className="p-5 sm:p-6">
            <ul className="space-y-2 text-sm text-ink-soft">
              {['Business profile, logo and payment details', 'All invoices and the invoice number counter', 'Clients and service library', 'Preferences'].map((t) => (
                <li key={t} className="flex items-center gap-2"><ShieldCheck className="h-4 w-4 text-emerald-500" />{t}</li>
              ))}
            </ul>
            <Button className="mt-6" icon={FileJson} onClick={exportData}>Export data (.json)</Button>
          </div>
        </Card>

        <Card>
          <CardHeader icon={Upload} title="Restore backup" description="Import a previously exported JSON file" />
          <div className="p-5 sm:p-6">
            <div className="flex gap-3 rounded-xl border border-amber-200 bg-amber-50 p-3.5 text-sm text-amber-800">
              <AlertTriangle className="mt-0.5 h-4 w-4 flex-none" />
              <p>Restoring replaces all current data in this browser. You’ll see a summary and confirm before anything changes.</p>
            </div>
            <input ref={fileRef} type="file" accept="application/json,.json" className="hidden"
              onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) importFile(f); }} />
            <Button className="mt-6" variant="secondary" icon={Upload} loading={importing} onClick={() => fileRef.current?.click()}>Choose backup file…</Button>
          </div>
        </Card>
      </div>

      <p className="mt-6 flex items-center gap-2 text-xs text-ink-faint">
        <HardDrive className="h-3.5 w-3.5" /> Data is stored in this browser’s LocalStorage. Clearing browser data or using another browser/computer won’t show it — restore a backup there.
      </p>
    </>
  );
}
