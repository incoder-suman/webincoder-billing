import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import InvoiceDocument from '../components/invoice/InvoiceDocument.jsx';
import { buildInvoiceView } from '../lib/invoiceView.js';
import { downloadInvoicePdf } from '../lib/pdf.js';
import { useStore } from './StoreContext.jsx';
import { useToast } from './ToastContext.jsx';

const OutputContext = createContext(null);

function waitForImages(root) {
  const imgs = [...root.querySelectorAll('img')];
  return Promise.all(imgs.map((img) => (img.complete ? Promise.resolve() : new Promise((r) => {
    img.onload = r;
    img.onerror = r;
  }))));
}

/**
 * Provides downloadPdf(invoice) and print(invoice). Printing renders only the
 * invoice document into #print-root; the app UI is hidden by print CSS.
 */
export function InvoiceOutputProvider({ children }) {
  const { business, prefs } = useStore();
  const toast = useToast();
  const [printView, setPrintView] = useState(null);
  const [busy, setBusy] = useState(null); // invoice id currently exporting
  const printRoot = typeof document !== 'undefined' ? document.getElementById('print-root') : null;
  const originalTitle = useRef(typeof document !== 'undefined' ? document.title : '');

  const viewFor = useCallback((invoice) => buildInvoiceView(invoice, business, prefs), [business, prefs]);

  const downloadPdf = useCallback(async (invoice) => {
    setBusy(invoice.id || 'draft');
    try {
      await downloadInvoicePdf(viewFor(invoice));
      toast.success('PDF downloaded', `${invoice.number} saved to your downloads.`);
    } catch (e) {
      console.error(e);
      toast.error('PDF export failed', e?.message || 'Please try again.');
    } finally {
      setBusy(null);
    }
  }, [viewFor, toast]);

  const print = useCallback((invoice) => {
    setPrintView(viewFor(invoice));
  }, [viewFor]);

  useEffect(() => {
    if (!printView || !printRoot) return undefined;
    let cancelled = false;
    const restore = () => {
      document.title = originalTitle.current;
      setPrintView(null);
    };
    (async () => {
      try {
        await document.fonts?.ready;
        await waitForImages(printRoot);
      } catch { /* continue anyway */ }
      if (cancelled) return;
      // The browser uses the document title as the default "Save as PDF" filename.
      document.title = printView.fileName.replace(/\.pdf$/, '');
      window.addEventListener('afterprint', restore, { once: true });
      window.print();
      // Some browsers do not fire afterprint reliably; clean up shortly after.
      setTimeout(() => { if (!cancelled) restore(); }, 1500);
    })();
    return () => {
      cancelled = true;
      window.removeEventListener('afterprint', restore);
    };
  }, [printView, printRoot]);

  const value = useMemo(() => ({ downloadPdf, print, viewFor, busy }), [downloadPdf, print, viewFor, busy]);

  return (
    <OutputContext.Provider value={value}>
      {children}
      {printView && printRoot && createPortal(<InvoiceDocument view={printView} mode="print" />, printRoot)}
    </OutputContext.Provider>
  );
}

export const useInvoiceOutput = () => useContext(OutputContext);
