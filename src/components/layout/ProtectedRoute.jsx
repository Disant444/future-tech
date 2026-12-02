import { Navigate, Outlet, useLocation } from 'react-router-dom'
import { LoaderCircle } from 'lucide-react'
import { useAuth } from '../../context/AuthContext'

/** Solo deja pasar al administrador con sesión iniciada. */
export default function ProtectedRoute() {
  const { status } = useAuth()
  const location = useLocation()

  if (status === 'loading') {
    return (
      <div className="grid min-h-screen place-items-center bg-canvas">
        <LoaderCircle className="animate-spin text-navy" size={28} aria-label="Cargando sesión" />
      </div>
    )
  }

  if (status !== 'admin') {
    return <Navigate to="/login" replace state={{ from: location.pathname }} />
  }

  return <Outlet />
}
