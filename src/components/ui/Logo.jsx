import logo from '../../assets/logo-future-tech.png'
import { cn } from '../../utils/format'

/**
 * Logo original de Future Tech (el archivo no se modifica).
 * El PNG tiene fondo negro: `mix-blend-screen` lo funde con el fondo oscuro del contenedor.
 *
 * variant="full" → logotipo completo.
 * variant="mark" → encuadre del isotipo (la "F" orbital) para espacios cuadrados pequeños.
 */
export default function Logo({ variant = 'full', className }) {
  if (variant === 'mark') {
    return (
      <div className={cn('relative aspect-square overflow-hidden rounded-2xl bg-navy-soft', className)}>
        <img
          src={logo}
          alt="Future Tech"
          draggable={false}
          className="absolute max-w-none mix-blend-screen"
          style={{ width: '256%', left: '-20%', top: '-35%' }}
        />
      </div>
    )
  }
  return (
    <div className={cn('overflow-hidden rounded-3xl bg-navy', className)}>
      <img src={logo} alt="Future Tech" draggable={false} className="h-full w-full object-contain mix-blend-screen" />
    </div>
  )
}
