import { createContext, useCallback, useContext, useMemo, useState } from 'react';
import { KEYS, loadAll, write, StorageError } from '../lib/storage.js';
import { peekNextNumber, bumpCounters } from '../lib/invoiceNumber.js';
import { STARTER_SERVICES, uid } from '../lib/defaults.js';
import { useToast } from './ToastContext.jsx';

const StoreContext = createContext(null);

export function StoreProvider({ children }) {
  const toast = useToast();
  const [state, setState] = useState(loadAll);

  /** Persist one slice; returns false (and shows a toast) if storage fails. */
  const commit = useCallback((slice, value) => {
    try {
      write(KEYS[slice], value);
    } catch (e) {
      toast.error('Not saved', e instanceof StorageError ? e.message : 'Unexpected storage error.');
      return false;
    }
    setState((s) => ({ ...s, [slice]: value }));
    return true;
  }, [toast]);

  const actions = useMemo(() => ({
    saveBusiness: (business) => commit('business', business),
    savePrefs: (prefs) => commit('prefs', prefs),

    upsertClient: (client) => {
      const now = new Date().toISOString();
      const exists = state.clients.some((c) => c.id === client.id);
      const record = exists ? { ...client, updatedAt: now } : { ...client, id: client.id || uid(), createdAt: now, updatedAt: now };
      const list = exists ? state.clients.map((c) => (c.id === client.id ? record : c)) : [record, ...state.clients];
      return commit('clients', list) ? record : null;
    },
    deleteClient: (id) => commit('clients', state.clients.filter((c) => c.id !== id)),

    upsertService: (service) => {
      const now = new Date().toISOString();
      const exists = state.services.some((c) => c.id === service.id);
      const record = exists ? { ...service, updatedAt: now } : { ...service, id: service.id || uid(), createdAt: now, updatedAt: now };
      const list = exists ? state.services.map((c) => (c.id === service.id ? record : c)) : [record, ...state.services];
      return commit('services', list) ? record : null;
    },
    deleteService: (id) => commit('services', state.services.filter((c) => c.id !== id)),
    addStarterServices: (gstRate) => {
      const now = new Date().toISOString();
      const existing = new Set(state.services.map((s) => s.name.toLowerCase()));
      const added = STARTER_SERVICES.filter((s) => !existing.has(s.name.toLowerCase()))
        .map((s) => ({ ...s, id: uid(), price: '', gstRate, createdAt: now, updatedAt: now }));
      return commit('services', [...state.services, ...added]) ? added.length : 0;
    },

    peekInvoiceNumber: (year = new Date().getFullYear()) => peekNextNumber({
      counters: state.counters,
      invoices: state.invoices,
      prefix: state.prefs.invoicePrefix || 'WEB',
      padding: Number(state.prefs.numberPadding) || 3,
      year,
    }).number,

    isNumberTaken: (number, exceptId) => state.invoices.some((i) => i.number === number && i.id !== exceptId),

    saveInvoice: (invoice) => {
      const now = new Date().toISOString();
      const exists = state.invoices.some((i) => i.id === invoice.id);
      const record = exists
        ? { ...invoice, updatedAt: now }
        : { ...invoice, id: invoice.id || uid(), createdAt: now, updatedAt: now };
      const list = exists ? state.invoices.map((i) => (i.id === record.id ? record : i)) : [record, ...state.invoices];
      // Counter moves forward only, so numbers are never re-issued even after deletion.
      const counters = bumpCounters(state.counters, record.number, state.prefs.invoicePrefix || 'WEB');
      if (!commit('invoices', list)) return null;
      if (counters !== state.counters) commit('counters', counters);
      return record;
    },
    updateInvoice: (id, patch) => {
      const list = state.invoices.map((i) => (i.id === id ? { ...i, ...patch, updatedAt: new Date().toISOString() } : i));
      return commit('invoices', list);
    },
    deleteInvoice: (id) => commit('invoices', state.invoices.filter((i) => i.id !== id)),

    replaceAll: (data) => {
      const order = ['business', 'prefs', 'clients', 'services', 'counters', 'invoices'];
      const snapshot = {};
      order.forEach((k) => { snapshot[k] = state[k]; });
      try {
        order.forEach((k) => write(KEYS[k], data[k]));
      } catch (e) {
        // roll back to the previous data so we never leave a half-restored state
        try { order.forEach((k) => write(KEYS[k], snapshot[k])); } catch { /* ignore */ }
        toast.error('Restore failed', e instanceof StorageError ? e.message : 'Unexpected storage error.');
        return false;
      }
      setState({ ...data });
      return true;
    },
  }), [state, commit, toast]);

  const value = useMemo(() => ({ ...state, ...actions }), [state, actions]);
  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}

export const useStore = () => useContext(StoreContext);
