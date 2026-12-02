import { supabase } from '../lib/supabase'
import { call } from '../lib/errors'
import { num, one } from './utils'

const BASE_FIELDS = `
  id, invoice_number, issue_date, due_date, status, paid_at, subtotal, tax, total, tax_rate, created_at,
  quotation:quotations!invoices_quotation_id_fkey (id, quotation_number)
`
const LIST_FIELDS = `${BASE_FIELDS}, client:clients!invoices_client_id_fkey (id, name, company)`

const fromRow = (row) => ({
  ...row,
  subtotal: num(row.subtotal),
  tax: num(row.tax),
  total: num(row.total),
  tax_rate: num(row.tax_rate),
  quotation: one(row.quotation),
})

export const listInvoices = async () =>
  (await call(supabase.from('invoices').select(LIST_FIELDS).order('created_at', { ascending: false }))).map(fromRow)

export async function getInvoice(id) {
  const row = await call(
    supabase
      .from('invoices')
      .select(
        `${BASE_FIELDS},
         client:clients!invoices_client_id_fkey (id, name, company, email, phone, address),
         items:invoice_items!invoice_items_invoice_id_fkey (id, description, quantity, unit_price, subtotal, created_at)`,
      )
      .eq('id', id)
      .single(),
  )
  return {
    ...fromRow(row),
    items: [...row.items].sort((a, b) => a.created_at.localeCompare(b.created_at)).map((it) => ({
      ...it,
      quantity: num(it.quantity),
      unit_price: num(it.unit_price),
      subtotal: num(it.subtotal),
    })),
  }
}

export const markInvoicePaid = async (id) =>
  fromRow(
    await call(supabase.from('invoices').update({ status: 'paid' }).eq('id', id).select(LIST_FIELDS).single()),
  )

/** Cotizaciones aceptadas que todavía no tienen factura. */
export async function listInvoiceableQuotations() {
  const rows = await call(
    supabase
      .from('quotations')
      .select('id, quotation_number, date, total, client:clients!quotations_client_id_fkey (id, name, company), invoice:invoices!invoices_quotation_id_fkey (id)')
      .eq('status', 'accepted')
      .order('date', { ascending: false }),
  )
  return rows.filter((q) => !one(q.invoice)).map((q) => ({ ...q, total: num(q.total) }))
}
