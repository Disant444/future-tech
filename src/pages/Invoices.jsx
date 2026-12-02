import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { CircleCheck, Clock, Eye, FileDown, FileText, Plus, Receipt, Wallet } from 'lucide-react'
import {
  Alert,
  Avatar,
  Badge,
  Button,
  ConfirmDialog,
  DataTable,
  EmptyState,
  IconAction,
  MiniStats,
  Modal,
  PdfViewer,
  RowActions,
} from '../components/ui'
import { useToast } from '../context/ToastContext'
import useQuery from '../hooks/useQuery'
import usePdf from '../hooks/usePdf'
import { getInvoice, listInvoiceableQuotations, listInvoices, markInvoicePaid } from '../api/invoices'
import { createInvoiceFromQuotation } from '../api/quotations'
import { INVOICE_STATUS } from '../lib/constants'
import { cn, formatCurrency, formatDate, todayISO } from '../utils/format'
import { Totals } from './Quotes'

const isOverdue = (inv) => inv.status === 'pending' && inv.due_date < todayISO()

export default function Invoices() {
  const { notify } = useToast()
  const pdf = usePdf()
  const { data, loading, error, reload, setData } = useQuery(listInvoices)
  const invoices = useMemo(
    () =>
      (data ?? []).map((i) => ({
        ...i,
        clientName: i.client?.company || i.client?.name || '—',
        quotationNumber: i.quotation?.quotation_number ?? '',
        statusLabel: INVOICE_STATUS[i.status],
      })),
    [data],
  )
  const [viewingId, setViewingId] = useState(null)
  const [paying, setPaying] = useState(null)
  const [creating, setCreating] = useState(false)
  const [busy, setBusy] = useState(false)

  const total = (status) => invoices.filter((i) => !status || i.status === status).reduce((a, i) => a + i.total, 0)

  const columns = [
    { key: 'invoice_number', header: 'Factura', sortable: true, render: (i) => <span className="font-bold whitespace-nowrap text-violet-brand">{i.invoice_number}</span> },
    {
      key: 'clientName',
      header: 'Cliente',
      sortable: true,
      render: (i) => (
        <div className="flex items-center gap-3">
          <Avatar name={i.clientName} size="sm" />
          <div>
            <p className="font-semibold text-navy">{i.clientName}</p>
            {i.quotationNumber && <p className="text-xs text-ink-400">Desde {i.quotationNumber}</p>}
          </div>
        </div>
      ),
    },
    { key: 'issue_date', header: 'Emisión', sortable: true, render: (i) => <span className="text-ink-500">{formatDate(i.issue_date)}</span> },
    {
      key: 'due_date',
      header: 'Vencimiento',
      sortable: true,
      render: (i) => <span className={cn(isOverdue(i) ? 'font-bold text-down' : 'text-ink-500')}>{formatDate(i.due_date)}</span>,
    },
    {
      key: 'statusLabel',
      header: 'Estado',
      render: (i) => (
        <div className="flex items-center gap-2">
          <Badge status={i.statusLabel} />
          {isOverdue(i) && <Badge tone="red">Vencida</Badge>}
        </div>
      ),
    },
    { key: 'total', header: 'Total', sortable: true, align: 'right', render: (i) => <span className="tabular font-bold">{formatCurrency(i.total)}</span> },
    {
      key: 'actions',
      header: '',
      align: 'right',
      render: (i) => (
        <RowActions>
          <IconAction icon={Eye} label="Ver factura" onClick={() => setViewingId(i.id)} />
          <IconAction icon={FileDown} label="Descargar PDF" onClick={() => pdf.download('invoice', i.id)} />
          {i.status === 'pending' && <IconAction icon={CircleCheck} label="Marcar como pagada" onClick={() => setPaying(i)} />}
        </RowActions>
      ),
    },
  ]

  const handlePaid = async () => {
    setBusy(true)
    try {
      const updated = await markInvoicePaid(paying.id)
      setData((list) => list.map((i) => (i.id === updated.id ? updated : i)))
      notify({ title: 'Factura marcada como pagada', description: `${updated.invoice_number} · ${formatCurrency(updated.total)}` })
      setPaying(null)
    } catch (err) {
      notify({ variant: 'error', title: 'No se pudo registrar el pago', description: err.message })
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="flex flex-col gap-10">
      <MiniStats
        items={[
          { label: 'Facturas emitidas', value: loading ? '…' : invoices.length, icon: Receipt },
          { label: 'Total facturado', value: loading ? '…' : formatCurrency(total()), icon: FileText },
          { label: 'Cobrado', value: loading ? '…' : formatCurrency(total('paid')), icon: Wallet },
          { label: 'Por cobrar', value: loading ? '…' : formatCurrency(total('pending')), icon: Clock },
        ]}
      />

      <DataTable
        title="Historial de facturas"
        columns={columns}
        data={invoices}
        loading={loading}
        error={error}
        onRetry={reload}
        searchKeys={['invoice_number', 'clientName', 'quotationNumber']}
        searchPlaceholder="Buscar factura, cliente o cotización"
        filters={[{ key: 'statusLabel', label: 'Estado', options: Object.values(INVOICE_STATUS) }]}
        onRowClick={(i) => setViewingId(i.id)}
        empty={
          <EmptyState
            icon={Receipt}
            title="Aún no hay facturas"
            description="Las facturas se generan desde una cotización aceptada."
          />
        }
        actions={
          <Button icon={Plus} onClick={() => setCreating(true)}>
            Nueva factura
          </Button>
        }
      />

      {creating && (
        <NewInvoiceDialog
          onClose={() => setCreating(false)}
          onCreated={(inv) => {
            setCreating(false)
            notify({ title: 'Factura generada', description: `${inv.invoice_number} · ${formatCurrency(inv.total)}` })
            reload({ silent: true })
          }}
        />
      )}

      {viewingId && (
        <InvoicePreview
          id={viewingId}
          onClose={() => setViewingId(null)}
          onPay={(inv) => setPaying(inv)}
          refreshKey={data}
          pdf={pdf}
        />
      )}

      <PdfViewer viewer={pdf.viewer} onClose={pdf.closeViewer} />

      <ConfirmDialog
        open={!!paying}
        loading={busy}
        onClose={() => setPaying(null)}
        title="¿Marcar como pagada?"
        description={`Se registrará el pago de ${paying?.invoice_number} por ${formatCurrency(paying?.total)} con fecha de hoy.`}
        confirmLabel="Marcar como pagada"
        icon={CircleCheck}
        variant="primary"
        onConfirm={handlePaid}
      />
    </div>
  )
}

/* ───────────── Generar factura desde una cotización aceptada ───────────── */

function NewInvoiceDialog({ onClose, onCreated }) {
  const navigate = useNavigate()
  const { data: candidates, loading, error, reload } = useQuery(listInvoiceableQuotations)
  const [selected, setSelected] = useState('')
  const [saving, setSaving] = useState(false)
  const [serverError, setServerError] = useState('')

  const create = async () => {
    if (!selected) return setServerError('Elige la cotización que quieres facturar.')
    setSaving(true)
    setServerError('')
    try {
      onCreated(await createInvoiceFromQuotation(selected))
    } catch (err) {
      setServerError(err.message)
      setSaving(false)
    }
  }

  return (
    <Modal
      open
      onClose={saving ? undefined : onClose}
      title="Nueva factura"
      subtitle="Elige una cotización aceptada. Sus servicios, precios e ITBIS pasan a la factura."
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={saving}>Cancelar</Button>
          <Button onClick={create} loading={saving} disabled={!candidates?.length}>Generar factura</Button>
        </>
      }
    >
      <Alert className="mb-4">{serverError || error}</Alert>
      {loading ? (
        <p className="py-8 text-center text-sm text-ink-400">Buscando cotizaciones aceptadas…</p>
      ) : error ? (
        <Button variant="secondary" size="sm" onClick={reload}>Reintentar</Button>
      ) : candidates.length === 0 ? (
        <div className="rounded-3xl bg-ink-50 p-6 text-center">
          <p className="font-extrabold text-navy">No hay cotizaciones por facturar</p>
          <p className="mt-1 text-sm text-ink-400">Marca una cotización como Aceptada para poder facturarla.</p>
          <Button variant="secondary" size="sm" className="mt-4" onClick={() => navigate('/cotizaciones')}>
            Ir a Cotizaciones
          </Button>
        </div>
      ) : (
        <ul className="flex flex-col gap-2" role="radiogroup" aria-label="Cotizaciones aceptadas">
          {candidates.map((q) => (
            <li key={q.id}>
              <button
                type="button"
                role="radio"
                aria-checked={selected === q.id}
                onClick={() => setSelected(q.id)}
                className={cn(
                  'flex w-full items-center justify-between gap-4 rounded-2xl border px-4 py-3 text-left transition-colors',
                  selected === q.id ? 'border-navy bg-pastel-lilac' : 'border-ink-100 hover:border-ink-300',
                )}
              >
                <div className="min-w-0">
                  <p className="font-bold text-violet-brand">{q.quotation_number}</p>
                  <p className="truncate text-sm text-navy">{q.client?.company || q.client?.name}</p>
                </div>
                <div className="text-right">
                  <p className="tabular font-extrabold text-navy">{formatCurrency(q.total)}</p>
                  <p className="text-xs text-ink-400">{formatDate(q.date)}</p>
                </div>
              </button>
            </li>
          ))}
        </ul>
      )}
    </Modal>
  )
}

/* ───────────── Detalle de factura ───────────── */

function InvoicePreview({ id, onClose, onPay, refreshKey, pdf }) {
  const { data: inv, loading, error, reload } = useQuery(() => getInvoice(id), [id, refreshKey])

  return (
    <Modal
      open
      size="lg"
      onClose={onClose}
      title={inv?.invoice_number ?? 'Factura'}
      subtitle={inv ? `Emitida el ${formatDate(inv.issue_date)}` : ''}
      footer={
        inv && (
          <>
            <Button variant="secondary" icon={FileText} loading={pdf.isBusy('invoice', id, 'view')} disabled={pdf.anyBusy} onClick={() => pdf.view('invoice', id)}>
              Ver PDF
            </Button>
            <Button variant="secondary" icon={FileDown} loading={pdf.isBusy('invoice', id, 'download')} disabled={pdf.anyBusy} onClick={() => pdf.download('invoice', id)}>
              Descargar PDF
            </Button>
            {inv.status === 'pending' && <Button icon={CircleCheck} onClick={() => onPay(inv)}>Marcar como pagada</Button>}
          </>
        )
      }
    >
      {loading ? (
        <p className="py-10 text-center text-sm text-ink-400">Cargando factura…</p>
      ) : error ? (
        <>
          <Alert>{error}</Alert>
          <Button variant="secondary" size="sm" className="mt-4" onClick={reload}>Reintentar</Button>
        </>
      ) : (
        <div className="rounded-3xl border border-ink-100 bg-white p-6">
          <div className="flex flex-col justify-between gap-4 sm:flex-row">
            <div>
              <p className="text-xs font-bold text-ink-400">Facturar a</p>
              <p className="mt-1 font-extrabold text-navy">{inv.client?.company || inv.client?.name}</p>
              {inv.client?.company && <p className="text-sm text-ink-500">{inv.client.name}</p>}
              <p className="text-sm text-ink-500">{inv.client?.email}</p>
              <p className="text-sm text-ink-500">{inv.client?.address}</p>
            </div>
            <div className="flex flex-col gap-1 text-sm sm:items-end">
              <div className="flex gap-2">
                <Badge status={INVOICE_STATUS[inv.status]} />
                {isOverdue(inv) && <Badge tone="red">Vencida</Badge>}
              </div>
              <p className="mt-1 text-ink-500">Vence el {formatDate(inv.due_date)}</p>
              {inv.paid_at && <p className="text-ink-500">Pagada el {formatDate(inv.paid_at)}</p>}
              {inv.quotation && <p className="text-ink-500">Cotización {inv.quotation.quotation_number}</p>}
            </div>
          </div>

          <div className="scroll-soft mt-6 overflow-x-auto">
            <table className="w-full min-w-[460px] text-sm">
              <thead>
                <tr className="border-b border-ink-100 text-xs text-ink-400">
                  <th className="py-2 text-left font-semibold">Concepto</th>
                  <th className="py-2 text-right font-semibold">Cant.</th>
                  <th className="py-2 text-right font-semibold">Precio</th>
                  <th className="py-2 text-right font-semibold">Importe</th>
                </tr>
              </thead>
              <tbody>
                {inv.items.map((it) => (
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

          <div className="mt-5 flex justify-end">
            <div className="w-full sm:w-72">
              <Totals totals={inv} taxRate={inv.tax_rate} />
            </div>
          </div>
        </div>
      )}
    </Modal>
  )
}
