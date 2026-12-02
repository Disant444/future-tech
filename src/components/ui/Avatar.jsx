import { cn, initials } from '../../utils/format'

/**
 * Recuadro de identidad: para empresas, un cuadrado azul oscuro con iniciales
 * (como los íconos de monedas en la referencia); para personas, un círculo.
 */
export default function Avatar({ name, size = 'md', shape = 'square', className }) {
  const sizes = { sm: 'size-9 text-xs', md: 'size-10 text-[13px]', lg: 'size-16 text-xl' }
  return (
    <span
      className={cn(
        'grid shrink-0 place-items-center font-extrabold',
        shape === 'circle' ? 'rounded-full bg-sky-brand text-navy' : 'rounded-xl bg-navy text-white',
        sizes[size],
        className,
      )}
      aria-hidden
    >
      {initials(name)}
    </span>
  )
}
