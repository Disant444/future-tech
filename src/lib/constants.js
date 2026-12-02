// Valores de dominio compartidos entre la interfaz y la base de datos.
// La clave (izquierda) es lo que se guarda en PostgreSQL; el texto (derecha) es lo que ve el usuario.

export const QUOTATION_STATUS = {
  pending: 'Pendiente',
  sent: 'Enviada',
  accepted: 'Aceptada',
  rejected: 'Rechazada',
}

export const INVOICE_STATUS = {
  pending: 'Pendiente',
  paid: 'Pagada',
}

export const SERVICE_CATEGORIES = [
  'Desarrollo web',
  'Aplicaciones móviles',
  'Automatización de procesos',
  'Chatbots con IA',
  'Soporte técnico',
  'Consultoría tecnológica',
  'Cloud e infraestructura',
  'Ciberseguridad',
  'Diseño UI/UX',
]

export const SERVICE_UNITS = ['Proyecto', 'Hora', 'Mes', 'Licencia', 'Unidad']

/** Convierte un mapa { clave: etiqueta } en opciones para <Select>. */
export const toOptions = (map) => Object.entries(map).map(([value, label]) => ({ value, label }))
