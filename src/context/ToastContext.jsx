import { createContext, useCallback, useContext, useMemo, useState } from 'react'
import { CircleAlert, CircleCheck, Info, TriangleAlert, X } from 'lucide-react'

const ToastContext = createContext(null)

const VARIANTS = {
  success: { icon: CircleCheck, cls: 'text-[#7ee2a8]' },
  error: { icon: CircleAlert, cls: 'text-[#ff8a99]' },
  warning: { icon: TriangleAlert, cls: 'text-[#ffd27a]' },
  info: { icon: Info, cls: 'text-sky-brand' },
}

let uid = 0

/** Notificaciones en píldora oscura, el mismo lenguaje que el tooltip de la gráfica. */
export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([])

  const dismiss = useCallback((id) => setToasts((list) => list.filter((t) => t.id !== id)), [])

  const notify = useCallback(
    ({ title, description, variant = 'success', duration = 3800 }) => {
      const id = ++uid
      setToasts((list) => [...list, { id, title, description, variant }])
      if (duration) setTimeout(() => dismiss(id), duration)
    },
    [dismiss],
  )

  const value = useMemo(() => ({ notify, dismiss }), [notify, dismiss])

  return (
    <ToastContext.Provider value={value}>
      {children}
      <div
        aria-live="polite"
        className="pointer-events-none fixed inset-x-4 bottom-4 z-[100] flex flex-col items-center gap-2 sm:inset-x-auto sm:top-6 sm:right-6 sm:bottom-auto sm:items-end"
      >
        {toasts.map((t) => {
          const v = VARIANTS[t.variant] ?? VARIANTS.info
          const Icon = v.icon
          return (
            <div
              key={t.id}
              role="status"
              className="pointer-events-auto flex w-full max-w-sm animate-slide-in items-start gap-3 rounded-3xl bg-navy px-4 py-3.5 text-white"
            >
              <Icon size={19} className={`mt-0.5 shrink-0 ${v.cls}`} />
              <div className="min-w-0 flex-1">
                <p className="text-sm font-bold">{t.title}</p>
                {t.description && <p className="mt-0.5 text-[13px] text-white/60">{t.description}</p>}
              </div>
              <button
                onClick={() => dismiss(t.id)}
                className="rounded-full p-1 text-white/50 transition-colors hover:bg-white/10 hover:text-white"
                aria-label="Cerrar notificación"
              >
                <X size={15} />
              </button>
            </div>
          )
        })}
      </div>
    </ToastContext.Provider>
  )
}

export const useToast = () => {
  const ctx = useContext(ToastContext)
  if (!ctx) throw new Error('useToast debe usarse dentro de <ToastProvider>')
  return ctx
}
