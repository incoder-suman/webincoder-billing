import { useCallback, useMemo } from 'react';
import { useStore } from '../context/StoreContext.jsx';
import { useConfirm } from '../context/ConfirmContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { useInvoiceOutput } from '../context/InvoiceOutputContext.jsx';
import { calcInvoice, effectiveStatus } from '../lib/calc.js';

export function useInvoiceActions() {
  const { deleteInvoice } = useStore();
  const confirm = useConfirm();
  const toast = useToast();
  const { downloadPdf, print, busy } = useInvoiceOutput();

  const remove = useCallback(async (invoice, after) => {
    const ok = await confirm({
      title: `Delete invoice ${invoice.number}?`,
      message: 'This permanently removes the invoice. Its number will not be reused for future invoices.',
      confirmText: 'Delete invoice',
      danger: true,
    });
    if (!ok) return false;
    if (deleteInvoice(invoice.id)) {
      toast.success('Invoice deleted', invoice.number);
      after?.();
      return true;
    }
    return false;
  }, [confirm, deleteInvoice, toast]);

  return { download: downloadPdf, print, remove, busy };
}

/** Invoices decorated with computed totals and effective status. */
export function useInvoiceRows() {
  const { invoices, business } = useStore();
  return useMemo(() => invoices.map((invoice) => ({
    invoice,
    totals: calcInvoice(invoice, business.state),
    status: effectiveStatus(invoice),
  })), [invoices, business.state]);
}
