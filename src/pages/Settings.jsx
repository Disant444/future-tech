import { useState } from 'react'
import { Building2, Globe, KeyRound, Mail, Phone, Receipt, Save, Shield, User } from 'lucide-react'
import { Alert, Avatar, Button, Input, Logo, SectionHeader, Select, Textarea } from '../components/ui'
import { useToast } from '../context/ToastContext'
import { useAuth } from '../context/AuthContext'
import { useSettings } from '../context/SettingsContext'
import { changePassword, updateProfileName, updateSettings } from '../api/settings'
import { toUserMessage } from '../lib/errors'
import { cn } from '../utils/format'

const TABS = [
  { id: 'profile', label: 'Perfil', icon: User },
  { id: 'company', label: 'Empresa', icon: Building2 },
  { id: 'billing', label: 'Facturación', icon: Receipt },
  { id: 'security', label: 'Seguridad', icon: Shield },
]

const EMAIL_RE = /^[^@\s]+@[^@\s]+\.[^@\s]+$/

export default function Settings() {
  const [tab, setTab] = useState('profile')
  const { loaded } = useSettings()

  return (
    <div className="flex max-w-4xl flex-col gap-8">
      <nav className="scroll-soft -mx-5 flex gap-2 overflow-x-auto px-5 pb-1 sm:mx-0 sm:px-0" role="tablist" aria-label="Secciones de configuración">
        {TABS.map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            role="tab"
            aria-selected={tab === id}
            onClick={() => setTab(id)}
            className={cn(
              'flex h-10 shrink-0 items-center gap-2 rounded-full border px-4 text-[13px] font-bold transition-colors',
              tab === id ? 'border-navy bg-navy text-white' : 'border-ink-200 text-navy hover:border-navy',
            )}
          >
            <Icon size={15} /> {label}
          </button>
        ))}
      </nav>

      <div key={tab}>
        {tab === 'profile' && <ProfileTab />}
        {tab === 'company' && (loaded ? <CompanyTab /> : <Loading />)}
        {tab === 'billing' && (loaded ? <BillingTab /> : <Loading />)}
        {tab === 'security' && <SecurityTab />}
      </div>
    </div>
  )
}

const Loading = () => <p className="text-sm text-ink-400">Cargando configuración…</p>

/** Envoltorio de sección: valida, guarda, muestra error y notifica. */
function Section({ title, subtitle, children, onSubmit, saveLabel = 'Guardar cambios' }) {
  const { notify } = useToast()
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  const submit = async (e) => {
    e.preventDefault()
    setError('')
    setSaving(true)
    try {
      const message = await onSubmit()
      if (message !== false) notify({ title: message || 'Cambios guardados', description: title })
    } catch (err) {
      setError(err.message || toUserMessage(err))
    } finally {
      setSaving(false)
    }
  }

  return (
    <form onSubmit={submit} noValidate>
      <SectionHeader title={title} description={subtitle} />
      <Alert className="mt-4">{error}</Alert>
      <div className="mt-6">{children}</div>
      <div className="mt-8 flex justify-end border-t border-ink-100 pt-6">
        <Button type="submit" icon={Save} loading={saving}>
          {saveLabel}
        </Button>
      </div>
    </form>
  )
}

class ValidationError extends Error {}

function ProfileTab() {
  const { profile, user, refreshProfile } = useAuth()
  const [name, setName] = useState(profile?.full_name ?? '')
  const [error, setError] = useState('')

  const save = async () => {
    if (!name.trim()) {
      setError('Escribe tu nombre')
      return false
    }
    setError('')
    await updateProfileName(user.id, name)
    await refreshProfile()
    return 'Perfil actualizado'
  }

  return (
    <Section title="Perfil del administrador" subtitle="Tu nombre aparece en el encabezado de la aplicación." onSubmit={save}>
      <div className="mb-8 flex items-center gap-5">
        <Avatar name={name || profile?.email} size="lg" shape="circle" />
        <div>
          <p className="font-bold text-navy">{name || 'Sin nombre'}</p>
          <p className="text-sm text-ink-400">Administrador</p>
        </div>
      </div>
      <div className="grid gap-5 sm:grid-cols-2">
        <Input label="Nombre completo" name="full_name" maxLength={120} value={name} onChange={(e) => setName(e.target.value)} icon={User} error={error} />
        <Input label="Correo de acceso" name="email" value={profile?.email ?? ''} icon={Mail} disabled hint="Se cambia desde Supabase → Authentication." />
      </div>
    </Section>
  )
}

function useSettingsForm(fields) {
  const { settings } = useSettings()
  const [form, setForm] = useState(() => Object.fromEntries(fields.map((f) => [f, settings[f] ?? ''])))
  const [errors, setErrors] = useState({})
  const set = (key) => (e) => {
    setForm((f) => ({ ...f, [key]: e.target.value }))
    setErrors((er) => ({ ...er, [key]: undefined }))
  }
  return { settings, form, errors, setErrors, set }
}

function CompanyTab() {
  const { apply } = useSettings()
  const { settings, form, errors, setErrors, set } = useSettingsForm(['company_name', 'tax_id', 'email', 'phone', 'address', 'website'])

  const save = async () => {
    const er = {}
    if (!String(form.company_name).trim()) er.company_name = 'Escribe la razón social'
    if (form.email && !EMAIL_RE.test(String(form.email).trim())) er.email = 'Correo con formato nombre@empresa.com'
    setErrors(er)
    if (Object.keys(er).length) return false
    apply(await updateSettings({ ...settings, ...form }))
    return 'Datos de la empresa guardados'
  }

  return (
    <Section title="Datos de la empresa" subtitle="Aparecen en tus cotizaciones y facturas." onSubmit={save}>
      <div className="mb-8 flex flex-col gap-5 sm:flex-row sm:items-center">
        <Logo className="h-24 w-40 shrink-0" />
        <p className="text-sm text-ink-400">Se usa el logo oficial de Future Tech en los documentos.</p>
      </div>
      <div className="grid gap-5 sm:grid-cols-2">
        <Input className="sm:col-span-2" label="Razón social" name="company_name" required maxLength={160} value={form.company_name} onChange={set('company_name')} icon={Building2} error={errors.company_name} />
        <Input label="RNC" name="tax_id" maxLength={20} placeholder="Ej. 1-31-12345-6" value={form.tax_id} onChange={set('tax_id')} />
        <Input label="Sitio web" name="website" maxLength={120} placeholder="futuretech.do" value={form.website} onChange={set('website')} icon={Globe} />
        <Input label="Correo de facturación" name="email" type="email" value={form.email} onChange={set('email')} icon={Mail} error={errors.email} />
        <Input label="Teléfono" name="phone" type="tel" value={form.phone} onChange={set('phone')} icon={Phone} />
        <Textarea className="sm:col-span-2" label="Dirección fiscal" name="address" rows={2} maxLength={300} value={form.address} onChange={set('address')} />
      </div>
    </Section>
  )
}

function BillingTab() {
  const { apply } = useSettings()
  const { settings, form, errors, setErrors, set } = useSettingsForm(['currency', 'tax_rate', 'payment_terms_days', 'quote_validity_days'])

  const save = async () => {
    const er = {}
    const tax = Number(form.tax_rate)
    if (form.tax_rate === '' || !(tax >= 0 && tax <= 100)) er.tax_rate = 'Entre 0 y 100'
    const terms = Number(form.payment_terms_days)
    if (!Number.isInteger(terms) || terms < 0 || terms > 365) er.payment_terms_days = 'Días enteros entre 0 y 365'
    const validity = Number(form.quote_validity_days)
    if (!Number.isInteger(validity) || validity < 1 || validity > 365) er.quote_validity_days = 'Días enteros entre 1 y 365'
    setErrors(er)
    if (Object.keys(er).length) return false
    apply(await updateSettings({ ...settings, ...form }))
    return 'Preferencias de facturación guardadas'
  }

  return (
    <Section title="Preferencias de facturación" subtitle="Valores por defecto para nuevas cotizaciones y facturas." onSubmit={save}>
      <div className="grid gap-5 sm:grid-cols-2">
        <Select
          label="Moneda"
          name="currency"
          options={[
            { value: 'DOP', label: 'Peso dominicano (RD$)' },
            { value: 'USD', label: 'Dólar estadounidense (US$)' },
            { value: 'EUR', label: 'Euro (€)' },
          ]}
          value={form.currency}
          onChange={set('currency')}
        />
        <Input label="ITBIS (%)" name="tax_rate" type="number" inputMode="decimal" min="0" max="100" step="0.01" value={form.tax_rate} onChange={set('tax_rate')} error={errors.tax_rate} hint="Se aplica a las cotizaciones nuevas. Las existentes conservan el suyo." />
        <Input label="Plazo de pago (días)" name="payment_terms_days" type="number" min="0" max="365" step="1" value={form.payment_terms_days} onChange={set('payment_terms_days')} error={errors.payment_terms_days} hint="Vencimiento de las facturas generadas." />
        <Input label="Vigencia de cotizaciones (días)" name="quote_validity_days" type="number" min="1" max="365" step="1" value={form.quote_validity_days} onChange={set('quote_validity_days')} error={errors.quote_validity_days} />
      </div>
    </Section>
  )
}

function SecurityTab() {
  const [form, setForm] = useState({ password: '', confirm: '' })
  const [errors, setErrors] = useState({})

  const save = async () => {
    const er = {}
    if (form.password.length < 12) er.password = 'Usa al menos 12 caracteres'
    if (form.confirm !== form.password) er.confirm = 'Las contraseñas no coinciden'
    setErrors(er)
    if (Object.keys(er).length) return false
    try {
      await changePassword(form.password)
    } catch (err) {
      throw new ValidationError(
        /different from the old/i.test(err.message)
          ? 'La nueva contraseña debe ser distinta de la actual.'
          : /weak|pwned|leaked/i.test(err.message)
            ? 'Esa contraseña es demasiado débil o aparece en filtraciones conocidas. Elige otra.'
            : toUserMessage(err, err.message),
      )
    }
    setForm({ password: '', confirm: '' })
    return 'Contraseña actualizada'
  }

  return (
    <Section title="Seguridad" subtitle="Cambia la contraseña de tu cuenta de administrador." onSubmit={save} saveLabel="Cambiar contraseña">
      <div className="grid gap-5 sm:grid-cols-2">
        <Input label="Nueva contraseña" name="new-password" type="password" autoComplete="new-password" icon={KeyRound} value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} error={errors.password} hint="Mínimo 12 caracteres. Usa tu gestor de contraseñas." />
        <Input label="Confirmar contraseña" name="confirm-password" type="password" autoComplete="new-password" value={form.confirm} onChange={(e) => setForm({ ...form, confirm: e.target.value })} error={errors.confirm} />
      </div>
    </Section>
  )
}
