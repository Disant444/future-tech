import { useMemo, useState } from 'react'
import {
  Bot,
  Briefcase,
  Cloud,
  Code,
  EllipsisVertical,
  Layers,
  LayoutGrid,
  Lightbulb,
  List,
  Palette,
  Plus,
  RotateCw,
  Search,
  ShieldCheck,
  Smartphone,
  Workflow,
  Wrench,
} from 'lucide-react'
import {
  Alert,
  Badge,
  Button,
  Card,
  ConfirmDialog,
  DataTable,
  EmptyState,
  Input,
  Modal,
  RowActions,
  SectionHeader,
  Select,
  Textarea,
} from '../components/ui'
import { useToast } from '../context/ToastContext'
import useQuery from '../hooks/useQuery'
import { createService, deleteService, listServices, updateService } from '../api/services'
import { SERVICE_CATEGORIES, SERVICE_UNITS } from '../lib/constants'
import { cn, formatCurrency } from '../utils/format'

/** Cada categoría tiene su ícono y su tono pastel. */
export const CATEGORY_META = {
  'Desarrollo web': { icon: Code, tone: 'lilac' },
  'Aplicaciones móviles': { icon: Smartphone, tone: 'sky' },
  'Automatización de procesos': { icon: Workflow, tone: 'peri' },
  'Chatbots con IA': { icon: Bot, tone: 'orchid' },
  'Soporte técnico': { icon: Wrench, tone: 'peri' },
  'Consultoría tecnológica': { icon: Lightbulb, tone: 'sky' },
  'Cloud e infraestructura': { icon: Cloud, tone: 'sky' },
  Ciberseguridad: { icon: ShieldCheck, tone: 'orchid' },
  'Diseño UI/UX': { icon: Palette, tone: 'lilac' },
}
const FALLBACK_META = { icon: Layers, tone: 'lilac' }

const EMPTY = { name: '', category: '', unit: 'Proyecto', base_price: '', description: '', is_active: true }
const norm = (v) => (v ?? '').trim().replace(/\s+/g, ' ').toLowerCase()

export default function Services() {
  const { notify } = useToast()
  const { data, loading, error, reload, setData } = useQuery(listServices)
  const items = useMemo(() => data ?? [], [data])
  const [view, setView] = useState('grid')
  const [category, setCategory] = useState('Todos')
  const [query, setQuery] = useState('')
  const [editing, setEditing] = useState(null)
  const [deleting, setDeleting] = useState(null)
  const [removing, setRemoving] = useState(false)

  const categories = useMemo(
    () => [...new Set([...SERVICE_CATEGORIES, ...items.map((s) => s.category).filter(Boolean)])],
    [items],
  )
  const rows = useMemo(() => items.map((s) => ({ ...s, status: s.is_active ? 'Activo' : 'Inactivo' })), [items])
  const byCategory = useMemo(
    () => (category === 'Todos' ? rows : rows.filter((s) => s.category === category)),
    [rows, category],
  )
  const visible = useMemo(() => {
    const q = norm(query)
    return byCategory.filter((s) => !q || norm(s.name).includes(q) || norm(s.description).includes(q))
  }, [byCategory, query])

  const handleSave = async (values) => {
    const saved = values.id ? await updateService(values.id, values) : await createService(values)
    setData((list) =>
      (values.id ? list.map((s) => (s.id === saved.id ? saved : s)) : [...(list ?? []), saved]).sort((a, b) =>
        a.name.localeCompare(b.name, 'es'),
      ),
    )
    setEditing(null)
    notify({ title: values.id ? 'Servicio actualizado' : 'Servicio creado', description: saved.name })
  }

  const handleDelete = async () => {
    setRemoving(true)
    try {
      await deleteService(deleting.id)
      setData((list) => list.filter((s) => s.id !== deleting.id))
      notify({ title: 'Servicio eliminado', description: deleting.name })
      setDeleting(null)
    } catch (err) {
      notify({ variant: 'error', title: 'No se pudo eliminar', description: err.message })
    } finally {
      setRemoving(false)
    }
  }

  const columns = [
    {
      key: 'name',
      header: 'Servicio',
      sortable: true,
      render: (s) => (
        <div className="flex items-center gap-3">
          <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-navy text-white">
            <CategoryGlyph category={s.category} size={18} />
          </span>
          <div>
            <p className="font-bold text-navy">{s.name}</p>
            <p className="max-w-xs truncate text-xs text-ink-400">{s.description || 'Sin descripción'}</p>
          </div>
        </div>
      ),
    },
    { key: 'category', header: 'Categoría', sortable: true, render: (s) => <span className="font-semibold text-ink-600">{s.category || '—'}</span> },
    { key: 'unit', header: 'Unidad', render: (s) => <span className="text-ink-500">{s.unit}</span> },
    { key: 'status', header: 'Estado', render: (s) => <Badge status={s.status} /> },
    { key: 'base_price', header: 'Precio base', sortable: true, align: 'right', render: (s) => <span className="tabular font-bold">{formatCurrency(s.base_price)}</span> },
    { key: 'actions', header: '', align: 'right', render: (s) => <RowActions onEdit={() => setEditing(s)} onDelete={() => setDeleting(s)} /> },
  ]

  const emptyCatalog = (
    <EmptyState
      icon={Briefcase}
      title="Tu catálogo está vacío"
      description="Crea servicios como Desarrollo web o Chatbots con IA para usarlos en tus cotizaciones."
    />
  )

  return (
    <div className="flex flex-col gap-6">
      <SectionHeader
        title="Catálogo"
        description={
          loading ? 'Cargando servicios…' : `${items.filter((s) => s.is_active).length} servicios disponibles para cotizar`
        }
        action={
          <>
            <div className="flex rounded-full bg-ink-100 p-1" role="group" aria-label="Tipo de vista">
              {[
                ['grid', LayoutGrid, 'Vista de tarjetas'],
                ['table', List, 'Vista de tabla'],
              ].map(([v, Icon, label]) => (
                <button
                  key={v}
                  onClick={() => setView(v)}
                  aria-label={label}
                  aria-pressed={view === v}
                  className={cn(
                    'grid size-9 place-items-center rounded-full transition-colors',
                    view === v ? 'bg-navy text-white' : 'text-ink-500 hover:text-navy',
                  )}
                >
                  <Icon size={16} />
                </button>
              ))}
            </div>
            <Button icon={Plus} onClick={() => setEditing(EMPTY)}>
              Nuevo servicio
            </Button>
          </>
        }
      />

      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="scroll-soft -mx-5 flex gap-2 overflow-x-auto px-5 pb-1 sm:mx-0 sm:px-0 lg:pb-0" role="tablist" aria-label="Categorías">
          {['Todos', ...categories].map((c) => (
            <button
              key={c}
              role="tab"
              aria-selected={category === c}
              onClick={() => setCategory(c)}
              className={cn(
                'h-9 shrink-0 rounded-full border px-4 text-[13px] font-bold transition-colors',
                category === c ? 'border-navy bg-navy text-white' : 'border-ink-200 text-navy hover:border-navy',
              )}
            >
              {c}
            </button>
          ))}
        </div>
        {view === 'grid' && (
          <div className="relative w-full shrink-0 lg:w-64">
            <Search size={16} className="pointer-events-none absolute top-1/2 left-4 -translate-y-1/2 text-ink-400" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Buscar servicio"
              aria-label="Buscar servicio"
              className="h-10 w-full rounded-full border border-transparent bg-ink-50 pl-10 text-sm font-medium placeholder:font-normal placeholder:text-ink-400 hover:border-ink-200 focus:border-navy focus:bg-white focus:outline-none"
            />
          </div>
        )}
      </div>

      {view === 'grid' ? (
        loading ? (
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4" aria-busy>
            {Array.from({ length: 6 }, (_, i) => (
              <div key={i} className="h-[214px] animate-pulse rounded-[28px] bg-ink-50" />
            ))}
          </div>
        ) : error ? (
          <div className="flex flex-col items-start gap-3">
            <Alert>{error}</Alert>
            <Button variant="secondary" size="sm" icon={RotateCw} onClick={reload}>Reintentar</Button>
          </div>
        ) : visible.length ? (
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
            {visible.map((s) => (
              <Card
                key={s.id}
                tone={(CATEGORY_META[s.category] ?? FALLBACK_META).tone}
                className={cn('group flex flex-col p-5', !s.is_active && 'opacity-60')}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="tabular text-2xl font-extrabold tracking-tight text-navy">{formatCurrency(s.base_price)}</p>
                    <p className="mt-0.5 text-[13px] font-semibold text-navy/60">por {s.unit.toLowerCase()}</p>
                  </div>
                  <div className="flex shrink-0 items-center">
                    <div className="hidden group-focus-within:block group-hover:block">
                      <RowActions onEdit={() => setEditing(s)} onDelete={() => setDeleting(s)} />
                    </div>
                    <EllipsisVertical size={18} className="mt-1 text-navy/40 group-focus-within:hidden group-hover:hidden" aria-hidden />
                  </div>
                </div>
                <h3 className="mt-6 font-extrabold text-navy">{s.name}</h3>
                <p className="mt-1 mb-6 line-clamp-2 text-sm leading-relaxed text-navy/60">{s.description || 'Sin descripción'}</p>
                <div className="mt-auto flex items-center justify-between gap-3">
                  <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-white text-navy">
                    <CategoryGlyph category={s.category} size={20} />
                  </span>
                  <span className="truncate text-[13px] font-bold text-navy/60">
                    {s.is_active ? s.category || 'Sin categoría' : 'Inactivo'}
                  </span>
                </div>
              </Card>
            ))}
          </div>
        ) : items.length === 0 ? (
          emptyCatalog
        ) : (
          <EmptyState title="Ningún servicio coincide" description="Prueba con otra categoría o cambia la búsqueda." />
        )
      ) : (
        <DataTable
          columns={columns}
          data={byCategory}
          loading={loading}
          error={error}
          onRetry={reload}
          empty={emptyCatalog}
          searchKeys={['name', 'description']}
          searchPlaceholder="Buscar servicio"
          filters={[
            { key: 'unit', label: 'Unidad', options: SERVICE_UNITS },
            { key: 'status', label: 'Estado', options: ['Activo', 'Inactivo'] },
          ]}
        />
      )}

      {editing && (
        <ServiceForm
          initial={editing}
          existing={items}
          categories={categories}
          onClose={() => setEditing(null)}
          onSave={handleSave}
        />
      )}

      <ConfirmDialog
        open={!!deleting}
        loading={removing}
        onClose={() => setDeleting(null)}
        title="¿Eliminar servicio?"
        description={`"${deleting?.name}" dejará de estar disponible. Las cotizaciones que ya lo incluyen conservan su descripción y precio.`}
        onConfirm={handleDelete}
      />
    </div>
  )
}

export function CategoryGlyph({ category, size = 20 }) {
  const Icon = (CATEGORY_META[category] ?? FALLBACK_META).icon
  return <Icon size={size} strokeWidth={2.1} />
}

function ServiceForm({ initial, existing, categories, onClose, onSave }) {
  const [form, setForm] = useState(() => ({
    ...initial,
    description: initial.description ?? '',
    category: initial.category ?? '',
    base_price: initial.base_price === '' ? '' : String(initial.base_price),
    status: initial.is_active === false ? 'Inactivo' : 'Activo',
  }))
  const [errors, setErrors] = useState({})
  const [saving, setSaving] = useState(false)
  const [serverError, setServerError] = useState('')
  const isEdit = !!initial.id

  const set = (key) => (e) => {
    setForm((f) => ({ ...f, [key]: e.target.value }))
    setErrors((er) => ({ ...er, [key]: undefined }))
  }

  const submit = async (e) => {
    e.preventDefault()
    setServerError('')
    const er = {}
    const price = Number(form.base_price)
    if (!form.name.trim()) er.name = 'Escribe el nombre del servicio'
    else if (existing.some((s) => s.id !== form.id && norm(s.name) === norm(form.name)))
      er.name = 'Ya existe un servicio con ese nombre'
    if (!form.category) er.category = 'Elige una categoría'
    if (form.base_price === '' || !Number.isFinite(price)) er.base_price = 'Escribe el precio base'
    else if (price < 0) er.base_price = 'El precio no puede ser negativo'
    else if (price > 99999999) er.base_price = 'El precio es demasiado alto'
    setErrors(er)
    if (Object.keys(er).length) return
    setSaving(true)
    try {
      await onSave({ ...form, base_price: price, is_active: form.status === 'Activo' })
    } catch (err) {
      setServerError(err.message)
      setSaving(false)
    }
  }

  return (
    <Modal
      open
      onClose={saving ? undefined : onClose}
      title={isEdit ? 'Editar servicio' : 'Nuevo servicio'}
      subtitle="Así aparecerá en tus cotizaciones."
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={saving}>Cancelar</Button>
          <Button type="submit" form="service-form" loading={saving}>
            {isEdit ? 'Guardar cambios' : 'Crear servicio'}
          </Button>
        </>
      }
    >
      <form id="service-form" onSubmit={submit} noValidate className="grid gap-5 sm:grid-cols-2">
        <Alert className="sm:col-span-2">{serverError}</Alert>
        <Input className="sm:col-span-2" label="Nombre del servicio" name="name" required maxLength={120} placeholder="Ej. Chatbot con IA para WhatsApp" value={form.name} onChange={set('name')} error={errors.name} />
        <Select label="Categoría" name="category" required placeholder="Elige una categoría" options={categories} value={form.category} onChange={set('category')} error={errors.category} />
        <Select label="Unidad de cobro" name="unit" options={SERVICE_UNITS} value={form.unit} onChange={set('unit')} />
        <Input label="Precio base" name="base_price" type="number" inputMode="decimal" min="0" step="0.01" required placeholder="0.00" value={form.base_price} onChange={set('base_price')} error={errors.base_price} hint="Sin ITBIS. Puedes ajustarlo en cada cotización." />
        <Select label="Estado" name="status" options={['Activo', 'Inactivo']} value={form.status} onChange={set('status')} hint="Los inactivos no aparecen al cotizar." />
        <Textarea className="sm:col-span-2" label="Descripción" name="description" maxLength={500} placeholder="Qué incluye este servicio" value={form.description} onChange={set('description')} />
      </form>
    </Modal>
  )
}
