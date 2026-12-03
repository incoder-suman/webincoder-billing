import { jsPDF } from 'jspdf';
import * as autoTableModule from 'jspdf-autotable';

// Works with both the ESM build (Vite) and the CJS build (Node tests).
const autoTable = [autoTableModule.default, autoTableModule.default?.default, autoTableModule.autoTable]
  .find((f) => typeof f === 'function');

// ---- Design tokens (mm / RGB). Mirrors src/components/invoice/invoice.css ----
const PAGE_W = 210;
const PAGE_H = 297;
const ML = 14;
const MR = 14;
const X2 = PAGE_W - MR;
const CW = PAGE_W - ML - MR;
const CONTENT_BOTTOM = 274; // content never goes below this line
const FOOTER_LINE_Y = 281;
const CONT_TOP = 31; // content top on continuation pages

const C = {
  brand: [15, 151, 192],
  brandDark: [10, 102, 131],
  brandTint: [238, 249, 252],
  brandTint2: [214, 240, 248],
  ink: [15, 23, 42],
  soft: [51, 65, 85],
  muted: [100, 116, 139],
  faint: [148, 163, 184],
  line: [226, 232, 240],
  zebra: [248, 250, 252],
  white: [255, 255, 255],
  green: [22, 163, 74],
  greenTint: [240, 253, 244],
};

const PT = 25.4 / 72; // 1pt in mm

function arrayBufferToBase64(buf) {
  const bytes = new Uint8Array(buf);
  let binary = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode.apply(null, bytes.subarray(i, i + chunk));
  }
  return btoa(binary);
}

let fontCache = null;
/** Loads the embedded invoice fonts (browser). */
export async function loadInvoiceFonts() {
  if (fontCache) return fontCache;
  const base = import.meta.env?.BASE_URL ?? './';
  const get = async (name) => {
    const res = await fetch(`${base}fonts/${name}`);
    if (!res.ok) throw new Error(`Could not load font ${name}`);
    return arrayBufferToBase64(await res.arrayBuffer());
  };
  const [regular, medium] = await Promise.all([get('Roboto-Regular.ttf'), get('Roboto-Medium.ttf')]);
  fontCache = { regular, medium };
  return fontCache;
}

function imageFormat(dataUrl) {
  const m = /^data:image\/(png|jpe?g|webp)/i.exec(dataUrl || '');
  if (!m) return 'PNG';
  const f = m[1].toLowerCase();
  return f === 'jpg' || f === 'jpeg' ? 'JPEG' : f.toUpperCase();
}

/**
 * Render an invoice view (from buildInvoiceView) into a jsPDF document.
 * Pure: no DOM access, so it also runs under Node for automated tests.
 */
export function renderInvoicePdf(view, fonts) {
  const doc = new jsPDF({ unit: 'mm', format: 'a4', orientation: 'portrait', compress: true });
  doc.addFileToVFS('Roboto-Regular.ttf', fonts.regular);
  doc.addFont('Roboto-Regular.ttf', 'Roboto', 'normal');
  doc.addFileToVFS('Roboto-Medium.ttf', fonts.medium);
  doc.addFont('Roboto-Medium.ttf', 'Roboto', 'bold');
  doc.setProperties({
    title: `${view.title} ${view.number}`,
    subject: `Invoice ${view.number} for ${view.billTo.name}`,
    author: view.business.name,
    creator: 'Webincoder Billing',
  });
  doc.setLineHeightFactor(1.15);

  // ---------- small drawing helpers ----------
  const font = (weight, size, color) => {
    doc.setFont('Roboto', weight === 'bold' ? 'bold' : 'normal');
    doc.setFontSize(size);
    doc.setTextColor(...color);
  };
  const width = (text, charSpace = 0) => doc.getTextWidth(text) + charSpace * Math.max(0, text.length - 1);
  const textAt = (text, x, y, { align = 'left', charSpace = 0 } = {}) => {
    let tx = x;
    if (align === 'right') tx = x - width(text, charSpace);
    else if (align === 'center') tx = x - width(text, charSpace) / 2;
    doc.text(text, tx, y, charSpace ? { charSpace } : undefined);
  };
  const label = (text, x, y, opts = {}) => {
    font('bold', 6.8, opts.color || C.brand);
    textAt(text.toUpperCase(), x, y, { charSpace: 0.45, align: opts.align });
  };
  const hline = (x1, x2, y, color = C.line, w = 0.2) => {
    doc.setDrawColor(...color);
    doc.setLineWidth(w);
    doc.line(x1, y, x2, y);
  };
  const lh = (sizePt) => sizePt * PT * 1.15;

  const drawLogo = (x, y, maxW, maxH, wordmarkSize) => {
    const logo = view.business.logo;
    if (logo) {
      const ratio = logo.w / logo.h;
      let w = maxW;
      let h = w / ratio;
      if (h > maxH) {
        h = maxH;
        w = h * ratio;
      }
      try {
        doc.addImage(logo.src, imageFormat(logo.src), x, y + (maxH - h) / 2, w, h, 'logo', 'FAST');
        return;
      } catch {
        /* fall through to the wordmark */
      }
    }
    font('bold', wordmarkSize, C.brand);
    textAt(view.business.name.toUpperCase(), x, y + maxH / 2 + wordmarkSize * PT * 0.35, { charSpace: wordmarkSize * 0.035 });
  };

  const drawContinuationHeader = () => {
    drawLogo(ML, 10, 34, 9, 12);
    font('bold', 9, C.ink);
    textAt(view.title, X2, 14.2, { align: 'right', charSpace: 0.6 });
    font('normal', 8, C.muted);
    textAt(`${view.number}  ·  continued`, X2, 18.6, { align: 'right' });
    hline(ML, X2, 23.5);
  };

  // ======================= PAGE 1 HEADER =======================
  drawLogo(ML, 12, 56, 17, 20);

  font('bold', 21, C.ink);
  textAt(view.title, X2, 20, { align: 'right', charSpace: 1.1 });

  let my = 28;
  view.dates.forEach((d) => {
    font('normal', 8, C.muted);
    textAt(d.label, X2 - 38, my);
    font('bold', 8.6, C.ink);
    textAt(d.value, X2, my, { align: 'right' });
    my += 4.9;
  });
  const headerBottom = Math.max(my, 34) + 1.5;
  hline(ML, X2, headerBottom);

  // ======================= FROM / BILL TO =======================
  const colGap = 8;
  const colW = (CW - colGap) / 2;
  const pad = 5;
  const blockTop = headerBottom + 6;

  const measureParty = (party, w, isClient) => {
    font('normal', 8.4, C.soft);
    const nameLines = (font('bold', 11, C.ink), doc.splitTextToSize(party.name, w));
    font('normal', 8.4, C.soft);
    const addr = party.lines.flatMap((l) => doc.splitTextToSize(l, w));
    let h = 3.2 + nameLines.length * lh(11) + 0.6;
    if (isClient && party.attn) h += lh(8.4);
    if (party.gstin) h += lh(8.4) + 0.4;
    h += addr.length * lh(8.4);
    if (party.contact.length) h += 1.2 + party.contact.length * lh(8.4);
    return { nameLines, addr, h };
  };

  const drawParty = (title, party, x, top, w, m, isClient) => {
    let y = top + 2.6;
    label(title, x, y);
    y += 2.2;
    font('bold', 11, C.ink);
    m.nameLines.forEach((line) => {
      y += lh(11);
      doc.text(line, x, y - 1);
    });
    y += 0.6;
    const kv = (k, v) => {
      y += lh(8.4);
      font('normal', 8.4, C.muted);
      doc.text(k, x, y - 0.8);
      font('normal', 8.4, C.soft);
      doc.text(String(v), x + width(k) + 1.6, y - 0.8);
    };
    if (isClient && party.attn) kv('Attn:', party.attn);
    if (party.gstin) {
      y += lh(8.4);
      font('normal', 8.4, C.muted);
      doc.text('GSTIN', x, y - 0.8);
      font('bold', 8.4, C.ink);
      doc.text(party.gstin, x + width('GSTIN') + 1.6, y - 0.8);
      y += 0.4;
    }
    font('normal', 8.4, C.soft);
    m.addr.forEach((line) => {
      y += lh(8.4);
      doc.text(line, x, y - 0.8);
    });
    if (party.contact.length) y += 1.2;
    party.contact.forEach((c) => kv(c.label, c.value));
  };

  const fromX = ML;
  const toPanelX = ML + colW + colGap;
  const fromM = measureParty(view.business, colW - 2, false);
  const toM = measureParty(view.billTo, colW - pad * 2, true);
  const partyH = Math.max(fromM.h, toM.h) + pad * 2 - 1;

  doc.setFillColor(...C.brandTint);
  doc.roundedRect(toPanelX, blockTop, colW, partyH, 2, 2, 'F');
  doc.setFillColor(...C.brand);
  doc.rect(toPanelX, blockTop + 4, 0.9, partyH - 8, 'F');

  drawParty('From', view.business, fromX, blockTop + pad - 1, colW, fromM, false);
  drawParty('Bill To', view.billTo, toPanelX + pad, blockTop + pad - 1, colW - pad * 2, toM, true);

  // ======================= META STRIP =======================
  const stripTop = blockTop + partyH + 5;
  const stripH = 12.5;
  doc.setDrawColor(...C.line);
  doc.setLineWidth(0.25);
  doc.roundedRect(ML, stripTop, CW, stripH, 1.8, 1.8, 'S');
  const cellW = CW / view.meta.length;
  view.meta.forEach((m, i) => {
    const cx = ML + i * cellW + 4.2;
    if (i > 0) {
      doc.setDrawColor(...C.line);
      doc.line(ML + i * cellW, stripTop + 2.5, ML + i * cellW, stripTop + stripH - 2.5);
    }
    font('normal', 6.6, C.muted);
    textAt(m.label.toUpperCase(), cx, stripTop + 4.8, { charSpace: 0.3 });
    const isStatus = m.label === 'Payment Status';
    const color = isStatus
      ? ({ paid: C.green, overdue: [220, 38, 38], partial: [217, 119, 6] }[view.status] || C.ink)
      : C.ink;
    font('bold', 8.8, color);
    doc.text(doc.splitTextToSize(m.value, cellW - 7)[0], cx, stripTop + 9.4);
  });

  // ======================= ITEMS TABLE =======================
  const colWidths = { item: 40, qty: 17, rate: 25, discount: 21, gst: 13, amount: 27 };
  const columnStyles = {};
  view.columns.forEach((c, i) => {
    columnStyles[i] = { halign: c.align };
    if (colWidths[c.key]) columnStyles[i].cellWidth = colWidths[c.key];
  });
  const subIndex = new Set(view.columns.map((c, i) => (c.key === 'item' || c.key === 'qty' ? i : -1)).filter((i) => i >= 0));
  const amountIdx = view.columns.findIndex((c) => c.key === 'amount');
  const itemIdx = view.columns.findIndex((c) => c.key === 'item');

  const body = view.rows.map((r) => view.columns.map((c) => {
    const cell = r[c.key];
    return cell.sub ? `${cell.main}\n${cell.sub}` : cell.main;
  }));
  if (!body.length) body.push(view.columns.map((c, i) => (i === 0 ? 'No items' : '')));

  autoTable(doc, {
    startY: stripTop + stripH + 6,
    head: [view.columns.map((c) => c.label.toUpperCase())],
    body,
    theme: 'plain',
    margin: { left: ML, right: MR, top: CONT_TOP, bottom: PAGE_H - CONTENT_BOTTOM },
    showHead: 'everyPage',
    rowPageBreak: 'avoid',
    styles: {
      font: 'Roboto',
      fontStyle: 'normal',
      fontSize: 8.4,
      textColor: C.soft,
      cellPadding: { top: 3.1, bottom: 3.1, left: 3, right: 3 },
      lineColor: C.line,
      lineWidth: { bottom: 0.2 },
      valign: 'top',
      overflow: 'linebreak',
    },
    headStyles: {
      fillColor: C.brand,
      textColor: C.white,
      fontStyle: 'bold',
      fontSize: 7.2,
      cellPadding: { top: 2.8, bottom: 2.8, left: 3, right: 3 },
      lineWidth: 0,
      valign: 'middle',
    },
    alternateRowStyles: { fillColor: C.zebra },
    columnStyles,
    didParseCell: (data) => {
      const c = view.columns[data.column.index];
      data.cell.styles.halign = c.align;
      if (data.section === 'body') {
        if (data.column.index === itemIdx) {
          data.cell.styles.fontStyle = 'bold';
          data.cell.styles.textColor = C.ink;
        }
        if (data.column.index === amountIdx) {
          data.cell.styles.fontStyle = 'bold';
          data.cell.styles.textColor = C.ink;
        }
      }
    },
    willDrawCell: (data) => {
      if (data.section !== 'body' || !subIndex.has(data.column.index)) return;
      const row = view.rows[data.row.index];
      if (!row) return;
      const key = view.columns[data.column.index].key;
      if (!row[key].sub) return;
      // autotable wrapped "main + newline + sub" with the current (main) font,
      // so count the sub's wrapped lines the same way and draw them ourselves.
      const avail = data.cell.width - data.cell.padding('horizontal');
      const n = doc.splitTextToSize(row[key].sub, avail).length;
      data.cell.__mainCount = data.cell.text.length - n;
      data.cell.__sub = row[key].sub;
      data.cell.text = data.cell.text.slice(0, data.cell.__mainCount);
    },
    didDrawCell: (data) => {
      const cell = data.cell;
      if (!cell.__sub) return;
      const fsMain = cell.styles.fontSize * PT;
      const top = cell.y + cell.padding('top');
      const y = top + cell.__mainCount * fsMain * 1.15 + 6.6 * PT * 0.85 + 0.9;
      font('normal', 6.6, C.muted);
      const halign = cell.styles.halign;
      let x = cell.x + cell.padding('left');
      let align = 'left';
      if (halign === 'center') {
        x = cell.x + cell.width / 2;
        align = 'center';
      } else if (halign === 'right') {
        x = cell.x + cell.width - cell.padding('right');
        align = 'right';
      }
      doc.splitTextToSize(cell.__sub, cell.width - cell.padding('horizontal')).forEach((line, i) => {
        textAt(line, x, y + i * 6.6 * PT * 1.15, { align });
      });
    },
    didDrawPage: () => {
      if (doc.getCurrentPageInfo().pageNumber > 1) drawContinuationHeader();
    },
  });

  let y = doc.lastAutoTable.finalY;
  const ensureSpace = (h) => {
    if (y + h > CONTENT_BOTTOM) {
      doc.addPage();
      drawContinuationHeader();
      y = CONT_TOP;
      return true;
    }
    return false;
  };

  // ======================= SUMMARY + WORDS/NOTES =======================
  const sumW = 80;
  const sumX = X2 - sumW;
  const leftW = sumX - ML - 10;
  const rowH = 5.6;

  font('normal', 8.4, C.soft);
  const wordsLines = doc.splitTextToSize(view.words, leftW);
  font('normal', 7.9, C.muted);
  const notesLines = view.notes ? doc.splitTextToSize(view.notes, leftW) : [];
  const termsLines = view.terms ? doc.splitTextToSize(view.terms, leftW) : [];
  const leftH = 6 + wordsLines.length * lh(8.4)
    + (notesLines.length ? 8 + notesLines.length * lh(7.9) : 0)
    + (termsLines.length ? 8 + termsLines.length * lh(7.9) : 0);
  const rightH = 3 + view.summary.length * rowH + 3 + 11 + (view.after.length ? 2 + view.after.length * rowH : 0);
  const summaryH = Math.max(leftH, rightH) + 4;

  y += 6;
  ensureSpace(summaryH);
  const sumTop = y;

  // right: totals
  let sy = sumTop + 3;
  view.summary.forEach((r) => {
    sy += rowH;
    font('normal', 8.4, C.muted);
    doc.text(r.label, sumX + 3, sy - 1.6);
    font('normal', 8.6, C.ink);
    textAt(r.value, X2 - 3, sy - 1.6, { align: 'right' });
  });
  sy += 3;
  doc.setFillColor(...C.brand);
  doc.roundedRect(sumX, sy, sumW, 11, 1.8, 1.8, 'F');
  font('bold', 9.4, C.white);
  doc.text(view.grandTotal.label.toUpperCase(), sumX + 3.6, sy + 6.9, { charSpace: 0.35 });
  font('bold', 12.5, C.white);
  textAt(view.grandTotal.value, X2 - 3.6, sy + 7.3, { align: 'right' });
  sy += 11;
  if (view.after.length) {
    sy += 2;
    view.after.forEach((r) => {
      sy += rowH;
      font(r.strong ? 'bold' : 'normal', r.strong ? 9 : 8.4, r.strong ? C.ink : C.muted);
      doc.text(r.label, sumX + 3, sy - 1.6);
      font('bold', r.strong ? 9.4 : 8.6, r.strong ? C.brandDark : C.ink);
      textAt(r.value, X2 - 3, sy - 1.6, { align: 'right' });
    });
  }

  // left: amount in words, notes, terms
  let ly = sumTop + 6.5;
  label('Amount in words', ML, ly);
  font('normal', 8.4, C.soft);
  wordsLines.forEach((line) => {
    ly += lh(8.4);
    doc.text(line, ML, ly);
  });
  const block = (title, lines) => {
    if (!lines.length) return;
    ly += 7.5;
    label(title, ML, ly);
    font('normal', 7.9, C.muted);
    lines.forEach((line) => {
      ly += lh(7.9);
      doc.text(line, ML, ly);
    });
  };
  block('Notes', notesLines);
  block('Terms & Conditions', termsLines);

  y = Math.max(sy, ly) + 7;

  // ======================= PAYMENT =======================
  const hasPayment = view.bank.length || view.qr || view.paid;
  if (hasPayment) {
    const bankRowH = 5.1;
    const qrSize = 29;
    const sideW = view.qr || view.paid ? 50 : 0;
    const boxH = Math.max(12 + view.bank.length * bankRowH + 3, view.qr ? qrSize + 18 : view.paid ? 30 : 0);
    ensureSpace(boxH + 8 + 22); // keep payment box and the closing signatory block together
    const top = y;

    doc.setDrawColor(...C.line);
    doc.setLineWidth(0.25);
    doc.roundedRect(ML, top, CW, boxH, 2, 2, 'S');

    // bank details
    label('Payment Details', ML + 5, top + 6.8);
    let by = top + 8.6;
    view.bank.forEach((b) => {
      by += bankRowH;
      font('normal', 8, C.muted);
      doc.text(b.label, ML + 5, by - 0.8);
      font('bold', 8.6, C.ink);
      doc.text(b.value, ML + 37, by - 0.8);
    });
    if (!view.bank.length) {
      font('normal', 8, C.muted);
      doc.text('Bank details not provided.', ML + 5, top + 14);
    }

    if (sideW) {
      const sx = X2 - sideW;
      doc.setFillColor(...(view.paid ? C.greenTint : C.brandTint));
      doc.roundedRect(sx, top, sideW, boxH, 2, 2, 'F');
      doc.rect(sx, top, 3, boxH, 'F'); // square off the inner edge
      const cx = sx + sideW / 2;

      if (view.paid) {
        doc.setDrawColor(...C.green);
        doc.setLineWidth(0.6);
        doc.roundedRect(cx - 17, top + boxH / 2 - 7, 34, 14, 2, 2, 'S');
        font('bold', 12, C.green);
        textAt('PAID', cx, top + boxH / 2 + 0.6, { align: 'center', charSpace: 1.2 });
        font('normal', 6.6, C.green);
        textAt('Payment received', cx, top + boxH / 2 + 4.6, { align: 'center' });
      } else if (view.qr) {
        const qx = cx - qrSize / 2;
        const qy = top + 5;
        doc.setFillColor(...C.white);
        doc.roundedRect(qx - 2, qy - 2, qrSize + 4, qrSize + 4, 1.5, 1.5, 'F');
        if (view.qr.kind === 'matrix') {
          const n = view.qr.matrix.length;
          const m = qrSize / n;
          doc.setFillColor(...C.ink);
          view.qr.matrix.forEach((row, ry) => {
            let rx = 0;
            while (rx < n) {
              if (row[rx]) {
                let run = 1;
                while (rx + run < n && row[rx + run]) run += 1;
                // tiny overlap avoids hairline gaps between modules in some viewers
                doc.rect(qx + rx * m, qy + ry * m, run * m + 0.02, m + 0.02, 'F');
                rx += run;
              } else rx += 1;
            }
          });
        } else {
          try {
            doc.addImage(view.qr.src, imageFormat(view.qr.src), qx, qy, qrSize, qrSize, 'payqr', 'FAST');
          } catch {
            /* ignore broken image */
          }
        }
        font('bold', 8.4, C.brand);
        textAt('SCAN TO PAY', cx, qy + qrSize + 6.6, { align: 'center', charSpace: 0.9 });
        font('normal', 6.8, C.muted);
        const sub = view.qr.kind === 'matrix' && view.qr.amountIncluded ? `${view.amountDueLabel} · Any UPI app` : 'Any UPI app';
        textAt(sub, cx, qy + qrSize + 10.4, { align: 'center' });
      }
    }
    y = top + boxH + 8;
  }

  // ======================= THANK YOU + SIGNATORY =======================
  ensureSpace(22);
  font('bold', 10.5, C.brand);
  doc.text(view.thankYou, ML, y + 6, { maxWidth: 110 });
  font('normal', 7.4, C.faint);
  doc.text('This is a computer-generated invoice.', ML, y + 11);

  font('bold', 8.4, C.ink);
  textAt(`For ${view.business.name}`, X2, y + 4, { align: 'right' });
  if (view.signatory) {
    font('normal', 8.4, C.soft);
    textAt(view.signatory, X2, y + 15, { align: 'right' });
  }
  hline(X2 - 48, X2, y + 17, C.faint, 0.25);
  font('normal', 7.2, C.muted);
  textAt('Authorised Signatory', X2, y + 21, { align: 'right' });

  // ======================= PAGE CHROME (all pages) =======================
  const pages = doc.getNumberOfPages();
  for (let p = 1; p <= pages; p += 1) {
    doc.setPage(p);
    doc.setFillColor(...C.brand);
    doc.rect(0, 0, PAGE_W, 2.4, 'F');
    doc.rect(0, PAGE_H - 1.6, PAGE_W, 1.6, 'F');
    hline(ML, X2, FOOTER_LINE_Y, C.brand, 0.5);
    font('bold', 7.6, C.ink);
    doc.text(view.business.name, ML, FOOTER_LINE_Y + 5);
    const nameW = width(view.business.name);
    font('normal', 7.4, C.muted);
    const contact = view.footerContact.length ? view.footerContact.join('   ·   ') : (view.business.gstin ? `GSTIN ${view.business.gstin}` : '');
    if (contact) doc.text(contact, ML + nameW + 3, FOOTER_LINE_Y + 5);
    textAt(`Page ${p} of ${pages}`, X2, FOOTER_LINE_Y + 5, { align: 'right' });
  }

  return doc;
}

/** Browser: build and download the PDF. */
export async function downloadInvoicePdf(view) {
  const fonts = await loadInvoiceFonts();
  const doc = renderInvoicePdf(view, fonts);
  doc.save(view.fileName);
}
