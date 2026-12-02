import { cn } from '../../utils/format'

/** Tonos de superficie: las tarjetas se distinguen por color, sin sombras. */
export const SURFACES = {
  white: 'bg-white border border-ink-100',
  muted: 'bg-ink-50',
  sky: 'bg-pastel-sky',
  lilac: 'bg-pastel-lilac',
  orchid: 'bg-pastel-orchid',
  peri: 'bg-pastel-peri',
  dark: 'bg-navy text-white',
}

export default function Card({ tone = 'white', className, children, as: Tag = 'div', ...props }) {
  return (
    <Tag className={cn('rounded-[28px]', SURFACES[tone], className)} {...props}>
      {children}
    </Tag>
  )
}

/** Título de sección grande, como "Portfolio" / "Your Assets" en la referencia. */
export function SectionHeader({ title, description, action, className }) {
  return (
    <div className={cn('mb-4 flex min-h-9 flex-wrap items-center justify-between gap-3', className)}>
      <div>
        <h2 className="text-xl font-extrabold tracking-tight text-navy">{title}</h2>
        {description && <p className="mt-0.5 text-sm text-ink-400">{description}</p>}
      </div>
      {action && <div className="flex flex-wrap items-center gap-2">{action}</div>}
    </div>
  )
}

export function CardHeader({ title, subtitle, action, className }) {
  return (
    <div className={cn('flex items-start justify-between gap-4', className)}>
      <div>
        <h3 className="text-base font-extrabold text-navy">{title}</h3>
        {subtitle && <p className="mt-0.5 text-sm text-ink-400">{subtitle}</p>}
      </div>
      {action}
    </div>
  )
}
