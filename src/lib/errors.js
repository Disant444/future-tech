// Traduce errores de Supabase / PostgreSQL a mensajes claros para el usuario.

const UNIQUE_MESSAGES = {
  clients_email_unique: 'Ya existe un cliente con ese correo.',
  clients_name_company_unique: 'Ya existe un cliente con ese nombre en la misma empresa.',
  services_name_unique: 'Ya existe un servicio con ese nombre.',
  invoices_quotation_id_key: 'Esta cotización ya tiene una factura.',
  quotations_quotation_number_key: 'Ya existe una cotización con ese número.',
  invoices_invoice_number_key: 'Ya existe una factura con ese número.',
}

const CHECK_MESSAGES = {
  clients_email_check: 'El correo no tiene un formato válido.',
  company_settings_email_check: 'El correo no tiene un formato válido.',
  quotation_items_quantity_check: 'La cantidad debe ser mayor que 0.',
  quotation_items_unit_price_check: 'El precio no puede ser negativo.',
  quotation_items_description_check: 'Cada línea necesita una descripción.',
  services_base_price_check: 'El precio base no puede ser negativo.',
  quotations_expiration_after_date: 'La fecha de vencimiento debe ser posterior a la fecha de la cotización.',
  invoices_due_after_issue: 'La fecha de vencimiento debe ser posterior a la de emisión.',
}

const findConstraint = (error, table) => {
  const text = `${error.message ?? ''} ${error.details ?? ''}`
  return Object.keys(table).find((name) => text.includes(name))
}

export class AppError extends Error {
  constructor(message, cause) {
    super(message)
    this.name = 'AppError'
    this.cause = cause
  }
}

export function toUserMessage(error, fallback = 'Ocurrió un error inesperado. Inténtalo de nuevo.') {
  if (!error) return fallback
  if (error instanceof AppError) return error.message

  const message = String(error.message ?? '')

  // Sin conexión, DNS, CORS o proyecto pausado
  if (error.name === 'TypeError' || /failed to fetch|networkerror|load failed|fetch failed/i.test(message)) {
    return 'No hay conexión con el servidor. Revisa tu internet e inténtalo de nuevo.'
  }

  switch (error.code) {
    case '23505': {
      const key = findConstraint(error, UNIQUE_MESSAGES)
      return key ? UNIQUE_MESSAGES[key] : 'Ese registro ya existe.'
    }
    case '23503':
      return 'No se puede eliminar porque tiene cotizaciones o facturas asociadas.'
    case '23514': {
      // Nuestras funciones lanzan mensajes ya redactados (con hint propio).
      if (error.hint) return message
      const key = findConstraint(error, CHECK_MESSAGES)
      return key ? CHECK_MESSAGES[key] : 'Algún dato no es válido. Revisa el formulario.'
    }
    case '23502':
      return 'Falta un dato obligatorio.'
    case '22P02':
    case '22007':
    case '22008':
      return 'Algún valor tiene un formato no válido.'
    case '42501':
      return 'No tienes permiso para esta acción. Vuelve a iniciar sesión como administrador.'
    case 'PGRST301':
    case 'PGRST303':
      return 'Tu sesión expiró. Vuelve a iniciar sesión.'
    case 'PGRST116':
      return 'El registro ya no existe. Recarga la página.'
    case 'P0001':
      return message || fallback
    // Función, tabla o columna inexistente: la base de datos no tiene las últimas migraciones.
    case 'PGRST202':
    case 'PGRST204':
    case 'PGRST205':
    case '42703':
    case '42883':
    case '42P01':
      console.error('[Supabase] Esquema desactualizado:', error)
      return 'La base de datos no está actualizada con esta versión de la app. Aplica las migraciones pendientes con "npm run db:push" y recarga la página.'
    default:
      break
  }

  if (/jwt expired/i.test(message)) return 'Tu sesión expiró. Vuelve a iniciar sesión.'
  if (/row-level security/i.test(message)) {
    return 'No tienes permiso para esta acción. Vuelve a iniciar sesión como administrador.'
  }

  console.error('[Supabase]', error)
  return fallback
}

/** Lanza un AppError legible si la respuesta de Supabase trae error. */
export function unwrap({ data, error }) {
  if (error) throw new AppError(toUserMessage(error), error)
  return data
}

/** Ejecuta una llamada y convierte cualquier fallo de red en AppError. */
export async function call(promise) {
  try {
    return unwrap(await promise)
  } catch (error) {
    if (error instanceof AppError) throw error
    throw new AppError(toUserMessage(error), error)
  }
}
