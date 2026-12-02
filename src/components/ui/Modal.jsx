import { useEffect } from 'react'
import { createPortal } from 'react-dom'
import { X } from 'lucide-react'
import { cn } from '../../utils/format'

const SIZES = {
  sm: 'max-w-md',
  md: 'max-w-xl',
  lg: 'max-w-3xl',
  xl: 'max-w-5xl',
}

export default function Modal({ open, onClose, title, subtitle, size = 'md', footer, children }) {
  useEffect(() => {
    if (!open) return
    const onKey = (e) => e.key === 'Escape' && onClose?.()
    document.addEventListener('keydown', onKey)
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.removeEventListener('keydown', onKey)
      document.body.style.overflow = prev
    }
  }, [open, onClose])

  if (!open) return null

  return createPortal(
    <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-6">
      <div className="absolute inset-0 animate-fade-in bg-navy/50" onClick={onClose} />
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className={cn(
          'relative flex max-h-[92vh] w-full animate-pop flex-col overflow-hidden rounded-t-[32px] bg-white sm:rounded-[32px]',
          SIZES[size],
        )}
      >
        <div className="flex items-start gap-4 px-6 pt-6 pb-5 sm:px-8 sm:pt-8">
          <div className="min-w-0 flex-1">
            <h2 className="text-2xl font-extrabold tracking-tight text-navy">{title}</h2>
            {subtitle && <p className="mt-1 text-sm text-ink-400">{subtitle}</p>}
          </div>
          <button
            onClick={onClose}
            className="grid size-10 place-items-center rounded-full bg-ink-100 text-navy transition-colors hover:bg-ink-200"
            aria-label="Cerrar"
          >
            <X size={18} />
          </button>
        </div>
        <div className="scroll-soft flex-1 overflow-y-auto px-6 pb-6 sm:px-8">{children}</div>
        {footer && (
          <div className="flex flex-col-reverse gap-3 border-t border-ink-100 px-6 py-5 sm:flex-row sm:justify-end sm:px-8">
            {footer}
          </div>
        )}
      </div>
    </div>,
    document.body,
  )
}
