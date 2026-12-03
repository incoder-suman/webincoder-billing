import { useEffect, useId, useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard, FilePlus2, FileText, Users, Package, Settings, DatabaseBackup, Menu, X, Plus, FlaskConical, RotateCcw,
} from 'lucide-react';
import { useStore } from '../context/StoreContext.jsx';
import { useConfirm } from '../context/ConfirmContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { DEMO_MODE, buildDemoData } from '../lib/demo.js';

function DemoBanner() {
  const { replaceAll } = useStore();
  const confirm = useConfirm();
  const toast = useToast();
  const reset = async () => {
    const ok = await confirm({
      title: 'Reset demo data?',
      message: <p>All changes you made in this demo will be replaced with the original sample invoices, clients and services.</p>,
      confirmText: 'Reset demo',
      danger: true,
    });
    if (ok && replaceAll(buildDemoData())) toast.success('Demo reset', 'Sample data has been restored.');
  };
  return (
    <div role="status" className="border-b border-amber-200 bg-amber-50 px-4 py-2 text-[13px] text-amber-900 print:hidden sm:px-6 lg:px-10">
      <div className="mx-auto flex max-w-[1400px] flex-wrap items-center justify-between gap-x-4 gap-y-1">
        <p className="flex items-center gap-2">
          <FlaskConical className="h-4 w-4 flex-none" />
          <span><b className="font-semibold">Demo mode</b> — all clients, invoices and payment details are sample data. Changes are saved only in your browser.</span>
        </p>
        <button type="button" onClick={reset} className="inline-flex items-center gap-1.5 rounded-md px-2 py-1 font-medium hover:bg-amber-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-400">
          <RotateCcw className="h-3.5 w-3.5" /> Reset demo data
        </button>
      </div>
    </div>
  );
}

const NAV = [
  { to: '/', label: 'Dashboard', icon: LayoutDashboard, end: true },
  { to: '/invoices/new', label: 'Create Invoice', icon: FilePlus2 },
  { to: '/invoices', label: 'Invoices', icon: FileText, end: false, exclude: '/invoices/new' },
  { to: '/clients', label: 'Clients', icon: Users },
  { to: '/services', label: 'Services', icon: Package },
  { to: '/settings', label: 'Business Settings', icon: Settings },
  { to: '/backup', label: 'Backup & Restore', icon: DatabaseBackup },
];

export function BrandMark({ className = 'h-9 w-9' }) {
  // Unique gradient id: duplicate ids break when the first SVG is inside a hidden element.
  const gid = `wg${useId().replace(/:/g, '')}`;
  return (
    <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
      <defs>
        <linearGradient id={gid} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#3FB3D6" />
          <stop offset="1" stopColor="#0A6683" />
        </linearGradient>
      </defs>
      <rect width="64" height="64" rx="16" fill={`url(#${gid})`} />
      <path d="M14 21l7 23 7-16 8 16 7-23" fill="none" stroke="#fff" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="50" cy="21" r="3.5" fill="#fff" />
    </svg>
  );
}

function NavItems({ onNavigate }) {
  const { pathname } = useLocation();
  return (
    <nav className="space-y-0.5">
      {NAV.map(({ to, label, icon: Icon, end, exclude }) => (
        <NavLink
          key={to}
          to={to}
          end={end}
          onClick={onNavigate}
          className={({ isActive }) => {
            const active = isActive && !(exclude && pathname.startsWith(exclude));
            return `group flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition ${active
              ? 'bg-brand-50 text-brand-700'
              : 'text-ink-muted hover:bg-slate-100/80 hover:text-ink'}`;
          }}
        >
          {({ isActive }) => {
            const active = isActive && !(exclude && pathname.startsWith(exclude));
            return (
              <>
                <Icon className={`h-[18px] w-[18px] ${active ? 'text-brand-600' : 'text-ink-faint group-hover:text-ink-muted'}`} />
                {label}
                {active && <span className="ml-auto h-1.5 w-1.5 rounded-full bg-brand-500" />}
              </>
            );
          }}
        </NavLink>
      ))}
    </nav>
  );
}

function SidebarContent({ onNavigate }) {
  const { business } = useStore();
  const navigate = useNavigate();
  return (
    <div className="flex h-full flex-col">
      <div className="flex items-center gap-3 px-5 pb-6 pt-6">
        <BrandMark />
        <div className="leading-tight">
          <div className="text-[15px] font-bold tracking-[0.14em] text-ink">WEBINCODER</div>
          <div className="text-xs font-medium text-ink-faint">Billing</div>
        </div>
      </div>
      <div className="px-3">
        <button
          type="button"
          onClick={() => { navigate('/invoices/new'); onNavigate?.(); }}
          className="mb-5 flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-b from-brand-500 to-brand-600 px-4 py-2.5 text-sm font-semibold text-white shadow-md shadow-brand-500/25 transition hover:from-brand-600 hover:to-brand-700 focus:outline-none focus-visible:ring-4 focus-visible:ring-brand-500/30"
        >
          <Plus className="h-4 w-4" /> New Invoice
        </button>
        <p className="mb-2 px-3 text-[11px] font-semibold uppercase tracking-wider text-ink-faint">Menu</p>
        <NavItems onNavigate={onNavigate} />
      </div>
      <div className="mt-auto p-3">
        <div className="rounded-xl border border-slate-200 bg-gradient-to-br from-white to-brand-50/60 p-3.5">
          <div className="flex items-center gap-3">
            {business.logo
              ? <img src={business.logo} alt="" className="h-9 w-9 rounded-lg border border-slate-200 bg-white object-contain p-0.5" />
              : <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-brand-100 text-sm font-bold text-brand-700">{(business.name || 'W')[0]}</div>}
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold text-ink">{business.name || 'Your business'}</p>
              <p className="truncate text-[11px] text-ink-muted">{business.gstin ? `GSTIN ${business.gstin}` : 'GSTIN not set'}</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function Layout() {
  const [open, setOpen] = useState(false);
  const { pathname } = useLocation();
  useEffect(() => { setOpen(false); window.scrollTo(0, 0); }, [pathname]);

  return (
    <div className="min-h-screen">
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 border-r border-slate-200/80 bg-white lg:block">
        <SidebarContent />
      </aside>

      {/* mobile top bar */}
      <header className="sticky top-0 z-30 flex items-center justify-between border-b border-slate-200/80 bg-white/90 px-4 py-3 backdrop-blur lg:hidden">
        <div className="flex items-center gap-2.5">
          <BrandMark className="h-8 w-8" />
          <span className="text-sm font-bold tracking-[0.14em]">WEBINCODER</span>
        </div>
        <button type="button" onClick={() => setOpen(true)} className="rounded-lg p-2 text-ink-soft hover:bg-slate-100" aria-label="Open menu">
          <Menu className="h-5 w-5" />
        </button>
      </header>

      {open && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div className="absolute inset-0 animate-fade-in bg-slate-900/40" onClick={() => setOpen(false)} />
          <aside className="absolute inset-y-0 left-0 w-72 animate-slide-in bg-white shadow-2xl">
            <button type="button" onClick={() => setOpen(false)} className="absolute right-3 top-5 rounded-lg p-2 text-ink-muted hover:bg-slate-100" aria-label="Close menu">
              <X className="h-5 w-5" />
            </button>
            <SidebarContent onNavigate={() => setOpen(false)} />
          </aside>
        </div>
      )}

      <main className="lg:pl-64">
        {DEMO_MODE && <DemoBanner />}
        <div className="mx-auto max-w-[1400px] px-4 py-6 sm:px-6 lg:px-10 lg:py-9">
          <Outlet />
        </div>
      </main>
    </div>
  );
}
