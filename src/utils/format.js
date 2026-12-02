const LOCALE = 'es-DO'

// La moneda se toma de la configuración de la empresa (company_settings.currency).
let currencyCode = 'DOP'
let currency = new Intl.NumberFormat(LOCALE, { style: 'currency', currency: currencyCode })

export function setCurrency(code) {
  if (!code || code === currencyCode) return
  try {
    currency = new Intl.NumberFormat(LOCALE, { style: 'currency', currency: code })
    currencyCode = code
  } catch {
    // Código de moneda no válido: se mantiene el anterior.
  }
}

const compact = new Intl.NumberFormat(LOCALE, { notation: 'compact', maximumFractionDigits: 1 })

const dateFmt = new Intl.DateTimeFormat(LOCALE, { day: '2-digit', month: 'short', year: 'numeric' })

export const formatCurrency = (value) => currency.format(Number(value) || 0)
export const formatCompact = (value) => compact.format(value ?? 0)

/** Acepta 'AAAA-MM-DD' (columnas date) o marcas de tiempo ISO. */
export const formatDate = (value) => {
  if (!value) return '—'
  const date = /^\d{4}-\d{2}-\d{2}$/.test(value) ? new Date(`${value}T12:00:00`) : new Date(value)
  return Number.isNaN(date.getTime()) ? '—' : dateFmt.format(date).replace(' de ', ' ')
}

export const initials = (name = '') =>
  name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase())
    .join('')

export const cn = (...classes) => classes.filter(Boolean).join(' ')

/** Fecha local en formato AAAA-MM-DD (sin desfase por zona horaria). */
const toISODate = (d) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`

export const todayISO = () => toISODate(new Date())

export const addDaysISO = (days, from) => {
  const d = from ? new Date(`${from}T12:00:00`) : new Date()
  d.setDate(d.getDate() + Number(days || 0))
  return toISODate(d)
}

/** Vista previa de totales en el formulario (el cálculo oficial lo hace la base de datos). */
export const computeTotals = (items = [], taxRate = 18) => {
  const round = (n) => Math.round(n * 100) / 100
  const subtotal = round(items.reduce((acc, it) => acc + round(Number(it.quantity || 0) * Number(it.unit_price || 0)), 0))
  const tax = round((subtotal * Number(taxRate || 0)) / 100)
  return { subtotal, tax, total: round(subtotal + tax) }
}
