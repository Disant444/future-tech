import { useMemo, useState } from 'react'
import { ChevronDown, ChevronLeft, ChevronRight, RotateCw, Search, WifiOff, X } from 'lucide-react'
import Button from './Button'
import EmptyState from './EmptyState'
import { PillSelect } from './Field'
import { SectionHeader } from './Card'
import { cn } from '../../utils/format'

/**
 * Tabla reutilizable con buscador, filtros en píldora, orden y paginación.
 * Se apoya directamente sobre el panel blanco, sin tarjeta ni bordes de fila.
 *
 * columns: [{ key, header, render?(row), sortable?, className?, align? }]
 * filters: [{ key, label, allLabel, options: string[] }]
 */
export default function DataTable({
  title,
  description,
  columns,
  data,
  searchKeys = [],
  searchPlaceholder = 'Buscar',
  filters = [],
  actions,
  pageSize = 8,
  onRowClick,
  loading = false,
  error = null,
  onRetry,
  empty,
  initialQuery = '',
}) {
  const [query, setQuery] = useState(initialQuery)
  const [active, setActive] = useState({})
  const [sort, setSort] = useState({ key: null, dir: 'asc' })
  const [page, setPage] = useState(1)

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    let rows = data.filter((row) => {
      const matchesQuery = !q || searchKeys.some((k) => String(row[k] ?? '').toLowerCase().includes(q))
      const matchesFilters = Object.entries(active).every(([k, v]) => !v || row[k] === v)
      return matchesQuery && matchesFilters
    })
    if (sort.key) {
      rows = [...rows].sort((a, b) => {
        const av = a[sort.key]
        const bv = b[sort.key]
        const cmp = typeof av === 'number' ? av - bv : String(av).localeCompare(String(bv), 'es')
        return sort.dir === 'asc' ? cmp : -cmp
      })
    }
    return rows
  }, [data, query, active, sort, searchKeys])

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize))
  const current = Math.min(page, totalPages)
  const pageRows = filtered.slice((current - 1) * pageSize, current * pageSize)

  const toggleSort = (key) =>
    setSort((s) => (s.key === key ? { key, dir: s.dir === 'asc' ? 'desc' : 'asc' } : { key, dir: 'asc' }))

  return (
    <section>
      {title && <SectionHeader title={title} description={description} action={actions} />}

      <div className="mb-3 flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center">
        <div className="relative w-full sm:w-72">
          <Search size={16} className="pointer-events-none absolute top-1/2 left-4 -translate-y-1/2 text-ink-400" />
          <input
            value={query}
            onChange={(e) => {
              setQuery(e.target.value)
              setPage(1)
            }}
            placeholder={searchPlaceholder}
            aria-label={searchPlaceholder}
            className="h-10 w-full rounded-full border border-transparent bg-ink-50 pr-9 pl-10 text-sm font-medium transition-colors placeholder:font-normal placeholder:text-ink-400 hover:border-ink-200 focus:border-navy focus:bg-white focus:outline-none"
          />
          {query && (
            <button
              onClick={() => setQuery('')}
              className="absolute top-1/2 right-3 -translate-y-1/2 rounded-full p-0.5 text-ink-400 hover:text-navy"
              aria-label="Limpiar búsqueda"
            >
              <X size={15} />
            </button>
          )}
        </div>
        {filters.map((f) => (
          <PillSelect
            key={f.key}
            ariaLabel={f.label}
            value={active[f.key] ?? ''}
            allLabel={f.allLabel ?? `${f.label}: todos`}
            options={f.options}
            onChange={(v) => {
              setActive((a) => ({ ...a, [f.key]: v }))
              setPage(1)
            }}
          />
        ))}
        {Object.values(active).some(Boolean) && (
          <button onClick={() => setActive({})} className="text-[13px] font-bold text-violet-brand hover:text-navy">
            Quitar filtros
          </button>
        )}
        {!title && actions && <div className="flex gap-2 sm:ml-auto">{actions}</div>}
      </div>

      <div className="scroll-soft -mx-2 overflow-x-auto px-2">
        <table className="w-full min-w-[720px] border-separate border-spacing-y-1 text-left text-sm">
          <thead>
            <tr className="text-[13px] text-ink-400">
              {columns.map((col) => (
                <th
                  key={col.key}
                  className={cn('px-3 py-2 font-semibold', col.align === 'right' && 'text-right', col.className)}
                >
                  {col.sortable ? (
                    <button
                      onClick={() => toggleSort(col.key)}
                      className={cn(
                        'inline-flex items-center gap-1 transition-colors hover:text-navy',
                        sort.key === col.key && 'text-navy',
                      )}
                    >
                      {col.header}
                      <ChevronDown
                        size={13}
                        className={cn(
                          'transition-transform',
                          sort.key === col.key ? 'opacity-100' : 'opacity-0',
                          sort.key === col.key && sort.dir === 'desc' && 'rotate-180',
                        )}
                      />
                    </button>
                  ) : (
                    col.header
                  )}
                </th>
              ))}
            </tr>
          </thead>
          <tbody aria-busy={loading}>
            {loading &&
              Array.from({ length: 5 }, (_, i) => (
                <tr key={`skeleton-${i}`}>
                  {columns.map((col) => (
                    <td key={col.key} className="px-3 py-4">
                      <span className="block h-3.5 w-3/4 animate-pulse rounded-full bg-ink-100" />
                    </td>
                  ))}
                </tr>
              ))}
            {!loading && !error && pageRows.map((row) => (
              <tr
                key={row.id}
                onClick={onRowClick ? () => onRowClick(row) : undefined}
                className={cn('group', onRowClick && 'cursor-pointer')}
              >
                {columns.map((col) => (
                  <td
                    key={col.key}
                    className={cn(
                      'px-3 py-3 align-middle whitespace-nowrap transition-colors group-hover:bg-ink-50 first:rounded-l-2xl last:rounded-r-2xl',
                      col.align === 'right' && 'text-right',
                      col.className,
                    )}
                  >
                    {col.render ? col.render(row) : row[col.key]}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
        {!loading && error && (
          <div className="flex flex-col items-center px-6 py-14 text-center" role="alert">
            <span className="grid size-14 place-items-center rounded-2xl bg-[#fde6e9] text-down">
              <WifiOff size={24} />
            </span>
            <p className="mt-4 font-extrabold text-navy">No se pudieron cargar los datos</p>
            <p className="mt-1 max-w-sm text-sm text-ink-400">{error}</p>
            {onRetry && (
              <Button variant="secondary" size="sm" icon={RotateCw} className="mt-5" onClick={onRetry}>
                Reintentar
              </Button>
            )}
          </div>
        )}
        {!loading && !error && pageRows.length === 0 &&
          (data.length === 0 && empty ? empty : <EmptyState />)}
      </div>

      <div className="mt-4 flex flex-col items-center justify-between gap-3 text-[13px] sm:flex-row">
        <p className="text-ink-400">
          {filtered.length === 0
            ? 'Sin registros'
            : `${(current - 1) * pageSize + 1}–${Math.min(current * pageSize, filtered.length)} de ${filtered.length}`}
        </p>
        {totalPages > 1 && (
          <div className="flex items-center gap-1">
            <PageBtn disabled={current === 1} onClick={() => setPage(current - 1)} aria-label="Página anterior">
              <ChevronLeft size={16} />
            </PageBtn>
            {Array.from({ length: totalPages }, (_, i) => i + 1).map((n) => (
              <PageBtn key={n} active={n === current} onClick={() => setPage(n)} aria-label={`Página ${n}`}>
                {n}
              </PageBtn>
            ))}
            <PageBtn disabled={current === totalPages} onClick={() => setPage(current + 1)} aria-label="Página siguiente">
              <ChevronRight size={16} />
            </PageBtn>
          </div>
        )}
      </div>
    </section>
  )
}

function PageBtn({ active, className, children, ...props }) {
  return (
    <button
      className={cn(
        'grid size-9 place-items-center rounded-full text-[13px] font-bold transition-colors disabled:opacity-30',
        active ? 'bg-navy text-white' : 'text-ink-500 hover:bg-ink-100 hover:text-navy',
        className,
      )}
      {...props}
    >
      {children}
    </button>
  )
}
