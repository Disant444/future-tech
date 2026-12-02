import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { CircleCheck, Clock, Eye, FileDown, FileText, Plus, Receipt, Trash2, TrendingUp } from 'lucide-react'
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
  PdfViewer,
  PillSelect,
  RowActions,
  Select,
  Textarea,
} from '../components/ui'
import { useToast } from '../context/ToastContext'
import { useSettings } from '../context/SettingsContext'
import useQuery from '../hooks/useQuery'
import usePdf from '../hooks/usePdf'
import { listClientOptions } from '../api/clients'
import { listServices } from '../api/services'
import {
  createInvoiceFromQuotation,
  deleteQuotation,
  getQuotation,
  listQuotations,
  saveQuotation,
  updateQuotationStatus,
} from '../api/quotations'
import { QUOTATION_STATUS, toOptions } from '../lib/constants'
import { addDaysISO, computeTotals, formatCurrency, formatDate, todayISO } from '../utils/format'

const CUSTOM = '__custom__'
const newLine = () => ({ key: crypto.randomUUID(), service_id: '', description: '', quantity: '1', unit_price: '' })

export default function Quotes() {
  const { notify } = useToast()
  const navigate = useNavigate()
  const pdf = usePdf()
  const { data, loading, error, reload } = useQuery(listQuotations)
  const quotes = useMemo(
    () =>
      (data ?? []).map((q) => ({
        ...q,
        clientName: q.client?.company || q.client?.name || '—',
        statusLabel: QUOTATION_STATUS[q.status],
      })),
    [data],
  )
  const [editingId, setEditingId] = useState(null) // 'new' | uuid | null
  const [viewingId, setViewingId] = useState(null)
  const [deleting, setDeleting] = useState(null)
  const [invoicing, setInvoicing] = useState(null)
  const [busy, setBusy] = useState(false)

  const sum = (statuses) => quotes.filter((q) => statuses.includes(q.status)).reduce((a, q) => a + q.total, 0)
  const decided = quotes.filter((q) => ['accepted', 'rejected'].includes(q.status)).length
  const acceptance = decided ? Math.round((quotes.filter((q) => q.status === 'accepted').length / decided) * 100) : 0

  const columns = [
    { key: 'quotation_number', header: 'Folio', sortable: true, render: (q) => <span className="font-bold whitespace-nowrap text-violet-brand">{q.quotation_number}</span> },
    {
      key: 'clientName',
      header: 'Cliente',
      sortable: true,
      render: (q) => (
        <div className="flex items-center gap-3">
          <Avatar name={q.clientName} size="sm" />
          <span className="font-semibold text-navy">{q.clientName}</span>
        </div>
      ),
    },
    { key: 'date', header: 'Fecha', sortable: true, render: (q) => <span className="text-ink-500">{formatDate(q.date)}</span> },
    { key: 'expiration_date', header: 'Válida hasta', render: (q) => <span className="text-ink-500">{formatDate(q.expiration_date)}</span> },
    {
      key: 'statusLabel',
      header: 'Estado',
      render: (q) => (
        <div className="flex items-center gap-2">
          <Badge status={q.statusLabel} />
          {q.invoice && <Badge tone="violet">Facturada</Badge>}
        </div>
      ),
    },
    { key: 'total', header: 'Total', sortable: true, align: 'right', render: (q) => <span className="tabular font-bold">{formatCurrency(q.total)}</span> },
    {
      key: 'actions',
      header: '',
      align: 'right',
      render: (q) => (
        <RowActions
          onEdit={q.invoice ? undefined : () => setEditingId(q.id)}
          onDelete={q.invoice ? undefined : () => setDeleting(q)}
        >
          <IconAction icon={Eye} label="Ver cotización" onClick={() => setViewingId(q.id)} />
          <IconAction icon={FileDown} label="Descargar PDF" onClick={() => pdf.download('quotation', q.id)} />
          {q.status === 'accepted' && !q.invoice && (
            <IconAction icon={Receipt} label="Generar factura" onClick={() => setInvoicing(q)} />
          )}
        </RowActions>
      ),
    },
  ]

  const handleDelete = async () => {
    setBusy(true)
    try {
      await deleteQuotation(deleting.id)
      notify({ title: 'Cotización eliminada', description: deleting.quotation_number })
      setDeleting(null)
      reload({ silent: true })
    } catch (err) {
      notify({ variant: 'error', title: 'No se pudo eliminar', description: err.message })
    } finally {
      setBusy(false)
    }
  }

  const handleInvoice = async () => {
    setBusy(true)
    try {
      const invoice = await createInvoiceFromQuotation(invoicing.id)
      notify({ title: 'Factura generada', description: `${invoice.invoice_number} desde ${invoicing.quotation_number}` })
      setInvoicing(null)
      setViewingId(null)
      reload({ silent: true })
    } catch (err) {
      notify({ variant: 'error', title: 'No se pudo generar la factura', description: err.message })
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="flex flex-col gap-10">
      <MiniStats
        items={[
          { label: 'Cotizaciones', value: loading ? '…' : quotes.length, icon: FileText },
          { label: 'Esperando respuesta', value: loading ? '…' : formatCurrency(sum(['pending', 'sent'])), icon: Clock },
          { label: 'Aceptadas', value: loading ? '…' : formatCurrency(sum(['accepted'])), icon: CircleCheck },
          { label: 'Tasa de aceptación', value: loading ? '…' : decided ? `${acceptance}%` : '—', icon: TrendingUp },
        ]}
      />

      <DataTable
        title="Todas las cotizaciones"
        columns={columns}
        data={quotes}
        loading={loading}
        error={error}
        onRetry={reload}
        searchKeys={['quotation_number', 'clientName']}
        searchPlaceholder="Buscar por folio o cliente"
        filters={[{ key: 'statusLabel', label: 'Estado', options: Object.values(QUOTATION_STATUS) }]}
        onRowClick={(q) => setViewingId(q.id)}
        empty={<EmptyState icon={FileText} title="Aún no hay cotizaciones" description="Crea tu primera cotización para un cliente." />}
        actions={
          <Button icon={Plus} onClick={() => setEditingId('new')}>
            Nueva cotización
          </Button>
        }
      />

      {editingId && (
        <QuoteForm
          id={editingId === 'new' ? null : editingId}
          onClose={() => setEditingId(null)}
          onGoToClients={() => navigate('/clientes')}
          onSaved={(saved, isNew) => {
            setEditingId(null)
            notify({
              title: isNew ? 'Cotización creada' : 'Cotización actualizada',
              description: `${saved.quotation_number} · ${formatCurrency(saved.total)}`,
            })
            reload({ silent: true })
          }}
        />
      )}

      {viewingId && (
        <QuotePreview
          id={viewingId}
          onClose={() => setViewingId(null)}
          onEdit={() => {
            setEditingId(viewingId)
            setViewingId(null)
          }}
          onInvoice={(q) => setInvoicing(q)}
          onStatusChanged={() => reload({ silent: true })}
          pdf={pdf}
        />
      )}

      <PdfViewer viewer={pdf.viewer} onClose={pdf.closeViewer} />

      <ConfirmDialog
        open={!!deleting}
        loading={busy}
        onClose={() => setDeleting(null)}
        title="¿Eliminar cotización?"
        description={`La cotización ${deleting?.quotation_number} y sus líneas se eliminarán de forma permanente.`}
        onConfirm={handleDelete}
      />

      <ConfirmDialog
        open={!!invoicing}
        loading={busy}
        onClose={() => setInvoicing(null)}
        title="¿Generar factura?"
        description={`Se emitirá una factura por ${formatCurrency(invoicing?.total)} a partir de ${invoicing?.quotation_number}. Después la cotización ya no se podrá modificar.`}
        confirmLabel="Generar factura"
        icon={Receipt}
        variant="primary"
        onConfirm={handleInvoice}
      />
    </div>
  )
}

/* ───────────── Formulario con líneas de servicio ───────────── */

function QuoteForm({ id, onClose, onSaved, onGoToClients }) {
  const { settings } = useSettings()
  const isEdit = !!id

  const { data: ref, loading, error, reload } = useQuery(async () => {
    const [clients, services, quote] = await Promise.all([
      listClientOptions(),
      listServices(),
      id ? getQuotation(id) : Promise.resolve(null),
    ])
    return { clients, services, quote }
  }, [id])

  if (loading || error) {
    return (
      <Modal open size="lg" onClose={onClose} title={isEdit ? 'Editar cotización' : 'Nueva cotización'}>
        {loading ? (
          <p className="py-10 text-center text-sm text-ink-400">Cargando datos…</p>
        ) : (
          <>
            <Alert>{error}</Alert>
            <Button variant="secondary" size="sm" className="mt-4" onClick={reload}>Reintentar</Button>
          </>
        )}
      </Modal>
    )
  }

  return (
    <QuoteFormBody
      refData={ref}
      taxRate={ref.quote?.tax_rate ?? settings.tax_rate}
      validityDays={settings.quote_validity_days}
      onClose={onClose}
      onSaved={onSaved}
      onGoToClients={onGoToClients}
    />
  )
}

function QuoteFormBody({ refData, taxRate, validityDays, onClose, onSaved, onGoToClients }) {
  const { clients, services, quote } = refData
  const isEdit = !!quote
  const usable = services.filter((s) => s.is_active || quote?.items.some((it) => it.service_id === s.id))

  const [form, setForm] = useState(() =>
    quote
      ? {
          id: quote.id,
          client_id: quote.client?.id ?? '',
          date: quote.date,
          expiration_date: quote.expiration_date ?? '',
          status: quote.status,
          notes: quote.notes ?? '',
          items: quote.items.map((it) => ({
            key: it.id,
            service_id: it.service_id ?? CUSTOM,
            description: it.description,
            quantity: String(it.quantity),
            unit_price: String(it.unit_price),
          })),
        }
      : {
          client_id: '',
          date: todayISO(),
          expiration_date: addDaysISO(validityDays),
          status: 'pending',
          notes: '',
          items: [newLine()],
        },
  )
  const [errors, setErrors] = useState({})
  const [saving, setSaving] = useState(false)
  const [serverError, setServerError] = useState('')
  const totals = computeTotals(form.items, taxRate)

  const set = (key) => (e) => {
    const value = e.target.value
    setForm((f) => ({
      ...f,
      [key]: value,
      // En una cotización nueva, la vigencia sigue a la fecha.
      ...(key === 'date' && !isEdit && value ? { expiration_date: addDaysISO(validityDays, value) } : {}),
    }))
    setErrors((er) => ({ ...er, [key]: undefined }))
  }

  const setItem = (key, patch) => {
    setForm((f) => ({ ...f, items: f.items.map((it) => (it.key === key ? { ...it, ...patch } : it)) }))
    setErrors((er) => ({ ...er, items: undefined, [`item-${key}`]: undefined }))
  }

  const pickService = (key, serviceId) => {
    const s = services.find((x) => x.id === serviceId)
    setItem(key, s ? { service_id: serviceId, description: s.name, unit_price: String(s.base_price) } : { service_id: serviceId })
  }

  const validate = () => {
    const er = {}
    if (!form.client_id) er.client_id = 'Elige un cliente'
    if (!form.date) er.date = 'Elige la fecha'
    if (form.expiration_date && form.date && form.expiration_date < form.date) er.expiration_date = 'Debe ser igual o posterior a la fecha'
    if (form.items.length === 0) er.items = 'Agrega al menos un servicio'
    form.items.forEach((it) => {
      const qty = Number(it.quantity)
      const price = Number(it.unit_price)
      const k = `item-${it.key}`
      if (!it.service_id) er[k] = 'Elige un servicio o “Concepto personalizado”'
      else if (!it.description.trim()) er[k] = 'Escribe la descripción'
      else if (!(qty > 0)) er[k] = 'La cantidad debe ser mayor que 0'
      else if (it.unit_price === '' || !(price >= 0)) er[k] = 'Escribe un precio válido'
    })
    setErrors(er)
    return Object.keys(er).length === 0
  }

  const submit = async (e) => {
    e.preventDefault()
    setServerError('')
    if (!validate()) return
    setSaving(true)
    try {
      const saved = await saveQuotation(
        form,
        form.items.map((it) => ({ ...it, service_id: it.service_id === CUSTOM ? null : it.service_id })),
      )
      onSaved(saved, !isEdit)
    } catch (err) {
      setServerError(err.message)
      setSaving(false)
    }
  }

  const serviceOptions = [
    ...usable.map((s) => ({ value: s.id, label: s.is_active ? s.name : `${s.name} (inactivo)` })),
    { value: CUSTOM, label: 'Concepto personalizado' },
  ]

  return (
    <Modal
      open
      size="lg"
      onClose={saving ? undefined : onClose}
      title={isEdit ? `Editar ${quote.quotation_number}` : 'Nueva cotización'}
      subtitle="Elige el cliente y agrega los servicios a cotizar."
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={saving}>Cancelar</Button>
          <Button type="submit" form="quote-form" loading={saving} disabled={clients.length === 0}>
            {isEdit ? 'Guardar cambios' : 'Crear cotización'}
          </Button>
        </>
      }
    >
      <form id="quote-form" onSubmit={submit} noValidate className="flex flex-col gap-6">
        <Alert>{serverError}</Alert>
        {clients.length === 0 && (
          <Alert>
            Primero registra un cliente.{' '}
            <button type="button" className="font-bold underline" onClick={onGoToClients}>Ir a Clientes</button>
          </Alert>
        )}

        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          <Select
            className="sm:col-span-2"
            label="Cliente"
            name="client_id"
            required
            placeholder="Elige un cliente"
            options={clients.map((c) => ({ value: c.id, label: c.company ? `${c.company} · ${c.name}` : c.name }))}
            value={form.client_id}
            onChange={set('client_id')}
            error={errors.client_id}
          />
          <Input label="Folio" name="number" value={isEdit ? quote.quotation_number : 'Se asigna al guardar'} disabled />
          <Select label="Estado" name="status" options={toOptions(QUOTATION_STATUS)} value={form.status} onChange={set('status')} />
          <Input label="Fecha" name="date" type="date" value={form.date} onChange={set('date')} error={errors.date} />
          <Input label="Válida hasta" name="expiration_date" type="date" min={form.date} value={form.expiration_date} onChange={set('expiration_date')} error={errors.expiration_date} />
        </div>

        {/* Líneas */}
        <div>
          <div className="mb-3 flex items-center justify-between">
            <p className="text-[13px] font-bold text-navy">Servicios</p>
            <Button type="button" variant="soft" size="sm" icon={Plus} onClick={() => setForm((f) => ({ ...f, items: [...f.items, newLine()] }))}>
              Agregar línea
            </Button>
          </div>
          <div className="mb-2 hidden grid-cols-[1.1fr_1.3fr_80px_120px_110px_40px] gap-3 px-3 text-xs font-semibold text-ink-400 lg:grid">
            <span>Servicio</span>
            <span>Descripción</span>
            <span>Cantidad</span>
            <span>Precio</span>
            <span className="text-right">Importe</span>
            <span />
          </div>
          <div className="flex flex-col gap-3">
            {form.items.map((it) => (
              <div key={it.key} className="rounded-3xl bg-ink-50 p-3">
                <div className="grid grid-cols-2 gap-3 lg:grid-cols-[1.1fr_1.3fr_80px_120px_110px_40px] lg:items-center">
                  <Select
                    className="col-span-2 lg:col-span-1"
                    name={`svc-${it.key}`}
                    aria-label="Servicio"
                    placeholder="Elige un servicio"
                    options={serviceOptions}
                    value={it.service_id}
                    onChange={(e) => pickService(it.key, e.target.value)}
                  />
                  <Input className="col-span-2 lg:col-span-1" name={`desc-${it.key}`} aria-label="Descripción" placeholder="Descripción" maxLength={300} value={it.description} onChange={(e) => setItem(it.key, { description: e.target.value })} />
                  <Input name={`qty-${it.key}`} type="number" inputMode="decimal" min="0.01" step="0.01" aria-label="Cantidad" value={it.quantity} onChange={(e) => setItem(it.key, { quantity: e.target.value })} />
                  <Input name={`price-${it.key}`} type="number" inputMode="decimal" min="0" step="0.01" aria-label="Precio unitario" placeholder="0.00" value={it.unit_price} onChange={(e) => setItem(it.key, { unit_price: e.target.value })} />
                  <p className="tabular self-center text-sm font-bold text-navy lg:text-right">
                    {formatCurrency(Number(it.quantity || 0) * Number(it.unit_price || 0))}
                  </p>
                  <button
                    type="button"
                    disabled={form.items.length === 1}
                    onClick={() => setForm((f) => ({ ...f, items: f.items.filter((x) => x.key !== it.key) }))}
                    className="grid size-10 place-items-center justify-self-end rounded-full text-ink-400 transition-colors hover:bg-[#fde6e9] hover:text-down disabled:opacity-30"
                    aria-label="Quitar línea"
                  >
                    <Trash2 size={17} />
                  </button>
                </div>
                {errors[`item-${it.key}`] && <p className="mt-2 px-1 text-xs font-semibold text-down">{errors[`item-${it.key}`]}</p>}
              </div>
            ))}
          </div>
          {errors.items && <p className="mt-2 text-xs font-semibold text-down">{errors.items}</p>}
        </div>

        <div className="grid gap-5 sm:grid-cols-2">
          <Textarea label="Notas para el cliente" name="notes" rows={4} maxLength={1000} placeholder="Condiciones, tiempos de entrega…" value={form.notes} onChange={set('notes')} />
          <Totals totals={totals} taxRate={taxRate} />
        </div>
      </form>
    </Modal>
  )
}

export function Totals({ totals, taxRate }) {
  return (
    <div className="flex flex-col gap-2.5 self-end rounded-3xl bg-navy p-5 text-sm text-white">
      <Row label="Subtotal" value={formatCurrency(totals.subtotal)} />
      <Row label={`ITBIS (${Number(taxRate)} %)`} value={formatCurrency(totals.tax)} />
      <div className="mt-1 flex items-center justify-between border-t border-white/10 pt-3">
        <span className="font-semibold text-white/70">Total</span>
        <span className="tabular text-xl font-extrabold">{formatCurrency(totals.total)}</span>
      </div>
    </div>
  )
}

const Row = ({ label, value }) => (
  <div className="flex items-center justify-between">
    <span className="text-white/60">{label}</span>
    <span className="tabular font-semibold">{value}</span>
  </div>
)

/* ───────────── Vista previa tipo documento ───────────── */

function QuotePreview({ id, onClose, onEdit, onInvoice, onStatusChanged, pdf }) {
  const { notify } = useToast()
  const { data: quote, loading, error, reload, setData } = useQuery(() => getQuotation(id), [id])
  const [changing, setChanging] = useState(false)

  const changeStatus = async (status) => {
    setChanging(true)
    try {
      await updateQuotationStatus(id, status)
      setData((q) => ({ ...q, status }))
      notify({ title: `Cotización marcada como ${QUOTATION_STATUS[status].toLowerCase()}`, description: quote.quotation_number })
      onStatusChanged()
    } catch (err) {
      notify({ variant: 'error', title: 'No se pudo cambiar el estado', description: err.message })
    } finally {
      setChanging(false)
    }
  }

  return (
    <Modal
      open
      size="lg"
      onClose={onClose}
      title={quote?.quotation_number ?? 'Cotización'}
      subtitle={quote ? `Emitida el ${formatDate(quote.date)}` : ''}
      footer={
        quote && (
          <>
            <Button variant="secondary" icon={FileText} loading={pdf.isBusy('quotation', id, 'view')} disabled={pdf.anyBusy} onClick={() => pdf.view('quotation', id)}>
              Ver PDF
            </Button>
            <Button variant="secondary" icon={FileDown} loading={pdf.isBusy('quotation', id, 'download')} disabled={pdf.anyBusy} onClick={() => pdf.download('quotation', id)}>
              Descargar PDF
            </Button>
            {!quote.invoice && <Button variant="secondary" onClick={onEdit}>Editar</Button>}
            {quote.status === 'accepted' && !quote.invoice && (
              <Button icon={Receipt} onClick={() => onInvoice(quote)}>Generar factura</Button>
            )}
          </>
        )
      }
    >
      {loading ? (
        <p className="py-10 text-center text-sm text-ink-400">Cargando cotización…</p>
      ) : error ? (
        <>
          <Alert>{error}</Alert>
          <Button variant="secondary" size="sm" className="mt-4" onClick={reload}>Reintentar</Button>
        </>
      ) : (
        <div className="rounded-3xl border border-ink-100 bg-white p-6">
          <div className="flex flex-col justify-between gap-4 sm:flex-row">
            <div>
              <p className="text-xs font-bold text-ink-400">Para</p>
              <p className="mt-1 font-extrabold text-navy">{quote.client?.company || quote.client?.name}</p>
              {quote.client?.company && <p className="text-sm text-ink-500">{quote.client.name}</p>}
              <p className="text-sm text-ink-500">{quote.client?.email}</p>
              <p className="text-sm text-ink-500">{quote.client?.phone}</p>
            </div>
            <div className="flex flex-col gap-2 sm:items-end">
              {quote.invoice ? (
                <div className="flex flex-wrap gap-2">
                  <Badge status={QUOTATION_STATUS[quote.status]} />
                  <Badge tone="violet">Facturada · {quote.invoice.invoice_number}</Badge>
                </div>
              ) : (
                <PillSelect
                  ariaLabel="Estado de la cotización"
                  value={quote.status}
                  options={toOptions(QUOTATION_STATUS)}
                  onChange={(v) => !changing && v !== quote.status && changeStatus(v)}
                />
              )}
              <p className="text-sm text-ink-500">Válida hasta {formatDate(quote.expiration_date)}</p>
            </div>
          </div>

          <div className="scroll-soft mt-6 overflow-x-auto">
            <table className="w-full min-w-[460px] text-sm">
              <thead>
                <tr className="border-b border-ink-100 text-xs text-ink-400">
                  <th className="py-2 text-left font-semibold">Descripción</th>
                  <th className="py-2 text-right font-semibold">Cant.</th>
                  <th className="py-2 text-right font-semibold">Precio</th>
                  <th className="py-2 text-right font-semibold">Importe</th>
                </tr>
              </thead>
              <tbody>
                {quote.items.map((it) => (
                  <tr key={it.id} className="border-b border-ink-100/70">
                    <td className="py-3 font-semibold text-navy">{it.description}</td>
                    <td className="tabular py-3 text-right text-ink-500">{it.quantity}</td>
                    <td className="tabular py-3 text-right text-ink-500">{formatCurrency(it.unit_price)}</td>
                    <td className="tabular py-3 text-right font-bold">{formatCurrency(it.subtotal)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="mt-5 flex flex-col justify-between gap-5 sm:flex-row">
            <p className="max-w-xs text-sm whitespace-pre-line text-ink-400">{quote.notes || 'Sin notas adicionales.'}</p>
            <div className="sm:w-72">
              <Totals totals={quote} taxRate={quote.tax_rate} />
            </div>
          </div>
        </div>
      )}
    </Modal>
  )
}
