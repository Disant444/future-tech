import { cn } from '../../utils/format'

const TONES = {
  violet: 'bg-pastel-lilac text-violet-brand',
  sky: 'bg-pastel-sky text-[#1f7f9c]',
  green: 'bg-[#e3f6ec] text-up',
  amber: 'bg-[#fdf1dc] text-[#b7791f]',
  red: 'bg-[#fde6e9] text-down',
  gray: 'bg-ink-100 text-ink-500',
}

/** Mapa de estados del dominio → tono visual */
export const STATUS_TONES = {
  Borrador: 'gray',
  Enviada: 'sky',
  Pendiente: 'amber',
  Aprobada: 'green',
  Aceptada: 'green',
  Rechazada: 'red',
  Pagada: 'green',
  Vencida: 'red',
  Emitida: 'violet',
  Activo: 'green',
  Inactivo: 'gray',
  Prospecto: 'violet',
}

export default function Badge({ tone, status, className, children }) {
  const resolved = tone ?? STATUS_TONES[status] ?? 'gray'
  return (
    <span
      className={cn(
        'inline-flex items-center rounded-full px-2.5 py-1 text-xs font-bold whitespace-nowrap',
        TONES[resolved],
        className,
      )}
    >
      {children ?? status}
    </span>
  )
}
