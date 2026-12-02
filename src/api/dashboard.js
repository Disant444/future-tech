import { supabase } from '../lib/supabase'
import { call } from '../lib/errors'
import { num, one } from './utils'
import { todayISO, addDaysISO } from '../utils/format'

const MONTHS = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic']
const monthKey = (value) => String(value).slice(0, 7) // 'AAAA-MM'
const clientLabel = (c) => one(c)?.company || one(c)?.name || '—'

/** Todo lo que necesita el Resumen, calculado a partir de los datos reales. */
export async function getDashboardData() {
  const [clients, quotations, invoices] = await Promise.all([
    call(supabase.from('clients').select('id, name, company, created_at').order('created_at', { ascending: false })),
    call(
      supabase
        .from('quotations')
        .select('id, quotation_number, status, total, created_at, client:clients!quotations_client_id_fkey (name, company)')
        .order('created_at', { ascending: false }),
    ),
    call(
      supabase
        .from('invoices')
        .select('id, invoice_number, status, total, issue_date, due_date, paid_at, created_at, client:clients!invoices_client_id_fkey (name, company)')
        .order('created_at', { ascending: false }),
    ),
  ])

  const now = new Date()
  const thisMonth = monthKey(todayISO())

  // Últimos 12 meses, terminando en el mes actual.
  const months = Array.from({ length: 12 }, (_, i) => {
    const d = new Date(now.getFullYear(), now.getMonth() - 11 + i, 1)
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
    return { key, month: MONTHS[d.getMonth()], year: d.getFullYear(), facturado: 0, cobrado: 0 }
  })
  const byKey = Object.fromEntries(months.map((m) => [m.key, m]))
  for (const inv of invoices) {
    const billedMonth = byKey[monthKey(inv.issue_date)]
    if (billedMonth) billedMonth.facturado += num(inv.total)
    if (inv.paid_at) {
      const d = new Date(inv.paid_at)
      const paidMonth = byKey[`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`]
      if (paidMonth) paidMonth.cobrado += num(inv.total)
    }
  }

  const pending = quotations.filter((q) => ['pending', 'sent'].includes(q.status))
  const paid = invoices.filter((i) => i.status === 'paid')

  const activity = [
    ...clients.map((c) => ({
      id: `c-${c.id}`,
      type: 'Cliente',
      title: 'Cliente registrado',
      ref: c.name,
      client: c.company || c.name,
      at: c.created_at,
      amount: null,
    })),
    ...quotations.map((q) => ({
      id: `q-${q.id}`,
      type: 'Cotización',
      title: 'Cotización creada',
      ref: q.quotation_number,
      client: clientLabel(q.client),
      at: q.created_at,
      amount: num(q.total),
    })),
    ...invoices.map((i) => ({
      id: `i-${i.id}`,
      type: 'Factura',
      title: 'Factura emitida',
      ref: i.invoice_number,
      client: clientLabel(i.client),
      at: i.created_at,
      amount: num(i.total),
    })),
    ...paid.map((i) => ({
      id: `p-${i.id}`,
      type: 'Pago',
      title: 'Pago registrado',
      ref: i.invoice_number,
      client: clientLabel(i.client),
      at: i.paid_at,
      amount: num(i.total),
    })),
  ].sort((a, b) => new Date(b.at) - new Date(a.at))

  return {
    clients: {
      total: clients.length,
      thisMonth: clients.filter((c) => monthKey(c.created_at.slice(0, 10)) === thisMonth).length,
    },
    quotations: {
      pending: pending.length,
      pendingAmount: pending.reduce((a, q) => a + num(q.total), 0),
    },
    invoices: {
      total: invoices.length,
      unpaid: invoices.filter((i) => i.status === 'pending').length,
      billed: invoices.reduce((a, i) => a + num(i.total), 0),
      revenue: paid.reduce((a, i) => a + num(i.total), 0),
    },
    months,
    activity,
  }
}

/** Avisos para la campana: facturas vencidas y cotizaciones por vencer. */
export async function getNotifications() {
  const today = todayISO()
  const soon = addDaysISO(3)
  const [overdue, expiring] = await Promise.all([
    call(
      supabase
        .from('invoices')
        .select('id, invoice_number, due_date, total, client:clients!invoices_client_id_fkey (name, company)')
        .eq('status', 'pending')
        .lt('due_date', today)
        .order('due_date'),
    ),
    call(
      supabase
        .from('quotations')
        .select('id, quotation_number, expiration_date, client:clients!quotations_client_id_fkey (name, company)')
        .in('status', ['pending', 'sent'])
        .gte('expiration_date', today)
        .lte('expiration_date', soon)
        .order('expiration_date'),
    ),
  ])
  return [
    ...overdue.map((i) => ({
      id: `inv-${i.id}`,
      to: '/facturas',
      text: `${i.invoice_number} de ${clientLabel(i.client)} está vencida`,
      date: i.due_date,
    })),
    ...expiring.map((q) => ({
      id: `quo-${q.id}`,
      to: '/cotizaciones',
      text: `${q.quotation_number} de ${clientLabel(q.client)} vence pronto`,
      date: q.expiration_date,
    })),
  ]
}
