import { ChevronDown, CircleAlert } from 'lucide-react'
import { cn } from '../../utils/format'

const base =
  'w-full rounded-2xl border bg-ink-50 px-4 text-sm font-medium text-navy placeholder:font-normal placeholder:text-ink-400 transition-colors duration-150 ' +
  'focus:border-navy focus:bg-white focus:outline-none ' +
  'disabled:cursor-not-allowed disabled:text-ink-400'

const stateCls = (error) => (error ? 'border-down bg-white' : 'border-transparent hover:border-ink-200')

function Wrapper({ label, hint, error, required, htmlFor, className, children }) {
  return (
    <div className={cn('flex flex-col gap-1.5', className)}>
      {label && (
        <label htmlFor={htmlFor} className="text-[13px] font-bold text-navy">
          {label}
          {required && <span className="ml-0.5 text-violet-brand">*</span>}
        </label>
      )}
      {children}
      {error ? (
        <p className="flex items-center gap-1 text-xs font-semibold text-down">
          <CircleAlert size={13} /> {error}
        </p>
      ) : (
        hint && <p className="text-xs text-ink-400">{hint}</p>
      )}
    </div>
  )
}

export function Input({ label, hint, error, icon: Icon, required, className, id, ...props }) {
  const inputId = id ?? props.name
  return (
    <Wrapper label={label} hint={hint} error={error} required={required} htmlFor={inputId} className={className}>
      <div className="relative">
        {Icon && (
          <Icon size={17} className="pointer-events-none absolute top-1/2 left-4 -translate-y-1/2 text-ink-400" />
        )}
        <input
          id={inputId}
          aria-invalid={!!error}
          className={cn(base, stateCls(error), 'h-12', Icon && 'pl-11')}
          {...props}
        />
      </div>
    </Wrapper>
  )
}

export function Select({ label, hint, error, required, options = [], className, id, placeholder, ...props }) {
  const selectId = id ?? props.name
  return (
    <Wrapper label={label} hint={hint} error={error} required={required} htmlFor={selectId} className={className}>
      <div className="relative">
        <select
          id={selectId}
          aria-invalid={!!error}
          className={cn(base, stateCls(error), 'h-12 cursor-pointer appearance-none pr-10')}
          {...props}
        >
          {placeholder && <option value="">{placeholder}</option>}
          {options.map((o) => {
            const opt = typeof o === 'string' ? { value: o, label: o } : o
            return (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            )
          })}
        </select>
        <ChevronDown size={17} className="pointer-events-none absolute top-1/2 right-4 -translate-y-1/2 text-ink-400" />
      </div>
    </Wrapper>
  )
}

/** Selector compacto en forma de píldora con borde (como "24h ▾" en la referencia). */
export function PillSelect({ value, onChange, options = [], allLabel, ariaLabel, className }) {
  const active = !!value && !!allLabel
  return (
    <div className={cn('relative', className)}>
      <select
        aria-label={ariaLabel}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className={cn(
          'h-9 cursor-pointer appearance-none rounded-full border bg-white pr-8 pl-4 text-[13px] font-bold transition-colors',
          active ? 'border-navy text-navy' : 'border-ink-200 text-navy hover:border-ink-300',
        )}
      >
        {allLabel && <option value="">{allLabel}</option>}
        {options.map((o) => {
          const opt = typeof o === 'string' ? { value: o, label: o } : o
          return (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          )
        })}
      </select>
      <ChevronDown size={14} className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-navy" />
    </div>
  )
}

export function Textarea({ label, hint, error, required, className, id, rows = 3, ...props }) {
  const areaId = id ?? props.name
  return (
    <Wrapper label={label} hint={hint} error={error} required={required} htmlFor={areaId} className={className}>
      <textarea
        id={areaId}
        rows={rows}
        aria-invalid={!!error}
        className={cn(base, stateCls(error), 'resize-none py-3')}
        {...props}
      />
    </Wrapper>
  )
}

export function Toggle({ checked, onChange, label, description }) {
  return (
    <div className="flex items-center justify-between gap-6">
      <span>
        <span className="block text-sm font-bold text-navy">{label}</span>
        {description && <span className="mt-0.5 block text-sm text-ink-400">{description}</span>}
      </span>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-label={label}
        onClick={() => onChange(!checked)}
        className={cn(
          'relative h-7 w-12 shrink-0 rounded-full transition-colors duration-200',
          checked ? 'bg-navy' : 'bg-ink-200',
        )}
      >
        <span
          className={cn(
            'absolute top-1 left-1 size-5 rounded-full transition-transform duration-200',
            checked ? 'translate-x-5 bg-sky-brand' : 'bg-white',
          )}
        />
      </button>
    </div>
  )
}
