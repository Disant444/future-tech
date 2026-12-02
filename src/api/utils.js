/** Recorta espacios y convierte cadenas vacías en null. */
export const clean = (value) => {
  if (value === undefined || value === null) return null
  const text = String(value).trim().replace(/\s+/g, ' ')
  return text === '' ? null : text
}

/** Número seguro (los NUMERIC de Postgres llegan como texto en algunos casos). */
export const num = (value) => {
  const n = Number(value)
  return Number.isFinite(n) ? n : 0
}

/** PostgREST devuelve relaciones 1:1 como objeto o como arreglo según el caso. */
export const one = (value) => (Array.isArray(value) ? (value[0] ?? null) : (value ?? null))
