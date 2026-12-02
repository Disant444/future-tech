import { LoaderCircle } from 'lucide-react'
import { cn } from '../../utils/format'

const VARIANTS = {
  primary: 'bg-navy text-white hover:bg-navy-soft active:bg-navy',
  accent: 'bg-sky-brand text-navy hover:bg-[#8fe1f8] active:bg-sky-brand',
  secondary: 'border border-ink-200 bg-white text-navy hover:border-navy',
  soft: 'bg-ink-100 text-navy hover:bg-ink-200',
  ghost: 'text-ink-500 hover:bg-ink-100 hover:text-navy',
  danger: 'bg-down text-white hover:bg-[#c93a4d]',
}

const SIZES = {
  sm: 'h-9 px-4 text-[13px] gap-1.5',
  md: 'h-11 px-5 text-sm gap-2',
  lg: 'h-12 px-6 text-[15px] gap-2',
  icon: 'size-11',
}

export default function Button({
  variant = 'primary',
  size = 'md',
  icon: Icon,
  loading = false,
  disabled,
  className,
  children,
  ...props
}) {
  return (
    <button
      disabled={disabled || loading}
      className={cn(
        'inline-flex shrink-0 items-center justify-center rounded-full font-bold whitespace-nowrap transition-colors duration-150 select-none',
        'disabled:pointer-events-none disabled:opacity-50',
        VARIANTS[variant],
        SIZES[size],
        className,
      )}
      {...props}
    >
      {loading ? (
        <LoaderCircle size={18} className="animate-spin" />
      ) : (
        Icon && <Icon size={size === 'sm' ? 15 : 18} strokeWidth={2.2} />
      )}
      {children}
    </button>
  )
}
