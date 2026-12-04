# Webincoder Billing

GST and non-GST invoicing for Webincoder. It runs entirely in your browser, with no backend and no paid APIs. All data is saved in this browser's LocalStorage.

## Run

```bash
npm install
npm run dev        # open http://localhost:5173
npm run build      # production build in dist/ (open with: npm run preview)
npm test           # calculation, numbering, UPI, backup and PDF tests
```

## Your data

- Business name, GSTIN and address are pre-filled. Bank details, UPI ID, phone, email and logo are entered in **Business Settings**. They are never stored in the source code.
- Everything is saved in this browser's LocalStorage on this computer. It is **not** shared between browsers or devices, and clearing site data deletes it. Export a backup from **Backup & Restore** regularly.

## Deploy

This is a static site with no backend, database or API keys. Build with `npm run build` and serve the `dist/` folder. It uses hash routing and relative asset paths, so no rewrite rules are needed.

Recommended: run it on your own computer (`npm run build` then `npm run preview`, or open the deployed copy only from your own browser). If you host it publicly, anyone with the link can open the app pre-filled with the business name and GSTIN. They cannot see your data, but put it behind access protection (e.g. Cloudflare Access or Vercel password protection) so it isn't used to create invoices in your name.

## Features

- **Dashboard**: total billing, total received, outstanding, invoice counts (paid / pending / overdue) and recent invoices with View, Edit, PDF, Print and Delete actions.
- **Create invoice**: invoice numbers are generated automatically (`WEB-2026-001`) and never reused. Saved clients and services fill in their details. Each line has HSN/SAC, discount (% or ₹) and a GST rate of 0/5/12/18/28% or a custom rate. CGST+SGST or IGST is chosen automatically and can be overridden. Round-off is optional. Status can be Paid, Unpaid or Partially Paid. Ctrl+S saves.
- **Preview**: the A4 preview shows the same layout as the printout and the PDF.
- **PDF**: a vector A4 file made with jsPDF, with embedded Roboto (supports ₹) and a vector UPI QR code. Long tables break across pages, the table header repeats on every page, and every page has "Page X of Y". The file is named `Webincoder-<number>-<Client>.pdf`.
- **Print**: only the invoice is printed. It uses its own print CSS with repeating brand bars and footer.
- **Clients, Services, Invoices**: search, filter by status and date, and sort.
- **Business Settings**: logo, GSTIN, address, bank details, UPI ID (dynamic QR, optionally with the amount) or an uploaded QR image, and invoice defaults.
- **Payments**: record full or partial payments (date, method, UTR/reference) on each invoice. Status and balance due update automatically, and the payment history is kept with the invoice.
- **Reports**: monthly and yearly billing by financial year (April–March) or calendar year — taxable value, GST, billed, received and outstanding — with CSV export.
- **Backup & Restore**: export all data as JSON, and import it again after a confirmation step.

## Structure

```
src/lib/          pure logic: money (integer paise), calc (GST), payments, reports, invoiceView, pdf, upi, storage
src/context/      store (LocalStorage), toasts, confirm dialogs, print/PDF output
src/components/   UI kit, layout, invoice document (HTML preview + print)
src/pages/        Dashboard, InvoiceEditor, Invoices, InvoiceViewPage, Clients, Services, Reports, Settings, Backup
tests/            node test runner (npm test)
```

> Data stays in this browser only. Export a backup regularly, and restore it to move your data to another computer or browser.
