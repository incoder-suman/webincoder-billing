import { DEFAULT_BUSINESS, DEFAULT_PREFS } from './defaults.js';
import { DEMO_MODE, buildDemoData } from './demo.js';

// Demo mode uses its own namespace so it never touches real data on the same origin.
export const NS = DEMO_MODE ? 'webincoder.billing.demo.' : 'webincoder.billing.';
export const KEYS = {
  business: `${NS}business`,
  clients: `${NS}clients`,
  services: `${NS}services`,
  invoices: `${NS}invoices`,
  counters: `${NS}counters`,
  prefs: `${NS}prefs`,
};

export class StorageError extends Error {}

export function read(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    if (raw === null) return fallback;
    return JSON.parse(raw);
  } catch {
    return fallback;
  }
}

export function write(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch (e) {
    const quota = e && (e.name === 'QuotaExceededError' || e.code === 22);
    throw new StorageError(quota
      ? 'Browser storage is full. Try a smaller logo/QR image or export a backup and remove old data.'
      : 'Could not save data to browser storage.');
  }
}

/** Demo mode: seed sample data on first visit (nothing saved under the demo namespace yet). */
function seedDemoIfEmpty() {
  try {
    if (Object.values(KEYS).some((k) => localStorage.getItem(k) !== null)) return;
    const data = buildDemoData();
    Object.entries(KEYS).forEach(([slice, key]) => localStorage.setItem(key, JSON.stringify(data[slice])));
  } catch { /* storage unavailable: the app still runs, just without sample data */ }
}

export function loadAll() {
  if (DEMO_MODE) seedDemoIfEmpty();
  return {
    business: { ...DEFAULT_BUSINESS, ...read(KEYS.business, {}) },
    clients: read(KEYS.clients, []),
    services: read(KEYS.services, []),
    invoices: read(KEYS.invoices, []),
    counters: read(KEYS.counters, {}),
    prefs: { ...DEFAULT_PREFS, ...read(KEYS.prefs, {}) },
  };
}

export const BACKUP_APP_ID = 'webincoder-billing';
export const BACKUP_VERSION = 1;

export function buildBackup(state) {
  return {
    app: BACKUP_APP_ID,
    version: BACKUP_VERSION,
    exportedAt: new Date().toISOString(),
    data: {
      business: state.business,
      clients: state.clients,
      services: state.services,
      invoices: state.invoices,
      counters: state.counters,
      prefs: state.prefs,
    },
  };
}

/** Validate a parsed backup file. Returns normalised data or throws with a readable message. */
export function validateBackup(json) {
  if (!json || typeof json !== 'object') throw new Error('The file is not a valid backup.');
  if (json.app !== BACKUP_APP_ID || !json.data) throw new Error('This file is not a Webincoder Billing backup.');
  const d = json.data;
  const arr = (v, name) => {
    if (v === undefined) return [];
    if (!Array.isArray(v)) throw new Error(`Backup field "${name}" is corrupted.`);
    return v;
  };
  const obj = (v, name) => {
    if (v === undefined) return {};
    if (typeof v !== 'object' || Array.isArray(v) || v === null) throw new Error(`Backup field "${name}" is corrupted.`);
    return v;
  };
  return {
    business: { ...DEFAULT_BUSINESS, ...obj(d.business, 'business') },
    clients: arr(d.clients, 'clients'),
    services: arr(d.services, 'services'),
    invoices: arr(d.invoices, 'invoices'),
    counters: obj(d.counters, 'counters'),
    prefs: { ...DEFAULT_PREFS, ...obj(d.prefs, 'prefs') },
  };
}
