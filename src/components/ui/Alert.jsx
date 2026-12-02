import { CircleAlert } from 'lucide-react'
import { cn } from '../../utils/format'

/** Mensaje de error dentro de formularios y modales. */
export default function Alert({ children, className }) {
  if (!children) return null
  return (
    <div role="alert" className={cn('flex gap-3 rounded-2xl bg-[#fde6e9] px-4 py-3 text-sm text-navy', className)}>
      <CircleAlert size={18} className="mt-0.5 shrink-0 text-down" />
      <p className="leading-relaxed">{children}</p>
    </div>
  )
}
