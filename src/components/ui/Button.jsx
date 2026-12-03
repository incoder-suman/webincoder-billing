import { forwardRef } from 'react';
import { Loader2 } from 'lucide-react';

const VARIANTS = {
  primary: 'bg-brand-500 text-white shadow-sm shadow-brand-500/20 hover:bg-brand-600 active:bg-brand-700 focus-visible:ring-brand-500/40',
  secondary: 'bg-white text-ink-soft border border-slate-200 shadow-sm hover:bg-slate-50 hover:text-ink focus-visible:ring-brand-500/30',
  ghost: 'text-ink-soft hover:bg-slate-100 hover:text-ink focus-visible:ring-brand-500/30',
  danger: 'bg-rose-600 text-white shadow-sm hover:bg-rose-700 focus-visible:ring-rose-500/40',
  'danger-ghost': 'text-rose-600 hover:bg-rose-50 focus-visible:ring-rose-500/30',
  soft: 'bg-brand-50 text-brand-700 hover:bg-brand-100 focus-visible:ring-brand-500/30',
};
const SIZES = {
  sm: 'h-8 px-3 text-[13px] gap-1.5 rounded-lg',
  md: 'h-10 px-4 text-sm gap-2 rounded-lg',
  lg: 'h-11 px-5 text-[15px] gap-2 rounded-xl',
  icon: 'h-9 w-9 justify-center rounded-lg',
  'icon-sm': 'h-8 w-8 justify-center rounded-lg',
};

const Button = forwardRef(function Button(
  { variant = 'primary', size = 'md', icon: Icon, loading = false, className = '', children, type = 'button', disabled, ...props },
  ref,
) {
  return (
    <button
      ref={ref}
      type={type}
      disabled={disabled || loading}
      className={`inline-flex flex-none items-center whitespace-nowrap font-medium transition-colors focus:outline-none focus-visible:ring-4 disabled:cursor-not-allowed disabled:opacity-50 ${VARIANTS[variant]} ${SIZES[size]} ${className}`}
      {...props}
    >
      {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : Icon ? <Icon className={size.startsWith('icon') ? 'h-[18px] w-[18px]' : 'h-4 w-4'} /> : null}
      {children}
    </button>
  );
});

export default Button;
