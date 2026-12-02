import { useState } from 'react'
import { Navigate, useLocation } from 'react-router-dom'
import { CircleAlert, Eye, EyeOff, FileText, Lock, Mail, Receipt } from 'lucide-react'
import { Button, Input, Logo } from '../components/ui'
import { useAuth } from '../context/AuthContext'
import { useToast } from '../context/ToastContext'

/** Traduce los errores de Supabase Auth a mensajes claros. */
function authErrorMessage(error) {
  const msg = error?.message ?? ''
  if (/invalid login credentials/i.test(msg)) return 'Correo o contraseña incorrectos.'
  if (/email not confirmed/i.test(msg)) return 'Confirma tu correo antes de entrar, o marca el usuario como confirmado en Supabase.'
  if (/fetch|network/i.test(msg)) return 'No se pudo conectar con Supabase. Revisa tu conexión y la URL del proyecto en .env.'
  if (/rate limit|too many/i.test(msg)) return 'Demasiados intentos. Espera un minuto y vuelve a intentarlo.'
  return msg || 'No se pudo iniciar sesión.'
}

export default function Login() {
  const location = useLocation()
  const { notify } = useToast()
  const { status, profile, signIn, signOut } = useAuth()
  const [form, setForm] = useState({ email: '', password: '' })
  const [errors, setErrors] = useState({})
  const [authError, setAuthError] = useState('')
  const [show, setShow] = useState(false)
  const [loading, setLoading] = useState(false)

  if (status === 'admin') {
    return <Navigate to={location.state?.from ?? '/dashboard'} replace />
  }

  const validate = () => {
    const e = {}
    if (!/^\S+@\S+\.\S+$/.test(form.email)) e.email = 'Escribe un correo con formato nombre@empresa.com'
    if (!form.password) e.password = 'Escribe tu contraseña'
    setErrors(e)
    return Object.keys(e).length === 0
  }

  const submit = async (ev) => {
    ev.preventDefault()
    setAuthError('')
    if (!validate()) return
    setLoading(true)
    try {
      await signIn(form.email.trim(), form.password)
      notify({ title: 'Sesión iniciada' })
    } catch (error) {
      setAuthError(authErrorMessage(error))
    } finally {
      setLoading(false)
    }
  }

  const unconfigured = status === 'unconfigured'
  const notAdmin = status === 'not-admin'

  return (
    <div className="flex min-h-screen bg-canvas lg:p-5">
      <div className="flex w-full flex-col bg-navy lg:flex-row lg:rounded-[44px]">
        {/* Lado de marca */}
        <section className="hidden flex-col p-12 text-white lg:flex lg:w-[46%]">
          <Logo className="h-40 w-72 bg-transparent" />

          <div className="mt-auto">
            <h2 className="max-w-md text-[40px] leading-[1.1] font-extrabold tracking-[-0.02em]">
              Cotiza y factura tus servicios desde un solo lugar
            </h2>
            <p className="mt-4 max-w-sm leading-relaxed text-white/60">
              Clientes, propuestas y cobranza de tu empresa de tecnología, siempre al día.
            </p>

            <div className="mt-10 grid max-w-md grid-cols-2 gap-4 text-navy">
              <BrandStat tone="bg-pastel-lilac" icon={FileText} value="Cotizaciones" label="Folio y totales automáticos" />
              <BrandStat tone="bg-pastel-sky" icon={Receipt} value="Facturas" label="Desde cotizaciones aceptadas" />
            </div>
          </div>
        </section>

        {/* Formulario */}
        <section className="flex flex-1 items-center justify-center bg-white px-6 py-12 sm:px-12 lg:my-2.5 lg:mr-2.5 lg:rounded-[36px]">
          <div className="w-full max-w-sm">
            <Logo className="mb-10 h-20 w-36 lg:hidden" />
            <h1 className="text-[32px] font-extrabold tracking-[-0.02em] text-navy">Iniciar sesión</h1>
            <p className="mt-2 text-ink-400">Entra con tu correo de administrador.</p>

            {unconfigured && (
              <Notice>
                Falta conectar Supabase. Completa <code className="font-bold">VITE_SUPABASE_URL</code> y{' '}
                <code className="font-bold">VITE_SUPABASE_PUBLISHABLE_KEY</code> en el archivo <code>.env</code> y reinicia{' '}
                <code>npm run dev</code>.
              </Notice>
            )}

            {notAdmin && (
              <Notice>
                La cuenta {profile?.email ?? ''} no tiene permisos de administrador.{' '}
                <button type="button" onClick={signOut} className="font-bold underline">
                  Cerrar esa sesión
                </button>
              </Notice>
            )}

            {authError && <Notice>{authError}</Notice>}

            <form onSubmit={submit} noValidate className="mt-8 flex flex-col gap-5">
              <fieldset disabled={unconfigured} className="flex flex-col gap-5 disabled:opacity-50">
              <Input
                label="Correo electrónico"
                name="email"
                type="email"
                icon={Mail}
                autoComplete="username"
                placeholder="tu@empresa.com"
                value={form.email}
                error={errors.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
              />

              <div className="relative">
                <Input
                  label="Contraseña"
                  name="password"
                  type={show ? 'text' : 'password'}
                  icon={Lock}
                  autoComplete="current-password"
                  placeholder="Tu contraseña"
                  value={form.password}
                  error={errors.password}
                  onChange={(e) => setForm({ ...form, password: e.target.value })}
                />
                <button
                  type="button"
                  onClick={() => setShow(!show)}
                  className="absolute top-[36px] right-3 rounded-full p-1.5 text-ink-400 transition-colors hover:text-navy"
                  aria-label={show ? 'Ocultar contraseña' : 'Mostrar contraseña'}
                >
                  {show ? <EyeOff size={17} /> : <Eye size={17} />}
                </button>
              </div>

              <Button type="submit" size="lg" loading={loading} className="mt-3 w-full">
                {loading ? 'Entrando' : 'Entrar'}
              </Button>
              </fieldset>
            </form>
          </div>
        </section>
      </div>
    </div>
  )
}

function Notice({ children }) {
  return (
    <div role="alert" className="mt-6 flex gap-3 rounded-2xl bg-[#fde6e9] px-4 py-3 text-sm text-navy">
      <CircleAlert size={18} className="mt-0.5 shrink-0 text-down" />
      <p className="leading-relaxed">{children}</p>
    </div>
  )
}

function BrandStat({ tone, icon: Icon, value, label }) {
  return (
    <div className={`flex flex-col rounded-[28px] p-5 ${tone}`}>
      <p className="tabular text-2xl font-extrabold">{value}</p>
      <p className="mt-1 text-sm font-semibold text-navy/65">{label}</p>
      <span className="mt-6 grid size-11 place-items-center rounded-2xl bg-white">
        <Icon size={20} />
      </span>
    </div>
  )
}
