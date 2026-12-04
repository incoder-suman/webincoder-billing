import { HashRouter, Navigate, Route, Routes } from 'react-router-dom';
import { ToastProvider } from './context/ToastContext.jsx';
import { ConfirmProvider } from './context/ConfirmContext.jsx';
import { StoreProvider } from './context/StoreContext.jsx';
import { InvoiceOutputProvider } from './context/InvoiceOutputContext.jsx';
import Layout from './components/Layout.jsx';
import Dashboard from './pages/Dashboard.jsx';
import InvoiceEditor from './pages/InvoiceEditor.jsx';
import Invoices from './pages/Invoices.jsx';
import InvoiceViewPage from './pages/InvoiceViewPage.jsx';
import Clients from './pages/Clients.jsx';
import Services from './pages/Services.jsx';
import Settings from './pages/Settings.jsx';
import Backup from './pages/Backup.jsx';
import Reports from './pages/Reports.jsx';

export default function App() {
  return (
    <ToastProvider>
      <StoreProvider>
        <ConfirmProvider>
          <InvoiceOutputProvider>
            <HashRouter>
              <Routes>
                <Route element={<Layout />}>
                  <Route index element={<Dashboard />} />
                  <Route path="invoices" element={<Invoices />} />
                  <Route path="invoices/new" element={<InvoiceEditor />} />
                  <Route path="invoices/:id" element={<InvoiceViewPage />} />
                  <Route path="invoices/:id/edit" element={<InvoiceEditor />} />
                  <Route path="clients" element={<Clients />} />
                  <Route path="services" element={<Services />} />
                  <Route path="reports" element={<Reports />} />
                  <Route path="settings" element={<Settings />} />
                  <Route path="backup" element={<Backup />} />
                  <Route path="*" element={<Navigate to="/" replace />} />
                </Route>
              </Routes>
            </HashRouter>
          </InvoiceOutputProvider>
        </ConfirmProvider>
      </StoreProvider>
    </ToastProvider>
  );
}
