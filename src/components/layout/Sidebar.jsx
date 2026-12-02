import { NavLink, useNavigate } from 'react-router-dom'
import { Briefcase, FileText, LayoutDashboard, LogOut, Receipt, Settings, Users, X } from 'lucide-react'
import { Logo } from '../ui'
import { useAuth } from '../../context/AuthContext'
import { cn } from '../../utils/format'

export const NAV_ITEMS = [
  { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/clientes', label: 'Clientes', icon: Users },
  { to: '/servicios', label: 'Servicios', icon: Briefcase },
  { to: '/cotizaciones', label: 'Cotizaciones', icon: FileText },
  { to: '/facturas', label: 'Facturas', icon: Receipt },
  { to: '/configuracion', label: 'Configuración', icon: Settings },
]

/** Riel de íconos sobre el marco oscuro (escritorio). */
export function Rail() {
  const navigate = useNavigate()
  const { signOut } = useAuth()
  return (
    <aside className="sticky top-0 hidden h-full w-24 shrink-0 flex-col items-center py-6 lg:flex">
      <Logo variant="mark" className="size-14" />

      <nav className="mt-14 flex w-full flex-col items-center gap-3" aria-label="Navegación principal">
        {NAV_ITEMS.map(({ to, label, icon: Icon }) => (
          <NavLink
            key={to}
            to={to}
            aria-label={label}
            className={({ isActive }) =>
              cn(
                'group relative grid h-12 w-full place-items-center transition-colors',
                isActive ? 'text-white' : 'text-ink-400 hover:text-white',
              )
            }
          >
            {({ isActive }) => (
              <>
                <span
                  className={cn(
                    'absolute top-1/2 left-0 h-7 w-[3px] -translate-y-1/2 rounded-r-full bg-sky-brand transition-opacity',
                    isActive ? 'opacity-100' : 'opacity-0',
                  )}
                />
                <Icon size={22} strokeWidth={isActive ? 2.2 : 1.8} />
                <span className="pointer-events-none absolute left-[calc(100%-8px)] z-50 rounded-full bg-white px-3 py-1.5 text-xs font-bold whitespace-nowrap text-navy opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100">
                  {label}
                </span>
              </>
            )}
          </NavLink>
        ))}
      </nav>

      <button
        onClick={async () => {
          await signOut()
          navigate('/login')
        }}
        aria-label="Cerrar sesión"
        title="Cerrar sesión"
        className="mt-auto grid size-12 place-items-center rounded-full text-ink-400 transition-colors hover:text-white"
      >
        <LogOut size={21} strokeWidth={1.8} />
      </button>
    </aside>
  )
}

/** Menú lateral desplegable para móvil y tableta. */
export function Drawer({ open, onClose }) {
  const navigate = useNavigate()
  const { signOut } = useAuth()
  return (
    <div className={cn('fixed inset-0 z-40 lg:hidden', !open && 'pointer-events-none')}>
      <div
        onClick={onClose}
        className={cn('absolute inset-0 bg-navy/50 transition-opacity', open ? 'opacity-100' : 'opacity-0')}
      />
      <aside
        className={cn(
          'absolute inset-y-0 left-0 flex w-72 flex-col bg-navy p-5 text-white transition-transform duration-300',
          open ? 'translate-x-0' : '-translate-x-full',
        )}
      >
        <div className="flex items-start justify-between">
          <Logo className="h-20 w-36 bg-transparent" />
          <button onClick={onClose} className="rounded-full p-2 text-white/60 hover:text-white" aria-label="Cerrar menú">
            <X size={20} />
          </button>
        </div>
        <nav className="mt-8 flex flex-col gap-1">
          {NAV_ITEMS.map(({ to, label, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
              onClick={onClose}
              className={({ isActive }) =>
                cn(
                  'flex items-center gap-4 rounded-2xl px-4 py-3.5 text-[15px] font-bold transition-colors',
                  isActive ? 'bg-navy-soft text-white' : 'text-ink-400 hover:text-white',
                )
              }
            >
              <Icon size={20} /> {label}
            </NavLink>
          ))}
        </nav>
        <button
          onClick={async () => {
          await signOut()
          navigate('/login')
        }}
          className="mt-auto flex items-center gap-4 rounded-2xl px-4 py-3.5 text-[15px] font-bold text-ink-400 hover:text-white"
        >
          <LogOut size={20} /> Cerrar sesión
        </button>
      </aside>
    </div>
  )
}
