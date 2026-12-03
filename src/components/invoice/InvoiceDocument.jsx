import { qrSvgPath } from '../../lib/upi.js';
import './invoice.css';

function Cell({ cell, strong, align }) {
  return (
    <>
      <span className={strong ? 'main-strong' : undefined}>{cell.main}</span>
      {cell.sub ? <span className="sub" style={{ textAlign: align }}>{cell.sub}</span> : null}
    </>
  );
}

const COL_WIDTH = { item: '40mm', qty: '17mm', rate: '25mm', discount: '21mm', gst: '13mm', amount: '27mm' };

function QrBlock({ qr }) {
  if (qr.kind === 'image') return <img src={qr.src} alt="Payment QR code" />;
  const n = qr.matrix.length;
  return (
    <svg viewBox={`0 0 ${n} ${n}`} shapeRendering="crispEdges" role="img" aria-label="UPI payment QR code">
      <path d={qrSvgPath(qr.matrix)} fill="#0f172a" />
    </svg>
  );
}

function Content({ view }) {
  return (
    <>
      <header className="inv-header">
        <div className="inv-logo">
          {view.business.logo
            ? <img src={view.business.logo.src} alt={view.business.name} />
            : <span className="inv-wordmark">{view.business.name}</span>}
        </div>
        <div className="inv-title">
          <h1>{view.title}</h1>
          <dl className="inv-dates">
            {view.dates.map((d) => (
              <div key={d.label} style={{ display: 'contents' }}>
                <dt>{d.label}</dt>
                <dd>{d.value}</dd>
              </div>
            ))}
          </dl>
        </div>
      </header>

      <section className="inv-parties">
        <div className="inv-party">
          <span className="inv-label">From</span>
          <div className="name">{view.business.name}</div>
          {view.business.gstin && <div className="row"><span className="k">GSTIN</span><span className="gstin">{view.business.gstin}</span></div>}
          {view.business.lines.map((l) => <div className="row" key={l}>{l}</div>)}
          {view.business.contact.length > 0 && (
            <div className="contact">
              {view.business.contact.map((c) => <div className="row" key={c.label}><span className="k">{c.label}</span>{c.value}</div>)}
            </div>
          )}
        </div>
        <div className="inv-party billto">
          <span className="inv-label">Bill To</span>
          <div className="name">{view.billTo.name}</div>
          {view.billTo.attn && <div className="row"><span className="k">Attn:</span>{view.billTo.attn}</div>}
          {view.billTo.gstin && <div className="row"><span className="k">GSTIN</span><span className="gstin">{view.billTo.gstin}</span></div>}
          {view.billTo.lines.map((l) => <div className="row" key={l}>{l}</div>)}
          {view.billTo.contact.length > 0 && (
            <div className="contact">
              {view.billTo.contact.map((c) => <div className="row" key={c.label}><span className="k">{c.label}</span>{c.value}</div>)}
            </div>
          )}
        </div>
      </section>

      <section className="inv-meta" style={{ gridTemplateColumns: `repeat(${view.meta.length}, 1fr)` }}>
        {view.meta.map((m) => (
          <div key={m.label}>
            <span className="k">{m.label}</span>
            <span className={`v ${m.label === 'Payment Status' ? view.status : ''}`}>{m.value}</span>
          </div>
        ))}
      </section>

      <table className="inv-table">
        <colgroup>
          {view.columns.map((c) => <col key={c.key} style={{ width: COL_WIDTH[c.key] }} />)}
        </colgroup>
        <thead>
          <tr>
            {view.columns.map((c) => <th key={c.key} className={`c-${c.align}`}>{c.label}</th>)}
          </tr>
        </thead>
        <tbody>
          {view.rows.length === 0 && (
            <tr><td className="empty" colSpan={view.columns.length}>No items added yet</td></tr>
          )}
          {view.rows.map((r, i) => (
            <tr key={i}>
              {view.columns.map((c) => (
                <td
                  key={c.key}
                  className={`c-${c.align} ${['rate', 'amount', 'discount'].includes(c.key) ? 'num' : ''} ${c.key === 'description' ? 'desc' : ''}`}
                >
                  <Cell cell={r[c.key]} strong={c.key === 'item' || c.key === 'amount'} align={c.align} />
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>

      <section className="inv-summary">
        <div className="inv-words">
          <span className="inv-label">Amount in words</span>
          <p>{view.words}</p>
          {view.notes && (
            <div className="block"><span className="inv-label">Notes</span><p>{view.notes}</p></div>
          )}
          {view.terms && (
            <div className="block"><span className="inv-label">Terms &amp; Conditions</span><p>{view.terms}</p></div>
          )}
        </div>
        <div className="inv-totals">
          {view.summary.map((r) => (
            <div className="r" key={r.label}><span className="k">{r.label}</span><span className="v">{r.value}</span></div>
          ))}
          <div className="inv-grand">
            <span className="k">{view.grandTotal.label}</span>
            <span className="v">{view.grandTotal.value}</span>
          </div>
          {view.after.length > 0 && (
            <div className="after">
              {view.after.map((r) => (
                <div className={`r ${r.strong ? 'strong' : ''}`} key={r.label}><span className="k">{r.label}</span><span className="v">{r.value}</span></div>
              ))}
            </div>
          )}
        </div>
      </section>

      <div className="inv-end">
      {(view.bank.length > 0 || view.qr || view.paid) && (
        <section className="inv-pay">
          <div className="bank">
            <span className="inv-label">Payment Details</span>
            {view.bank.length ? (
              <dl>
                {view.bank.map((b) => (
                  <div key={b.label} style={{ display: 'contents' }}>
                    <dt>{b.label}</dt>
                    <dd>{b.value}</dd>
                  </div>
                ))}
              </dl>
            ) : <p style={{ color: 'var(--muted)', fontSize: '8pt', margin: '3mm 0 0' }}>Bank details not provided.</p>}
          </div>
          {view.paid ? (
            <div className="side paid">
              <div className="inv-paid-stamp"><b>PAID</b><span>Payment received</span></div>
            </div>
          ) : view.qr ? (
            <div className="side">
              <div className="inv-qr"><QrBlock qr={view.qr} /></div>
              <div className="scan">SCAN TO PAY</div>
              <div className="scan-sub">
                {view.qr.kind === 'matrix' && view.qr.amountIncluded ? `${view.amountDueLabel} · Any UPI app` : 'Any UPI app'}
              </div>
            </div>
          ) : null}
        </section>
      )}

      <section className="inv-closing">
        <div>
          <div className="thanks">{view.thankYou}</div>
          <div className="gen">This is a computer-generated invoice.</div>
        </div>
        <div className="inv-sign">
          <div className="for">For {view.business.name}</div>
          <div className="sname">{view.signatory}</div>
          <div className="line">Authorised Signatory</div>
        </div>
      </section>
      </div>
    </>
  );
}

function FooterBar({ view, page }) {
  const contact = view.footerContact.length ? view.footerContact : (view.business.gstin ? [`GSTIN ${view.business.gstin}`] : []);
  return (
    <div className="inv-footer">
      <div className="inv-footer-inner">
        <span className="name">{view.business.name}</span>
        <span className="contact">{contact.map((c) => <span key={c}>{c}</span>)}</span>
        {page && <span className="page">{page}</span>}
      </div>
    </div>
  );
}

/**
 * The invoice document.
 * mode="screen": a single A4-width sheet for live preview.
 * mode="print": uses a repeating header/footer frame so every printed page gets
 * consistent margins, the brand bars and the footer line.
 */
export default function InvoiceDocument({ view, mode = 'screen' }) {
  if (mode === 'print') {
    return (
      <div className="inv">
        <div className="inv-print-fixed-top" />
        <div className="inv-print-fixed-bottom">
          <FooterBar view={view} />
          <div className="inv-bottombar" />
        </div>
        <table className="inv-print-frame">
          <thead><tr><td><div style={{ height: '12mm' }} /></td></tr></thead>
          <tbody><tr><td><Content view={view} /></td></tr></tbody>
          <tfoot><tr><td><div style={{ height: '18mm' }} /></td></tr></tfoot>
        </table>
      </div>
    );
  }
  return (
    <div className="inv inv-sheet">
      <div className="inv-topbar" />
      <div className="inv-body"><Content view={view} /></div>
      <FooterBar view={view} />
      <div className="inv-bottombar" />
    </div>
  );
}
