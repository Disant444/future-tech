import { supabase } from '../lib/supabase'
import { call } from '../lib/errors'
import { clean, num, one } from './utils'

const BASE_FIELDS = `
  id, quotation_number, date, expiration_date, status, subtotal, tax, total, tax_rate, created_at,
  invoice:invoices!invoices_quotation_id_fkey (id, invoice_number, status)
`
const LIST_FIELDS = `${BASE_FIELDS}, client:clients!quotations_client_id_fkey (id, name, company)`

const fromRow = (row) => ({
  ...row,
  subtotal: num(row.subtotal),
  tax: num(row.tax),
  total: num(row.total),
  tax_rate: num(row.tax_rate),
  invoice: one(row.invoice),
})

export const listQuotations = async () =>
  (await call(supabase.from('quotations').select(LIST_FIELDS).order('created_at', { ascending: false }))).map(fromRow)

/** Cotización completa con sus líneas, en el orden en que se agregaron. */
export async function getQuotation(id) {
  const row = await call(
    supabase
      .from('quotations')
      .select(
        `${BASE_FIELDS}, notes,
         client:clients!quotations_client_id_fkey (id, name, company, email, phone, address),
         items:quotation_items!quotation_items_quotation_id_fkey (id, service_id, description, quantity, unit_price, subtotal, created_at)`,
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

/** Crea o actualiza la cotización y sus líneas en una sola transacción. */
export const saveQuotation = async (header, items) =>
  fromRow(
    await call(
      supabase.rpc('save_quotation', {
        p_quotation: {
          id: header.id ?? null,
          client_id: header.client_id,
          date: header.date || null,
          expiration_date: header.expiration_date || null,
          status: header.status,
          notes: clean(header.notes),
        },
        p_items: items.map((it) => ({
          service_id: it.service_id || null,
          description: clean(it.description),
          quantity: num(it.quantity),
          unit_price: num(it.unit_price),
        })),
      }),
    ),
  )

export const updateQuotationStatus = (id, status) =>
  call(supabase.from('quotations').update({ status }).eq('id', id).select('id').single())

export const deleteQuotation = (id) => call(supabase.from('quotations').delete().eq('id', id))

export const createInvoiceFromQuotation = (quotationId) =>
  call(supabase.rpc('create_invoice_from_quotation', { p_quotation_id: quotationId }))
