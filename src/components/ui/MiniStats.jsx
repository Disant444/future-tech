import { EllipsisVertical } from 'lucide-react'
import Card from './Card'

const TONES = ['lilac', 'sky', 'orchid', 'peri']

/** Fila de indicadores pastel compactos para la cabecera de cada módulo. */
export default function MiniStats({ items }) {
  return (
    <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
      {items.map(({ label, value, icon: Icon }, i) => (
        <Card key={label} tone={TONES[i % TONES.length]} className="flex min-w-0 items-center gap-3 p-4 sm:gap-4 sm:p-5">
          <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-white text-navy">
            <Icon size={20} strokeWidth={2.2} />
          </span>
          <div className="min-w-0 flex-1">
            <p className="tabular truncate text-lg font-extrabold tracking-tight text-navy sm:text-xl">{value}</p>
            <p className="truncate text-[13px] font-semibold text-navy/65">{label}</p>
          </div>
          <EllipsisVertical size={18} className="hidden shrink-0 self-start text-navy/40 sm:block" aria-hidden />
        </Card>
      ))}
    </div>
  )
}
