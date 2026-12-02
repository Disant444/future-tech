import { useState } from 'react'
import { Outlet, useLocation } from 'react-router-dom'
import { Drawer, Rail } from './Sidebar'
import Header from './Header'

const TITLES = {
  '/dashboard': 'Resumen',
  '/clientes': 'Clientes',
  '/servicios': 'Servicios',
  '/cotizaciones': 'Cotizaciones',
  '/facturas': 'Facturas',
  '/configuracion': 'Configuración',
}

/**
 * Marco azul oscuro con riel de íconos + panel blanco de esquinas amplias.
 * En escritorio el panel tiene su propio scroll; en móvil la página fluye normal.
 */
export default function AppLayout() {
  const [open, setOpen] = useState(false)
  const { pathname } = useLocation()

  return (
    <div className="min-h-full bg-canvas lg:h-full lg:p-5">
      <div className="flex min-h-screen bg-navy lg:h-full lg:min-h-0 lg:rounded-[44px]">
        <Rail />
        <Drawer open={open} onClose={() => setOpen(false)} />
        <div className="scroll-soft flex min-w-0 flex-1 flex-col bg-white lg:my-2.5 lg:mr-2.5 lg:overflow-y-auto lg:rounded-[36px]">
          <Header title={TITLES[pathname] ?? 'Future Tech'} onMenu={() => setOpen(true)} />
          <main className="flex-1 px-5 pt-2 pb-10 sm:px-8 lg:px-10">
            <Outlet />
          </main>
        </div>
      </div>
    </div>
  )
}
