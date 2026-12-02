import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Area, AreaChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { EllipsisVertical, FileText, Receipt, RotateCw, UserPlus, Users, Wallet } from 'lucide-react'
import { Alert, Button, Card, PillSelect, SectionHeader, StatCard } from '../components/ui'
import useQuery from '../hooks/useQuery'
import { getDashboardData } from '../api/dashboard'
import { cn, formatCurrency, formatDate } from '../utils/format'

const RANGES = [
  { key: '3M', months: 3, label: 'últimos 3 meses' },
  { key: '6M', months: 6, label: 'últimos 6 meses' },
  { key: '9M', months: 9, label: 'últimos 9 meses' },
  { key: '1A', months: 12, label: 'últimos 12 meses' },
]

const ACTIVITY_TYPES = ['Factura', 'Cotización', 'Pago', 'Cliente']
const ACTIVITY_ICONS = { Factura: Receipt, Cotización: FileText, Pago: Wallet, Cliente: UserPlus }

const SKY_LINE = '#3fb7de'

export default function Dashboard() {
  const navigate = useNavigate()
  const { data, loading, error, reload } = useQuery(getDashboardData)
  const [range, setRange] = useState('1A')
  const [days, setDays] = useState('30')
  const [type, setType] = useState('')

  const selectedRange = RANGES.find((r) => r.key === range)
  const chartData = useMemo(() => (data?.months ?? []).slice(-selectedRange.months), [data, selectedRange])
  const billedInRange = chartData.reduce((a, m) => a + m.facturado, 0)
  const collectedInRange = chartData.reduce((a, m) => a + m.cobrado, 0)

  const activity = useMemo(() => {
    const since = Date.now() - Number(days) * 24 * 60 * 60 * 1000
    return (data?.activity ?? []).filter((a) => (!type || a.type === type) && new Date(a.at).getTime() >= since).slice(0, 8)
  }, [data, days, type])

  const v = (value) => (loading ? '…' : value)

  return (
    <div className="flex flex-col gap-10">
      {error && (
        <div className="flex flex-wrap items-center gap-3">
          <Alert>{error}</Alert>
          <Button variant="secondary" size="sm" icon={RotateCw} onClick={reload}>Reintentar</Button>
        </div>
      )}

      {/* Fila 1: facturación + indicadores */}
      <div className="grid gap-8 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)]">
        <section className="min-w-0">
          <SectionHeader title="Facturación" />
          <Card tone="sky" className="relative flex h-[200px] flex-col overflow-hidden sm:h-[208px]">
            <div className="relative z-10 flex items-start justify-between px-6 pt-5">
              <div>
                <p className="tabular text-[26px] leading-none font-extrabold tracking-tight text-navy">
                  {v(formatCurrency(billedInRange))}
                </p>
                <p className="mt-2 text-sm font-semibold text-navy/70">
                  Facturado en los {selectedRange.label}
                  {!loading && <> · <span className="text-up">{formatCurrency(collectedInRange)} cobrado</span></>}
                </p>
              </div>
              <EllipsisVertical size={18} className="mt-1 text-navy/40" aria-hidden />
            </div>

            {!loading && (
              <div className="absolute inset-x-0 bottom-9 h-[118px] animate-reveal">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={chartData} margin={{ top: 34, right: 0, left: 0, bottom: 0 }} style={{ overflow: 'visible' }}>
                    <defs>
                      <linearGradient id="skyFill" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#75D9F5" stopOpacity={0.55} />
                        <stop offset="100%" stopColor="#75D9F5" stopOpacity={0.08} />
                      </linearGradient>
                    </defs>
                    <XAxis dataKey="key" hide />
                    <YAxis hide domain={[0, (max) => (max > 0 ? max * 1.1 : 1)]} />
                    <Tooltip content={() => null} cursor={{ stroke: SKY_LINE, strokeDasharray: '3 3', strokeWidth: 1 }} />
                    <Area
                      type="linear"
                      dataKey="facturado"
                      stroke={SKY_LINE}
                      strokeWidth={2}
                      fill="url(#skyFill)"
                      activeDot={(props) => <ActiveMarker {...props} />}
                      isAnimationActive={false}
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            )}
            {!loading && data && data.invoices.total === 0 && (
              <p className="absolute inset-x-0 bottom-16 text-center text-[13px] font-semibold text-navy/50">
                La gráfica se llenará al emitir tu primera factura
              </p>
            )}

            <div className="relative z-10 mt-auto flex gap-1 px-4 pb-2.5" role="tablist" aria-label="Periodo de la gráfica">
              {RANGES.map((r) => (
                <button
                  key={r.key}
                  role="tab"
                  aria-selected={range === r.key}
                  onClick={() => setRange(r.key)}
                  className={cn(
                    'rounded-full px-2.5 py-1 text-xs transition-colors',
                    range === r.key ? 'font-extrabold text-navy' : 'font-semibold text-navy/45 hover:text-navy',
                  )}
                >
                  {r.key}
                </button>
              ))}
            </div>
          </Card>
        </section>

        <section className="min-w-0">
          <SectionHeader title="Indicadores" />
          <div className="scroll-soft -mx-5 flex snap-x gap-4 overflow-x-auto px-5 sm:mx-0 sm:grid sm:grid-cols-3 sm:overflow-visible sm:px-0">
            <StatCard
              className="w-[78%] shrink-0 snap-start sm:w-auto"
              tone="lilac"
              icon={Users}
              value={v(data?.clients.total)}
              label="Total de clientes"
              detail={data && `+${data.clients.thisMonth} este mes`}
            />
            <StatCard
              className="w-[78%] shrink-0 snap-start sm:w-auto"
              tone="peri"
              icon={FileText}
              value={v(data?.quotations.pending)}
              label="Cotizaciones pendientes"
              detail={data && formatCurrency(data.quotations.pendingAmount)}
            />
            <StatCard
              className="w-[78%] shrink-0 snap-start sm:w-auto"
              tone="orchid"
              icon={Receipt}
              value={v(data?.invoices.total)}
              label="Facturas emitidas"
              detail={data && `${data.invoices.unpaid} por cobrar`}
            />
          </div>
          <Card tone="muted" className="mt-4 flex items-center justify-between gap-4 px-5 py-4">
            <div className="flex items-center gap-3">
              <span className="grid size-10 place-items-center rounded-xl bg-white text-up">
                <Wallet size={19} />
              </span>
              <div>
                <p className="text-sm font-semibold text-navy/70">Ingresos registrados</p>
                <p className="text-xs text-ink-400">Total de facturas pagadas</p>
              </div>
            </div>
            <p className="tabular text-xl font-extrabold text-navy">{v(formatCurrency(data?.invoices.revenue))}</p>
          </Card>
        </section>
      </div>

      {/* Fila 2: actividad + aviso */}
      <div className="grid gap-8 xl:grid-cols-[minmax(0,1.65fr)_minmax(0,1fr)]">
        <section className="min-w-0">
          <SectionHeader
            title="Actividad reciente"
            action={
              <>
                <PillSelect
                  ariaLabel="Rango de días"
                  value={days}
                  onChange={setDays}
                  options={[
                    { value: '7', label: '7 días' },
                    { value: '30', label: '30 días' },
                    { value: '90', label: '90 días' },
                  ]}
                />
                <PillSelect ariaLabel="Tipo de movimiento" value={type} onChange={setType} allLabel="Todo" options={ACTIVITY_TYPES} />
              </>
            }
          />
          {loading ? (
            <div className="flex flex-col gap-3" aria-busy>
              {Array.from({ length: 4 }, (_, i) => (
                <div key={i} className="h-12 animate-pulse rounded-2xl bg-ink-50" />
              ))}
            </div>
          ) : activity.length === 0 ? (
            <p className="rounded-3xl bg-ink-50 px-6 py-8 text-center text-sm text-ink-400">
              No hay movimientos en este periodo.
            </p>
          ) : (
            <div className="scroll-soft -mx-2 overflow-x-auto px-2">
              <table className="w-full min-w-[580px] text-left text-sm">
                <thead>
                  <tr className="text-[13px] text-ink-400">
                    <th className="px-2 pb-3 font-semibold">Movimiento</th>
                    <th className="px-2 pb-3 font-semibold">Cliente</th>
                    <th className="px-2 pb-3 font-semibold">Fecha</th>
                    <th className="px-2 pb-3 text-right font-semibold">Monto</th>
                  </tr>
                </thead>
                <tbody>
                  {activity.map((a) => {
                    const Icon = ACTIVITY_ICONS[a.type]
                    return (
                      <tr key={a.id}>
                        <td className="px-2 py-2.5">
                          <div className="flex items-center gap-3">
                            <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-navy text-white">
                              <Icon size={18} />
                            </span>
                            <div>
                              <p className="font-bold whitespace-nowrap text-navy">{a.title}</p>
                              <p className="text-xs font-semibold text-ink-400">{a.ref}</p>
                            </div>
                          </div>
                        </td>
                        <td className="px-2 py-2.5 font-semibold whitespace-nowrap text-navy">{a.client}</td>
                        <td className="px-2 py-2.5 whitespace-nowrap text-ink-500">{formatDate(a.at)}</td>
                        <td
                          className={cn(
                            'tabular px-2 py-2.5 text-right font-bold whitespace-nowrap',
                            a.type === 'Pago' ? 'text-up' : 'text-navy',
                          )}
                        >
                          {a.amount != null ? `${a.type === 'Pago' ? '+' : ''}${formatCurrency(a.amount)}` : '—'}
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <FollowUpCard
          count={data?.quotations.pending ?? 0}
          loading={loading}
          onReview={() => navigate('/cotizaciones')}
        />
      </div>
    </div>
  )
}

/** Tarjeta oscura destacada, con hojas apiladas detrás (como la promo de la referencia). */
function FollowUpCard({ count, loading, onReview }) {
  const none = !loading && count === 0
  return (
    <div className="relative self-start pb-4 xl:mt-[52px]">
      <div className="absolute inset-x-6 bottom-0 h-10 rounded-[28px] bg-ink-100" aria-hidden />
      <div className="absolute inset-x-3 bottom-2 h-10 rounded-[28px] bg-ink-200" aria-hidden />
      <Card tone="dark" className="relative overflow-hidden px-7 pt-8 pb-7">
        <p className="relative z-10 max-w-[17rem] text-[26px] leading-[1.25] font-extrabold tracking-tight">
          {none ? (
            'No tienes cotizaciones esperando respuesta'
          ) : (
            <>
              Tienes{' '}
              <span className="inline-block -rotate-3 rounded-xl border-2 border-lavender px-2.5 leading-tight text-lavender">
                {loading ? '…' : count}
              </span>{' '}
              {count === 1 ? 'cotización esperando respuesta' : 'cotizaciones esperando respuesta'}
            </>
          )}
        </p>
        <p className="relative z-10 mt-4 max-w-[16rem] text-sm leading-relaxed text-white/65">
          {none
            ? 'Crea una nueva propuesta para tus clientes.'
            : 'Dales seguimiento antes de que venzan para no perder esos proyectos.'}
        </p>
        <Button variant="accent" className="relative z-10 mt-7" onClick={onReview}>
          {none ? 'Crear cotización' : 'Revisar cotizaciones'}
        </Button>

        {/* Ilustración de líneas: hojas de cotización apiladas */}
        <svg
          viewBox="0 0 160 150"
          className="pointer-events-none absolute -right-4 -bottom-6 w-44 text-lavender/60"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.4"
          aria-hidden
        >
          <rect x="44" y="20" width="96" height="124" rx="12" transform="rotate(14 92 82)" />
          <rect x="30" y="26" width="96" height="124" rx="12" transform="rotate(4 78 88)" />
          <rect x="18" y="34" width="96" height="124" rx="12" transform="rotate(-6 66 96)" className="text-sky-brand/70" stroke="currentColor" />
          <path d="M36 62h54M36 76h40M36 90h48" transform="rotate(-6 66 96)" className="text-sky-brand/70" stroke="currentColor" strokeLinecap="round" />
        </svg>
      </Card>
    </div>
  )
}

/** Punto activo + píldora oscura con lo facturado y cobrado del mes. */
function ActiveMarker({ cx, cy, payload }) {
  if (cx == null || cy == null) return null
  return (
    <g>
      <circle cx={cx} cy={cy} r={6} fill={SKY_LINE} stroke="#fff" strokeWidth={3} />
      <foreignObject x={cx - 110} y={cy - 52} width={220} height={40} style={{ overflow: 'visible' }}>
        <div className="flex justify-center">
          <div className="relative rounded-full bg-navy px-3.5 py-1.5 text-[13px] font-bold whitespace-nowrap text-white">
            <span className="tabular">{formatCurrency(payload.facturado)}</span>
            <span className="ml-1.5 font-semibold text-white/50">
              {payload.month} {payload.year}
            </span>
            <span className="absolute -bottom-1 left-1/2 size-2.5 -translate-x-1/2 rotate-45 bg-navy" />
          </div>
        </div>
      </foreignObject>
    </g>
  )
}
