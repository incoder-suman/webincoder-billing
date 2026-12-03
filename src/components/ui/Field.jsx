import { forwardRef, useId } from 'react';
import { ChevronDown } from 'lucide-react';

const base = 'block w-full rounded-lg border bg-white px-3 text-sm text-ink placeholder:text-ink-faint shadow-sm transition focus:outline-none focus:ring-4 disabled:bg-slate-50 disabled:text-ink-muted';
const ok = 'border-slate-200 focus:border-brand-400 focus:ring-brand-500/15';
const bad = 'border-rose-300 focus:border-rose-400 focus:ring-rose-500/15';

export function Label({ htmlFor, children, required, hint }) {
  return (
    <label htmlFor={htmlFor} className="mb-1.5 flex items-baseline justify-between gap-2 text-[13px] font-medium text-ink-soft">
      <span>{children}{required && <span className="ml-0.5 text-rose-500">*</span>}</span>
      {hint && <span className="text-xs font-normal text-ink-faint">{hint}</span>}
    </label>
  );
}

function Wrap({ label, required, hint, error, help, id, className = '', children }) {
  return (
    <div className={className}>
      {label && <Label htmlFor={id} required={required} hint={hint}>{label}</Label>}
      {children}
      {error ? <p className="mt-1 text-xs text-rose-600">{error}</p> : help ? <p className="mt-1 text-xs text-ink-faint">{help}</p> : null}
    </div>
  );
}

export const Input = forwardRef(function Input({ label, required, hint, error, help, className, inputClassName = '', prefix, suffix, ...props }, ref) {
  const autoId = useId();
  const id = props.id || autoId;
  return (
    <Wrap {...{ label, required, hint, error, help, id, className }}>
      <div className="relative">
        {prefix && <span className="pointer-events-none absolute inset-y-0 left-3 flex items-center text-sm text-ink-faint">{prefix}</span>}
        <input
          ref={ref}
          id={id}
          aria-invalid={!!error}
          className={`${base} ${error ? bad : ok} h-10 ${prefix ? 'pl-7' : ''} ${suffix ? 'pr-10' : ''} ${inputClassName}`}
          {...props}
        />
        {suffix && <span className="absolute inset-y-0 right-3 flex items-center text-sm text-ink-faint">{suffix}</span>}
      </div>
    </Wrap>
  );
});

export const Textarea = forwardRef(function Textarea({ label, required, hint, error, help, className, rows = 3, ...props }, ref) {
  const autoId = useId();
  const id = props.id || autoId;
  return (
    <Wrap {...{ label, required, hint, error, help, id, className }}>
      <textarea ref={ref} id={id} rows={rows} aria-invalid={!!error} className={`${base} ${error ? bad : ok} resize-y py-2 leading-relaxed`} {...props} />
    </Wrap>
  );
});

export const Select = forwardRef(function Select({ label, required, hint, error, help, className, children, selectClassName = '', ...props }, ref) {
  const autoId = useId();
  const id = props.id || autoId;
  return (
    <Wrap {...{ label, required, hint, error, help, id, className }}>
      <div className="relative">
        <select ref={ref} id={id} aria-invalid={!!error} className={`${base} ${error ? bad : ok} h-10 appearance-none pr-9 ${selectClassName}`} {...props}>
          {children}
        </select>
        <ChevronDown className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-faint" />
      </div>
    </Wrap>
  );
});

export function Toggle({ checked, onChange, label, description, id }) {
  const autoId = useId();
  const tid = id || autoId;
  return (
    <label htmlFor={tid} className="flex cursor-pointer items-start justify-between gap-4">
      <span>
        <span className="block text-sm font-medium text-ink">{label}</span>
        {description && <span className="mt-0.5 block text-xs leading-relaxed text-ink-muted">{description}</span>}
      </span>
      <span className="relative mt-0.5 inline-flex flex-none">
        <input id={tid} type="checkbox" className="peer sr-only" checked={checked} onChange={(e) => onChange(e.target.checked)} />
        <span className="h-6 w-11 rounded-full bg-slate-200 transition peer-checked:bg-brand-500 peer-focus-visible:ring-4 peer-focus-visible:ring-brand-500/25" />
        <span className="absolute left-0.5 top-0.5 h-5 w-5 rounded-full bg-white shadow transition peer-checked:translate-x-5" />
      </span>
    </label>
  );
}
