import { EllipsisVertical } from 'lucide-react'
import Card from './Card'
import { cn } from '../../utils/format'

/**
 * Tarjeta pastel de indicador (como las tarjetas BTC / LTC / ETH de la referencia):
 * valor grande arriba, detalle debajo, ícono en recuadro blanco abajo y variación a la derecha.
 */
export default function StatCard({ label, value, detail, icon: Icon, trend, tone = 'lilac', className }) {
  const positive = trend >= 0
  return (
    <Card tone={tone} className={cn('flex min-h-[176px] flex-col p-5', className)}>
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="tabular truncate text-2xl font-extrabold tracking-tight text-navy">{value}</p>
          <p className="mt-1 line-clamp-2 text-sm leading-snug font-semibold text-navy/70">{label}</p>
        </div>
        <EllipsisVertical size={18} className="mt-1 shrink-0 text-navy/40" aria-hidden />
      </div>
      <div className="mt-auto flex items-end justify-between gap-2 pt-6">
        <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-white text-navy">
          <Icon size={20} strokeWidth={2.2} />
        </span>
        {trend !== undefined ? (
          <span className={cn('text-[13px] font-bold', positive ? 'text-up' : 'text-down')}>
            {positive ? '+' : '−'} {Math.abs(trend)}%
          </span>
        ) : (
          detail && <span className="truncate text-[13px] font-bold text-navy/60">{detail}</span>
        )}
      </div>
    </Card>
  )
}
