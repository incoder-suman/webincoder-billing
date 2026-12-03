import { useLayoutEffect, useRef, useState } from 'react';
import InvoiceDocument from './InvoiceDocument.jsx';

const SHEET_PX = 793.7; // 210mm at 96dpi

/** Renders the A4 invoice preview, scaled down to fit narrow containers. */
export default function ScaledSheet({ view, maxScale = 1 }) {
  const outer = useRef(null);
  const inner = useRef(null);
  const [scale, setScale] = useState(1);
  const [height, setHeight] = useState(1123);

  useLayoutEffect(() => {
    const measure = () => {
      if (!outer.current || !inner.current) return;
      const s = Math.min(maxScale, outer.current.clientWidth / SHEET_PX);
      setScale(s);
      setHeight(inner.current.offsetHeight * s);
    };
    measure();
    const ro = new ResizeObserver(measure);
    if (outer.current) ro.observe(outer.current);
    if (inner.current) ro.observe(inner.current);
    return () => ro.disconnect();
  }, [maxScale]);

  return (
    <div ref={outer} className="w-full">
      <div style={{ height }} className="relative mx-auto" >
        <div
          ref={inner}
          className="absolute left-1/2 top-0 overflow-hidden rounded-sm shadow-sheet ring-1 ring-slate-900/5"
          style={{ width: SHEET_PX, transform: `translateX(-50%) scale(${scale})`, transformOrigin: 'top center' }}
        >
          <InvoiceDocument view={view} />
        </div>
      </div>
    </div>
  );
}
