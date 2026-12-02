import { Pencil, Trash2 } from 'lucide-react'
import { cn } from '../../utils/format'

export function IconAction({ icon: Icon, label, onClick, tone = 'default' }) {
  return (
    <button
      onClick={(e) => {
        e.stopPropagation()
        onClick?.()
      }}
      title={label}
      aria-label={label}
      className={cn(
        'grid size-9 place-items-center rounded-full text-ink-400 transition-colors',
        tone === 'danger' ? 'hover:bg-[#fde6e9] hover:text-down' : 'hover:bg-ink-100 hover:text-navy',
      )}
    >
      <Icon size={17} />
    </button>
  )
}

export default function RowActions({ onEdit, onDelete, children }) {
  return (
    <div className="flex items-center justify-end gap-0.5">
      {children}
      {onEdit && <IconAction icon={Pencil} label="Editar" onClick={onEdit} />}
      {onDelete && <IconAction icon={Trash2} label="Eliminar" onClick={onDelete} tone="danger" />}
    </div>
  )
}
