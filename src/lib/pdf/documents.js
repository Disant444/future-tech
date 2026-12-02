// ─────────────────────────────────────────────────────────────
// Cotizaciones y facturas en PDF.
// Los datos se leen de Supabase en el momento de generar el documento
// y los importes se imprimen tal como están guardados en la base de datos.
// ─────────────────────────────────────────────────────────────
import { getQuotation } from '../../api/quotations'
import { getInvoice } from '../../api/invoices'
import { getSettings } from '../../api/settings'
import { AppError } from '../errors'
import { INVOICE_STATUS, QUOTATION_STATUS } from '../constants'
import { formatDate, todayISO } from '../../utils/format'
import {
  COLORS,
  PAGE,
  createDocument,
  dateOrDash,
  drawHeader,
  drawItemsTable,
  drawParties,
  drawStatusPill,
  drawTextSection,
  drawTotals,
  ensureSpace,
  finalize,
  loadLogo,
} from './layout'

const CURRENCY_NAMES = { DOP: 'pesos dominicanos (RD$)', USD: 'dólares estadounidenses (US$)', EUR: 'euros (€)' }

/* ───────────── Comprobaciones ───────────── */

const cents = (n) => Math.round(Number(n) * 100)

/**
 * Verifica que los importes guardados sean coherentes entre sí antes de imprimirlos:
 * suma de líneas = subtotal, ITBIS = subtotal × tasa, total = subtotal + ITBIS.
 */
export function verifyAmounts(record, label) {
  if (!record.items?.length) {
    throw new AppError(`${label} no tiene líneas; no se puede generar el PDF.`)
  }
  const itemsSum = record.items.reduce((a, it) => a + cents(it.subtotal), 0)
  const expectedTax = Math.round((cents(record.subtotal) * Number(record.tax_rate)) / 100)
  const problems = []
  if (itemsSum !== cents(record.subtotal)) problems.push('la suma de las líneas no coincide con el subtotal')
  if (Math.abs(expectedTax - cents(record.tax)) > 1) problems.push('el ITBIS no corresponde a la tasa guardada')
  if (cents(record.subtotal) + cents(record.tax) !== cents(record.total)) problems.push('el total no es subtotal + ITBIS')
  if (problems.length) {
    throw new AppError(`No se generó el PDF de ${label} porque ${problems.join(', ')}. Vuelve a guardar el documento.`)
  }
}

/** Clientes de demostración (seed-demo.sql): el PDF lleva marca "Documento de prueba". */
export function isDemoClient(client) {
  const email = client?.email ?? ''
  return /@example\.(com|org|net)$/i.test(email) || /\bdemo\b/i.test(client?.company ?? '')
}

/* ───────────── Cotización ───────────── */

export function buildQuotationPdf({ quotation: q, company, logo }) {
  const doc = createDocument()
  doc.setProperties({
    title: `Cotización ${q.quotation_number}`,
    subject: `Cotización para ${q.client.company || q.client.name}`,
    author: company.company_name,
    creator: 'Future Tech',
  })

  let y = drawHeader(doc, {
    logo,
    title: 'Cotización',
    number: q.quotation_number,
    meta: [
      ['Fecha de emisión', formatDate(q.date)],
      ['Válida hasta', dateOrDash(q.expiration_date)],
      ['Estado', QUOTATION_STATUS[q.status]],
    ],
  })
  y = drawParties(doc, y, { company, client: q.client })
  y = drawItemsTable(doc, y, q.items)
  y = drawTotals(doc, y, { subtotal: q.subtotal, tax: q.tax, total: q.total, taxRate: q.tax_rate })

  const currency = CURRENCY_NAMES[company.currency] ?? company.currency
  y = drawTextSection(doc, y, 'Condiciones', [
    `Importes expresados en ${currency}. El total incluye ITBIS del ${Number(q.tax_rate)} %.`,
    q.expiration_date
      ? `Esta cotización es válida hasta el ${formatDate(q.expiration_date)}. Pasada esa fecha, precios y disponibilidad pueden cambiar.`
      : null,
    `Al aceptar la cotización se emitirá la factura correspondiente, pagadera en un plazo de ${company.payment_terms_days} días desde su emisión.`,
  ])
  drawTextSection(doc, y, 'Observaciones', [q.notes || 'Sin observaciones adicionales.'])

  finalize(doc, { company, isDemo: isDemoClient(q.client) })
  return doc
}

/* ───────────── Factura ───────────── */

const paymentStatus = (inv) => {
  if (inv.status === 'paid') return { text: INVOICE_STATUS.paid, tone: 'green', detail: `Pagada el ${formatDate(inv.paid_at)}` }
  if (inv.due_date < todayISO()) return { text: 'Vencida', tone: 'red', detail: `Venció el ${formatDate(inv.due_date)}` }
  return { text: INVOICE_STATUS.pending, tone: 'amber', detail: `Vence el ${formatDate(inv.due_date)}` }
}

export function buildInvoicePdf({ invoice: inv, company, logo }) {
  const doc = createDocument()
  doc.setProperties({
    title: `Factura ${inv.invoice_number}`,
    subject: `Factura para ${inv.client.company || inv.client.name}`,
    author: company.company_name,
    creator: 'Future Tech',
  })

  const status = paymentStatus(inv)
  const meta = [
    ['Fecha de emisión', formatDate(inv.issue_date)],
    ['Fecha de vencimiento', formatDate(inv.due_date)],
  ]
  if (inv.quotation) meta.push(['Cotización', inv.quotation.quotation_number])

  let y = drawHeader(doc, { logo, title: 'Factura', number: inv.invoice_number, meta })
  y = drawParties(doc, y, { company, client: inv.client, clientTitle: 'Facturar a' })
  y = drawItemsTable(doc, y, inv.items)

  // Estado de pago a la izquierda de los totales
  y = ensureSpace(doc, y, 36)
  const statusY = y
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(10)
  doc.setTextColor(...COLORS.navy)
  doc.text('Estado de pago', PAGE.margin, statusY + 5)
  drawStatusPill(doc, status.text, status.tone, PAGE.margin, statusY + 14, 'left', 11)
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(9)
  doc.setTextColor(...COLORS.ink)
  doc.text(status.detail, PAGE.margin, statusY + 23)

  y = drawTotals(doc, statusY, { subtotal: inv.subtotal, tax: inv.tax, total: inv.total, taxRate: inv.tax_rate })

  const currency = CURRENCY_NAMES[company.currency] ?? company.currency
  drawTextSection(doc, y, 'Condiciones de pago', [
    `Importes expresados en ${currency}. El total incluye ITBIS del ${Number(inv.tax_rate)} %.`,
    inv.status === 'paid'
      ? `Pago recibido el ${formatDate(inv.paid_at)}. Gracias por su confianza.`
      : `Fecha límite de pago: ${formatDate(inv.due_date)}. Indique el número ${inv.invoice_number} como referencia del pago.`,
    company.email ? `Consultas sobre esta factura: ${company.email}${company.phone ? ` · ${company.phone}` : ''}.` : null,
  ])

  finalize(doc, { company, isDemo: isDemoClient(inv.client) })
  return doc
}

/* ───────────── Carga desde Supabase ───────────── */

const safeName = (text) => text.replace(/[^\w.-]+/g, '-')

/** Lee la cotización y la configuración actuales de Supabase y genera el PDF. */
export async function generateQuotationPdf(id) {
  const [quotation, company, logo] = await Promise.all([getQuotation(id), getSettings(), loadLogo()])
  verifyAmounts(quotation, `la cotización ${quotation.quotation_number}`)
  return {
    doc: buildQuotationPdf({ quotation, company, logo }),
    filename: `Cotizacion-${safeName(quotation.quotation_number)}.pdf`,
    title: `Cotización ${quotation.quotation_number}`,
    isDemo: isDemoClient(quotation.client),
  }
}

/** Lee la factura y la configuración actuales de Supabase y genera el PDF. */
export async function generateInvoicePdf(id) {
  const [invoice, company, logo] = await Promise.all([getInvoice(id), getSettings(), loadLogo()])
  verifyAmounts(invoice, `la factura ${invoice.invoice_number}`)
  return {
    doc: buildInvoicePdf({ invoice, company, logo }),
    filename: `Factura-${safeName(invoice.invoice_number)}.pdf`,
    title: `Factura ${invoice.invoice_number}`,
    isDemo: isDemoClient(invoice.client),
  }
}
