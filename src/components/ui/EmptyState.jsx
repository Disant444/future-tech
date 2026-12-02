import { Inbox } from 'lucide-react'

export default function EmptyState({
  title = 'Ningún registro coincide',
  description = 'Cambia la búsqueda o quita algún filtro para ver más resultados.',
  icon: Icon = Inbox,
}) {
  return (
    <div className="flex flex-col items-center justify-center px-6 py-14 text-center">
      <span className="grid size-14 place-items-center rounded-2xl bg-pastel-lilac text-navy">
        <Icon size={24} />
      </span>
      <p className="mt-4 font-extrabold text-navy">{title}</p>
      <p className="mt-1 max-w-xs text-sm text-ink-400">{description}</p>
    </div>
  )
}
