import { useMemo, useState } from 'react'
import { useLocation } from 'react-router-dom'
import { Building2, Eye, Mail, MapPin, Phone, Plus, UserPlus, Users, UserX } from 'lucide-react'
import {
  Alert,
  Avatar,
  Badge,
  Button,
  ConfirmDialog,
  DataTable,
  EmptyState,
  IconAction,
  Input,
  MiniStats,
  Modal,
  RowActions,
  Textarea,
} from '../components/ui'
import { useToast } from '../context/ToastContext'
import useQuery from '../hooks/useQuery'
import { createClient, deleteClient, getClientActivity, listClients, updateClient } from '../api/clients'
import { INVOICE_STATUS, QUOTATION_STATUS } from '../lib/constants'
import { formatCurrency, formatDate } from '../utils/format'

const EMPTY = { name: '', company: '', email: '', phone: '', address: '' }
const EMAIL_RE = /^[^@\s]+@[^@\s]+\.[^@\s]+$/
const PHONE_RE = /^[+()\d\s-]{7,20}$/

const norm = (v) => (v ?? '').trim().replace(/\s+/g, ' ').toLowerCase()

export default function Clients() {
  const { notify } = useToast()
  const location = useLocation()
  const { data, loading, error, reload, setData } = useQuery(listClients)
  const clients = useMemo(() => data ?? [], [data])
  const [editing, setEditing] = useState(null)
  const [viewing, setViewing] = useState(null)
  const [deleting, setDeleting] = useState(null)
  const [removing, setRemoving] = useState(false)

  const stats = useMemo(() => {
    const now = new Date()
    const thisMonth = clients.filter((c) => {
      const d = new Date(c.created_at)
      return d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear()
    }).length
    const companies = new Set(clients.map((c) => norm(c.company)).filter(Boolean)).size
    const noContact = clients.filter((c) => !c.email && !c.phone).length
    return { thisMonth, companies, noContact }
  }, [clients])

  const columns = [
    {
      key: 'name',
      header: 'Cliente',
      sortable: true,
      render: (c) => (
        <div className="flex items-center gap-3">
          <Avatar name={c.company || c.name} />
          <div className="min-w-0">
            <p className="font-bold text-navy">{c.name}</p>
            <p className="truncate text-xs text-ink-400">{c.company || 'Sin empresa'}</p>
          </div>
        </div>
      ),
    },
    {
      key: 'email',
      header: 'Contacto',
      render: (c) => (
        <div>
          <p className="font-medium text-ink-600">{c.email || '—'}</p>
          <p className="text-xs text-ink-400">{c.phone || 'Sin teléfono'}</p>
        </div>
      ),
    },
    {
      key: 'address',
      header: 'Dirección',
      render: (c) => <span className="block max-w-[16rem] truncate text-ink-500">{c.address || '—'}</span>,
    },
    { key: 'created_at', header: 'Registrado', sortable: true, render: (c) => <span className="text-ink-500">{formatDate(c.created_at)}</span> },
    {
      key: 'actions',
      header: '',
      align: 'right',
      render: (c) => (
        <RowActions onEdit={() => setEditing(c)} onDelete={() => setDeleting(c)}>
          <IconAction icon={Eye} label="Ver ficha del cliente" onClick={() => setViewing(c)} />
        </RowActions>
      ),
    },
  ]

  const handleSave = async (values) => {
    const saved = values.id ? await updateClient(values.id, values) : await createClient(values)
    setData((list) => (values.id ? list.map((c) => (c.id === saved.id ? saved : c)) : [saved, ...(list ?? [])]))
    setEditing(null)
    notify({ title: values.id ? 'Cliente actualizado' : 'Cliente registrado', description: saved.company || saved.name })
  }

  const handleDelete = async () => {
    setRemoving(true)
    try {
      await deleteClient(deleting.id)
      setData((list) => list.filter((c) => c.id !== deleting.id))
      notify({ title: 'Cliente eliminado', description: deleting.company || deleting.name })
      setDeleting(null)
    } catch (err) {
      notify({ variant: 'error', title: 'No se pudo eliminar', description: err.message })
    } finally {
      setRemoving(false)
    }
  }

  return (
    <div className="flex flex-col gap-10">
      <MiniStats
        items={[
          { label: 'Total de clientes', value: loading ? '…' : clients.length, icon: Users },
          { label: 'Nuevos este mes', value: loading ? '…' : stats.thisMonth, icon: UserPlus },
          { label: 'Empresas', value: loading ? '…' : stats.companies, icon: Building2 },
          { label: 'Sin datos de contacto', value: loading ? '…' : stats.noContact, icon: UserX },
        ]}
      />

      <DataTable
        title="Cartera de clientes"
        columns={columns}
        data={clients}
        loading={loading}
        error={error}
        onRetry={reload}
        searchKeys={['name', 'company', 'email']}
        searchPlaceholder="Buscar por nombre o empresa"
        initialQuery={location.state?.q ?? ''}
        key={location.key}
        onRowClick={setViewing}
        empty={
          <EmptyState
            icon={Users}
            title="Aún no tienes clientes"
            description="Registra tu primer cliente para poder crearle cotizaciones."
          />
        }
        actions={
          <Button icon={Plus} onClick={() => setEditing(EMPTY)}>
            Nuevo cliente
          </Button>
        }
      />

      {editing && (
        <ClientForm initial={editing} existing={clients} onClose={() => setEditing(null)} onSave={handleSave} />
      )}

      {viewing && (
        <ClientDetail
          client={viewing}
          onClose={() => setViewing(null)}
          onEdit={() => {
            setEditing(viewing)
            setViewing(null)
          }}
        />
      )}

      <ConfirmDialog
        open={!!deleting}
        loading={removing}
        onClose={() => setDeleting(null)}
        title="¿Eliminar cliente?"
        description={`Se eliminará "${deleting?.company || deleting?.name}". Si tiene cotizaciones o facturas no se podrá eliminar, para conservar el historial.`}
        onConfirm={handleDelete}
      />
    </div>
  )
}

/* ───────────── Formulario ───────────── */

function ClientForm({ initial, existing, onClose, onSave }) {
  const [form, setForm] = useState(() => {
    const base = { ...EMPTY, ...initial }
    return Object.fromEntries(Object.entries(base).map(([k, v]) => [k, v ?? '']))
  })
  const [errors, setErrors] = useState({})
  const [saving, setSaving] = useState(false)
  const [serverError, setServerError] = useState('')
  const isEdit = !!initial.id

  const set = (key) => (e) => {
    setForm((f) => ({ ...f, [key]: e.target.value }))
    if (errors[key]) setErrors((er) => ({ ...er, [key]: undefined }))
  }

  const validate = () => {
    const er = {}
    const others = existing.filter((c) => c.id !== form.id)
    if (!form.name.trim()) er.name = 'Escribe el nombre de la persona de contacto'
    else if (form.name.trim().length > 120) er.name = 'Máximo 120 caracteres'
    if (form.email.trim() && !EMAIL_RE.test(form.email.trim())) er.email = 'Correo con formato nombre@empresa.com'
    else if (form.email.trim() && others.some((c) => norm(c.email) === norm(form.email)))
      er.email = 'Ya existe un cliente con ese correo'
    if (form.phone.trim() && !PHONE_RE.test(form.phone.trim())) er.phone = 'Solo números, espacios, +, - y paréntesis'
    if (!er.name && others.some((c) => norm(c.name) === norm(form.name) && norm(c.company) === norm(form.company)))
      er.name = 'Ya existe un cliente con ese nombre en la misma empresa'
    setErrors(er)
    return Object.keys(er).length === 0
  }

  const submit = async (e) => {
    e.preventDefault()
    setServerError('')
    if (!validate()) return
    setSaving(true)
    try {
      await onSave(form)
    } catch (err) {
      setServerError(err.message)
      setSaving(false)
    }
  }

  return (
    <Modal
      open
      onClose={saving ? undefined : onClose}
      title={isEdit ? 'Editar cliente' : 'Nuevo cliente'}
      subtitle={isEdit ? 'Actualiza los datos del cliente.' : 'Registra un cliente en tu cartera.'}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={saving}>
            Cancelar
          </Button>
          <Button type="submit" form="client-form" loading={saving}>
            {isEdit ? 'Guardar cambios' : 'Registrar cliente'}
          </Button>
        </>
      }
    >
      <form id="client-form" onSubmit={submit} noValidate className="grid gap-5 sm:grid-cols-2">
        <Alert className="sm:col-span-2">{serverError}</Alert>
        <Input label="Nombre de contacto" name="name" required maxLength={120} placeholder="Ej. Laura Méndez" value={form.name} onChange={set('name')} error={errors.name} />
        <Input label="Empresa" name="company" maxLength={160} placeholder="Ej. Grupo Andrómeda" icon={Building2} value={form.company} onChange={set('company')} />
        <Input label="Correo" name="email" type="email" placeholder="contacto@empresa.com" icon={Mail} value={form.email} onChange={set('email')} error={errors.email} />
        <Input label="Teléfono" name="phone" type="tel" placeholder="+1 809 555 0100" icon={Phone} value={form.phone} onChange={set('phone')} error={errors.phone} />
        <Textarea className="sm:col-span-2" label="Dirección" name="address" rows={2} maxLength={300} placeholder="Calle, número, sector, ciudad" value={form.address} onChange={set('address')} />
      </form>
    </Modal>
  )
}

/* ───────────── Ficha del cliente ───────────── */

function ClientDetail({ client, onClose, onEdit }) {
  const { data, loading, error, reload } = useQuery(() => getClientActivity(client.id), [client.id])
  const billed = (data?.invoices ?? []).reduce((a, i) => a + Number(i.total), 0)
  const paid = (data?.invoices ?? []).filter((i) => i.status === 'paid').reduce((a, i) => a + Number(i.total), 0)

  return (
    <Modal
      open
      size="lg"
      onClose={onClose}
      title={client.company || client.name}
      subtitle={`Cliente desde ${formatDate(client.created_at)}`}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>Cerrar</Button>
          <Button onClick={onEdit}>Editar cliente</Button>
        </>
      }
    >
      <div className="grid gap-3 sm:grid-cols-2">
        <Info icon={Users} label="Contacto" value={client.name} />
        <Info icon={Building2} label="Empresa" value={client.company} />
        <Info icon={Mail} label="Correo" value={client.email} />
        <Info icon={Phone} label="Teléfono" value={client.phone} />
        <Info icon={MapPin} label="Dirección" value={client.address} className="sm:col-span-2" />
      </div>

      {loading ? (
        <p className="mt-8 text-sm text-ink-400">Cargando historial…</p>
      ) : error ? (
        <Alert className="mt-8">
          {error}{' '}
          <button className="font-bold underline" onClick={reload}>Reintentar</button>
        </Alert>
      ) : (
        <>
          <div className="mt-8 grid grid-cols-3 gap-3">
            <Figure label="Cotizaciones" value={data.quotations.length} />
            <Figure label="Facturado" value={formatCurrency(billed)} />
            <Figure label="Cobrado" value={formatCurrency(paid)} />
          </div>
          <History
            title="Cotizaciones"
            rows={data.quotations.map((q) => ({ id: q.id, number: q.quotation_number, date: q.date, status: QUOTATION_STATUS[q.status], total: q.total }))}
            empty="Este cliente todavía no tiene cotizaciones."
          />
          <History
            title="Facturas"
            rows={data.invoices.map((i) => ({ id: i.id, number: i.invoice_number, date: i.issue_date, status: INVOICE_STATUS[i.status], total: i.total }))}
            empty="Este cliente todavía no tiene facturas."
          />
        </>
      )}
    </Modal>
  )
}

function Info({ icon: Icon, label, value, className }) {
  return (
    <div className={`flex items-start gap-3 rounded-2xl bg-ink-50 px-4 py-3 ${className ?? ''}`}>
      <Icon size={17} className="mt-0.5 shrink-0 text-ink-400" />
      <div className="min-w-0">
        <p className="text-xs font-semibold text-ink-400">{label}</p>
        <p className="font-semibold break-words text-navy">{value || '—'}</p>
      </div>
    </div>
  )
}

function Figure({ label, value }) {
  return (
    <div className="rounded-2xl bg-pastel-lilac px-4 py-3">
      <p className="tabular truncate text-lg font-extrabold text-navy">{value}</p>
      <p className="text-xs font-semibold text-navy/60">{label}</p>
    </div>
  )
}

function History({ title, rows, empty }) {
  return (
    <section className="mt-6">
      <h3 className="mb-2 font-extrabold text-navy">{title}</h3>
      {rows.length === 0 ? (
        <p className="text-sm text-ink-400">{empty}</p>
      ) : (
        <ul className="divide-y divide-ink-100">
          {rows.map((r) => (
            <li key={r.id} className="flex items-center justify-between gap-3 py-2.5 text-sm">
              <span className="font-bold whitespace-nowrap text-violet-brand">{r.number}</span>
              <span className="hidden text-ink-500 sm:inline">{formatDate(r.date)}</span>
              <Badge status={r.status} />
              <span className="tabular font-bold whitespace-nowrap text-navy">{formatCurrency(r.total)}</span>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
