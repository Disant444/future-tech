import { supabase } from '../lib/supabase'
import { call } from '../lib/errors'
import { clean } from './utils'

const FIELDS = 'id, name, company, email, phone, address, created_at, updated_at'

export const listClients = () =>
  call(supabase.from('clients').select(FIELDS).order('created_at', { ascending: false }))

/** Datos mínimos para selectores (cotizaciones). */
export const listClientOptions = () =>
  call(supabase.from('clients').select('id, name, company').order('name'))

const toRow = (values) => ({
  name: clean(values.name),
  company: clean(values.company),
  email: clean(values.email)?.toLowerCase() ?? null,
  phone: clean(values.phone),
  address: clean(values.address),
})

export const createClient = (values) =>
  call(supabase.from('clients').insert(toRow(values)).select(FIELDS).single())

export const updateClient = (id, values) =>
  call(supabase.from('clients').update(toRow(values)).eq('id', id).select(FIELDS).single())

export const deleteClient = (id) => call(supabase.from('clients').delete().eq('id', id))

/** Historial del cliente: sus cotizaciones y facturas. */
export async function getClientActivity(id) {
  const [quotations, invoices] = await Promise.all([
    call(
      supabase
        .from('quotations')
        .select('id, quotation_number, date, status, total')
        .eq('client_id', id)
        .order('date', { ascending: false }),
    ),
    call(
      supabase
        .from('invoices')
        .select('id, invoice_number, issue_date, status, total')
        .eq('client_id', id)
        .order('issue_date', { ascending: false }),
    ),
  ])
  return { quotations, invoices }
}
