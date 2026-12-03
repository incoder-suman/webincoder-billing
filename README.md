# Webincoder Billing

GST and non-GST invoicing for Webincoder. It runs entirely in your browser, with no backend and no paid APIs. All data is saved in this browser's LocalStorage.

## Run

```bash
npm install
npm run dev        # open http://localhost:5173
npm run build      # production build in dist/ (open with: npm run preview)
npm test           # calculation, numbering, UPI, backup and PDF tests
```

## Demo mode (public showcase)

Production builds (`npm run build`) run in **demo mode**:

- A "Demo mode" banner is shown, with a **Reset demo data** button.
- On first visit the app loads fictional sample business details, clients, services and invoices. The bank details are placeholders, and the UPI ID uses a non-existent handle, so the demo QR cannot send money to anyone.
- Demo data is stored under a separate LocalStorage namespace (`webincoder.billing.demo.*`), so it never reads or overwrites real data in the same browser.

`npm run dev` runs normally, without demo mode. For a production build without demo mode, use `npm run build:private`. You can also set `VITE_DEMO_MODE=true` or `false` to force it either way.

No real business, client or bank details are stored in the source code. Enter your own in **Business Settings**; they stay in your browser.

## Deploy

This is a static site: there is no backend or API key. Build with `npm run build` and serve the `dist/` folder. It uses hash routing and relative asset paths, so no rewrite rules are needed.

- **Vercel / Netlify / Cloudflare Pages:** framework Vite, build command `npm run build`, output directory `dist`.

## Features

- **Dashboard**: total revenue, invoice counts (paid / pending / overdue) and recent invoices with View, Edit, PDF, Print and Delete actions.
- **Create invoice**: invoice numbers are generated automatically (`WEB-2026-001`) and never reused. Saved clients and services fill in their details. Each line has HSN/SAC, discount (% or ₹) and a GST rate of 0/5/12/18/28% or a custom rate. CGST+SGST or IGST is chosen automatically and can be overridden. Round-off is optional. Status can be Paid, Unpaid or Partially Paid. Ctrl+S saves.
- **Preview**: the A4 preview shows the same layout as the printout and the PDF.
- **PDF**: a vector A4 file made with jsPDF, with embedded Roboto (supports ₹) and a vector UPI QR code. Long tables break across pages, the table header repeats on every page, and every page has "Page X of Y". The file is named `Webincoder-<number>-<Client>.pdf`.
- **Print**: only the invoice is printed. It uses its own print CSS with repeating brand bars and footer.
- **Clients, Services, Invoices**: search, filter by status and date, and sort.
- **Business Settings**: logo, GSTIN, address, bank details, UPI ID (dynamic QR, optionally with the amount) or an uploaded QR image, and invoice defaults.
- **Backup & Restore**: export all data as JSON, and import it again after a confirmation step.

## Structure

```
src/lib/          pure logic: money (integer paise), calc (GST), invoiceView, pdf, upi, storage
src/context/      store (LocalStorage), toasts, confirm dialogs, print/PDF output
src/components/   UI kit, layout, invoice document (HTML preview + print)
src/pages/        Dashboard, InvoiceEditor, Invoices, InvoiceViewPage, Clients, Services, Settings, Backup
tests/            node test runner (npm test)
```

> Data stays in this browser only. Export a backup regularly, and restore it to move your data to another computer or browser.
