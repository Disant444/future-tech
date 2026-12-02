import { useEffect, useRef, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { Bell, ChevronDown, LogOut, Menu, Search, Settings, User, X } from 'lucide-react'
import { Avatar } from '../ui'
import useQuery from '../../hooks/useQuery'
import { getNotifications } from '../../api/dashboard'
import { useAuth } from '../../context/AuthContext'
import { cn, formatDate } from '../../utils/format'

export default function Header({ title, onMenu }) {
  const navigate = useNavigate()
  const { profile, signOut } = useAuth()
  const displayName = profile?.full_name || profile?.email?.split('@')[0] || 'Administrador'
  const shortName = displayName.split(' ').slice(0, 2).map((w, i) => (i === 1 ? `${w[0]}.` : w)).join(' ')
  const [menu, setMenu] = useState(null) // 'notif' | 'profile' | null
  const [searchOpen, setSearchOpen] = useState(false)
  const ref = useRef(null)
  const searchRef = useRef(null)

  useEffect(() => {
    const close = (e) => ref.current && !ref.current.contains(e.target) && setMenu(null)
    const onKey = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        setSearchOpen(true)
      }
      if (e.key === 'Escape') setSearchOpen(false)
    }
    document.addEventListener('mousedown', close)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', close)
      document.removeEventListener('keydown', onKey)
    }
  }, [])

  useEffect(() => {
    if (searchOpen) searchRef.current?.focus()
  }, [searchOpen])

  const { pathname } = useLocation()
  const { data: notifications } = useQuery(getNotifications, [pathname])
  const unread = notifications?.length ?? 0

  const runSearch = (e) => {
    if (e.key !== 'Enter' || !e.target.value.trim()) return
    navigate('/clientes', { state: { q: e.target.value.trim() } })
    e.target.value = ''
    setSearchOpen(false)
  }

  return (
    <header className="sticky top-0 z-20 bg-white/95 px-5 pt-5 pb-4 backdrop-blur sm:px-8 sm:pt-8 lg:px-10">
      <div className="flex items-center gap-3">
        <button
          onClick={onMenu}
          className="grid size-11 place-items-center rounded-full bg-ink-100 text-navy lg:hidden"
          aria-label="Abrir menú"
        >
          <Menu size={20} />
        </button>

        <h1 className="min-w-0 flex-1 truncate text-[26px] font-extrabold tracking-[-0.02em] text-navy sm:text-[32px]">
          {title}
        </h1>

        <div ref={ref} className="flex items-center gap-2 sm:gap-3">
          {/* Buscador expandible */}
          <div
            className={cn(
              'relative flex h-11 items-center overflow-hidden rounded-full bg-ink-100 transition-[width] duration-300',
              searchOpen ? 'w-[min(60vw,300px)]' : 'w-11',
            )}
          >
            <button
              onClick={() => setSearchOpen(true)}
              className="grid size-11 shrink-0 place-items-center text-navy"
              aria-label="Buscar"
              tabIndex={searchOpen ? -1 : 0}
            >
              <Search size={19} />
            </button>
            <input
              ref={searchRef}
              tabIndex={searchOpen ? 0 : -1}
              placeholder="Buscar clientes"
              aria-label="Buscar clientes"
              onKeyDown={runSearch}
              onBlur={(e) => !e.target.value && setSearchOpen(false)}
              className="h-full min-w-0 flex-1 bg-transparent pr-2 text-sm font-medium text-navy placeholder:font-normal placeholder:text-ink-400 focus:outline-none"
            />
            {searchOpen && (
              <button
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => setSearchOpen(false)}
                className="mr-2 grid size-7 shrink-0 place-items-center rounded-full text-ink-400 hover:text-navy"
                aria-label="Cerrar búsqueda"
              >
                <X size={15} />
              </button>
            )}
          </div>

          {/* Notificaciones */}
          <div className="relative">
            <button
              onClick={() => setMenu(menu === 'notif' ? null : 'notif')}
              className="relative grid size-11 place-items-center rounded-full bg-ink-100 text-navy transition-colors hover:bg-ink-200"
              aria-label={`Notificaciones (${unread} pendientes)`}
            >
              <Bell size={19} />
              {unread > 0 && <span className="absolute top-2.5 right-3 size-2 rounded-full bg-violet-brand ring-2 ring-ink-100" />}
            </button>
            {menu === 'notif' && (
              <Dropdown className="w-80">
                <p className="px-4 pt-3 pb-2 text-sm font-extrabold">Notificaciones</p>
                {unread === 0 && <p className="px-4 pb-4 text-sm text-ink-400">Todo al día: no hay facturas vencidas ni cotizaciones por vencer.</p>}
                {notifications?.map((n) => (
                  <button
                    key={n.id}
                    onClick={() => {
                      setMenu(null)
                      navigate(n.to)
                    }}
                    className="flex w-full gap-3 rounded-2xl px-4 py-3 text-left transition-colors hover:bg-ink-50"
                  >
                    <span className="mt-1.5 size-2 shrink-0 rounded-full bg-violet-brand" />
                    <div>
                      <p className="text-sm font-semibold text-navy">{n.text}</p>
                      <p className="mt-0.5 text-xs text-ink-400">{formatDate(n.date)}</p>
                    </div>
                  </button>
                ))}
              </Dropdown>
            )}
          </div>

          {/* Perfil */}
          <div className="relative">
            <button
              onClick={() => setMenu(menu === 'profile' ? null : 'profile')}
              className="flex items-center gap-2.5 rounded-full bg-ink-100 p-1 transition-colors hover:bg-ink-200 sm:pr-4"
              aria-label="Menú de perfil"
            >
              <Avatar name={displayName} shape="circle" size="sm" />
              <span className="hidden text-sm font-bold text-navy sm:block">{shortName}</span>
              <ChevronDown size={16} className="hidden text-navy sm:block" />
            </button>
            {menu === 'profile' && (
              <Dropdown className="w-60">
                <div className="px-4 pt-3 pb-3">
                  <p className="text-sm font-extrabold">{displayName}</p>
                  <p className="text-xs text-ink-400">{profile?.email}</p>
                </div>
                <div className="border-t border-ink-100 pt-1">
                  <MenuItem icon={User} onClick={() => navigate('/configuracion')}>Mi perfil</MenuItem>
                  <MenuItem icon={Settings} onClick={() => navigate('/configuracion')}>Configuración</MenuItem>
                  <MenuItem
                    icon={LogOut}
                    danger
                    onClick={async () => {
                      await signOut()
                      navigate('/login')
                    }}
                  >Cerrar sesión</MenuItem>
                </div>
              </Dropdown>
            )}
          </div>
        </div>
      </div>
    </header>
  )
}

function Dropdown({ className, children }) {
  return (
    <div
      className={cn(
        'absolute top-[calc(100%+10px)] right-0 z-30 animate-pop rounded-3xl border border-ink-100 bg-white p-1.5 shadow-[0_16px_40px_-12px_rgba(23,26,53,0.25)]',
        className,
      )}
    >
      {children}
    </div>
  )
}

function MenuItem({ icon: Icon, danger, children, ...props }) {
  return (
    <button
      className={cn(
        'flex w-full items-center gap-3 rounded-2xl px-4 py-2.5 text-sm font-semibold transition-colors',
        danger ? 'text-down hover:bg-[#fde6e9]' : 'text-ink-600 hover:bg-ink-50 hover:text-navy',
      )}
      {...props}
    >
      <Icon size={16} /> {children}
    </button>
  )
}
