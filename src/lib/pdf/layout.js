// ─────────────────────────────────────────────────────────────
// Diseño compartido de los documentos PDF de Future Tech (A4).
// Todas las medidas en milímetros.
// ─────────────────────────────────────────────────────────────
import { jsPDF } from 'jspdf'
import { autoTable } from 'jspdf-autotable'
import logoUrl from '../../assets/logo-future-tech.png'
import { formatCurrency, formatDate } from '../../utils/format'

export const COLORS = {
  violet: [128, 84, 246], // #8054F6
  lavender: [182, 154, 255], // #B69AFF
  lilac: [243, 238, 255], // fondo lavanda muy claro
  lilacRow: [249, 246, 255],
  navy: [23, 26, 53], // #171A35
  ink: [69, 71, 95],
  muted: [138, 140, 165],
  line: [226, 226, 236],
  green: [46, 163, 107],
  greenBg: [227, 246, 236],
  amber: [183, 121, 31],
  amberBg: [253, 241, 220],
  red: [224, 71, 91],
  redBg: [253, 230, 233],
}

export const PAGE = { width: 210, height: 297, margin: 16 }
const CONTENT_W = PAGE.width - PAGE.margin * 2
const FOOTER_SPACE = 22

/* ───────────── Logo ───────────── */

let logoCache = null

/**
 * Prepara el logo original para el PDF: el PNG tiene fondo negro, así que se funde
 * con el azul oscuro de marca (igual que en la app) y se reduce para que el PDF pese poco.
 */
export function loadLogo() {
  if (logoCache) return logoCache
  logoCache = new Promise((resolve, reject) => {
    const img = new Image()
    img.onload = () => {
      const w = 900
      const h = Math.round((img.naturalHeight / img.naturalWidth) * w)
      const canvas = document.createElement('canvas')
      canvas.width = w
      canvas.height = h
      const ctx = canvas.getContext('2d')
      ctx.fillStyle = '#171A35'
      ctx.fillRect(0, 0, w, h)
      ctx.globalCompositeOperation = 'screen'
      ctx.drawImage(img, 0, 0, w, h)
      resolve({ data: canvas.toDataURL('image/jpeg', 0.92), ratio: h / w })
    }
    img.onerror = () => {
      logoCache = null
      reject(new Error('No se pudo cargar el logo para el PDF.'))
    }
    img.src = logoUrl
  })
  return logoCache
}

/* ───────────── Utilidades de texto ───────────── */

const setText = (doc, { size = 9, style = 'normal', color = COLORS.ink } = {}) => {
  doc.setFont('helvetica', style)
  doc.setFontSize(size)
  doc.setTextColor(...color)
}

/** Escribe líneas que pueden venir vacías; devuelve la y final. */
function writeLines(doc, lines, x, y, maxWidth, lineHeight = 4.4) {
  for (const line of lines.filter(Boolean)) {
    const wrapped = doc.splitTextToSize(String(line), maxWidth)
    doc.text(wrapped, x, y)
    y += wrapped.length * lineHeight
  }
  return y
}

/* ───────────── Bloques ───────────── */

export function createDocument() {
  const doc = new jsPDF({ unit: 'mm', format: 'a4', compress: true })
  doc.setLineHeightFactor(1.25)
  return doc
}

/**
 * Cabecera: logo en recuadro azul oscuro a la izquierda; tipo de documento,
 * número y fechas a la derecha.
 */
export function drawHeader(doc, { logo, title, number, meta }) {
  const { margin } = PAGE
  const logoW = 52
  const logoH = logoW * logo.ratio
  // Recuadro redondeado: el logo se recorta a sus esquinas
  doc.saveGraphicsState()
  doc.roundedRect(margin, margin, logoW, logoH, 4, 4, null)
  doc.clip()
  doc.discardPath()
  doc.addImage(logo.data, logo.format ?? 'JPEG', margin, margin, logoW, logoH)
  doc.restoreGraphicsState()

  const right = PAGE.width - margin
  setText(doc, { size: 22, style: 'bold', color: COLORS.navy })
  doc.text(title, right, margin + 9, { align: 'right' })
  setText(doc, { size: 12, style: 'bold', color: COLORS.violet })
  doc.text(number, right, margin + 16, { align: 'right' })

  let y = margin + 24
  for (const [label, value] of meta) {
    setText(doc, { size: 8.5, color: COLORS.muted })
    doc.text(label, right - 34, y, { align: 'right' })
    setText(doc, { size: 9, style: 'bold', color: COLORS.navy })
    doc.text(value, right, y, { align: 'right' })
    y += 5
  }

  const bottom = Math.max(margin + logoH, y) + 6
  // Franja de acento violeta → lavanda
  doc.setFillColor(...COLORS.violet)
  doc.rect(margin, bottom, CONTENT_W * 0.6, 1.2, 'F')
  doc.setFillColor(...COLORS.lavender)
  doc.rect(margin + CONTENT_W * 0.6, bottom, CONTENT_W * 0.4, 1.2, 'F')
  return bottom + 8
}

/** Píldora de estado (Pagada / Pendiente / Vencida…). */
export function drawStatusPill(doc, text, tone, x, y, align = 'right', size = 8.5) {
  const tones = {
    green: [COLORS.greenBg, COLORS.green],
    amber: [COLORS.amberBg, COLORS.amber],
    red: [COLORS.redBg, COLORS.red],
    violet: [COLORS.lilac, COLORS.violet],
  }
  const [bg, fg] = tones[tone] ?? tones.violet
  setText(doc, { size, style: 'bold', color: fg })
  const w = doc.getTextWidth(text) + size
  const h = size * 0.75
  const left = align === 'left' ? x : x - w
  doc.setFillColor(...bg)
  doc.roundedRect(left, y - h * 0.68, w, h, h / 2, h / 2, 'F')
  doc.text(text, left + w / 2, y, { align: 'center' })
}

/** Dos tarjetas lavanda: datos del emisor y del cliente. */
export function drawParties(doc, y, { company, client, clientTitle = 'Cliente' }) {
  const { margin } = PAGE
  const gap = 6
  const w = (CONTENT_W - gap) / 2
  const pad = 5

  const companyLines = [
    company.tax_id && `RNC: ${company.tax_id}`,
    company.address,
    company.phone,
    company.email,
    company.website,
  ]
  const clientLines = [
    client.company ? `Atención: ${client.name}` : null,
    client.email,
    client.phone,
    client.address,
  ]

  // Altura necesaria para el bloque más alto
  setText(doc, { size: 9 })
  const measure = (lines) =>
    lines.filter(Boolean).reduce((h, l) => h + doc.splitTextToSize(String(l), w - pad * 2).length * 4.4, 0)
  const h = Math.max(measure(companyLines), measure(clientLines)) + 19

  const box = (x, label, name, lines) => {
    doc.setFillColor(...COLORS.lilac)
    doc.roundedRect(x, y, w, h, 3, 3, 'F')
    setText(doc, { size: 8, style: 'bold', color: COLORS.violet })
    doc.text(label, x + pad, y + 7)
    setText(doc, { size: 11, style: 'bold', color: COLORS.navy })
    const nameLines = doc.splitTextToSize(name, w - pad * 2)
    doc.text(nameLines, x + pad, y + 13)
    setText(doc, { size: 9, color: COLORS.ink })
    writeLines(doc, lines, x + pad, y + 13 + nameLines.length * 5, w - pad * 2)
  }

  box(margin, 'Emitido por', company.company_name, companyLines)
  box(margin + w + gap, clientTitle, client.company || client.name, clientLines)
  return y + h + 8
}

/** Tabla de servicios con encabezado violeta y filas alternas lavanda. */
export function drawItemsTable(doc, y, items) {
  autoTable(doc, {
    startY: y,
    margin: { left: PAGE.margin, right: PAGE.margin, bottom: FOOTER_SPACE },
    head: [['#', 'Descripción', 'Cant.', 'Precio unitario', 'Importe']],
    body: items.map((it, i) => [
      String(i + 1),
      it.description,
      formatQuantity(it.quantity),
      formatCurrency(it.unit_price),
      formatCurrency(it.subtotal),
    ]),
    theme: 'plain',
    styles: {
      font: 'helvetica',
      fontSize: 9.5,
      textColor: COLORS.ink,
      cellPadding: { top: 3.2, bottom: 3.2, left: 3, right: 3 },
      valign: 'middle',
      lineColor: COLORS.line,
    },
    headStyles: { fillColor: COLORS.violet, textColor: [255, 255, 255], fontStyle: 'bold', fontSize: 9 },
    alternateRowStyles: { fillColor: COLORS.lilacRow },
    columnStyles: {
      0: { cellWidth: 9, halign: 'center', textColor: COLORS.muted },
      1: { cellWidth: 'auto', textColor: COLORS.navy, fontStyle: 'bold' },
      2: { cellWidth: 18, halign: 'right' },
      3: { cellWidth: 34, halign: 'right' },
      4: { cellWidth: 34, halign: 'right', textColor: COLORS.navy, fontStyle: 'bold' },
    },
    didParseCell: (data) => {
      if (data.section === 'head' && data.column.index >= 2) data.cell.styles.halign = 'right'
      if (data.section === 'head' && data.column.index === 0) data.cell.styles.halign = 'center'
    },
  })
  return doc.lastAutoTable.finalY + 6
}

const formatQuantity = (q) =>
  Number(q).toLocaleString('es-DO', { minimumFractionDigits: 0, maximumFractionDigits: 2 })

/** Asegura espacio vertical; si no cabe, crea una nueva página. */
export function ensureSpace(doc, y, needed) {
  if (y + needed <= PAGE.height - FOOTER_SPACE) return y
  doc.addPage()
  return PAGE.margin + 4
}

/** Resumen de importes alineado a la derecha; el total en recuadro violeta. */
export function drawTotals(doc, y, { subtotal, tax, total, taxRate }) {
  y = ensureSpace(doc, y, 36)
  const w = 78
  const x = PAGE.width - PAGE.margin - w
  const row = (label, value, yy) => {
    setText(doc, { size: 9.5, color: COLORS.muted })
    doc.text(label, x + 4, yy)
    setText(doc, { size: 9.5, style: 'bold', color: COLORS.navy })
    doc.text(value, x + w - 4, yy, { align: 'right' })
  }
  row('Subtotal', formatCurrency(subtotal), y + 4)
  row(`ITBIS (${Number(taxRate)} %)`, formatCurrency(tax), y + 10.5)

  doc.setFillColor(...COLORS.violet)
  doc.roundedRect(x, y + 15, w, 12, 3, 3, 'F')
  setText(doc, { size: 10, style: 'bold', color: [255, 255, 255] })
  doc.text('Total', x + 5, y + 22.6)
  setText(doc, { size: 13, style: 'bold', color: [255, 255, 255] })
  doc.text(formatCurrency(total), x + w - 5, y + 22.8, { align: 'right' })
  return y + 34
}

/** Sección de texto con título (condiciones, observaciones, datos de pago…). */
export function drawTextSection(doc, y, title, paragraphs) {
  const lines = paragraphs.filter(Boolean)
  if (!lines.length) return y
  setText(doc, { size: 9 })
  const height = lines.reduce((h, p) => h + doc.splitTextToSize(p, CONTENT_W).length * 4.4 + 1.5, 0) + 8
  y = ensureSpace(doc, y, Math.min(height, 60))
  setText(doc, { size: 10, style: 'bold', color: COLORS.navy })
  doc.text(title, PAGE.margin, y)
  doc.setDrawColor(...COLORS.lavender)
  doc.setLineWidth(0.6)
  doc.line(PAGE.margin, y + 2, PAGE.margin + 18, y + 2)
  y += 7
  setText(doc, { size: 9, color: COLORS.ink })
  for (const p of lines) {
    const wrapped = doc.splitTextToSize(p, CONTENT_W)
    for (const line of wrapped) {
      y = ensureSpace(doc, y, 5)
      doc.text(line, PAGE.margin, y)
      y += 4.4
    }
    y += 1.5
  }
  return y + 4
}

/** Pie en todas las páginas + marca de agua si el documento es de prueba. */
export function finalize(doc, { company, isDemo }) {
  const pages = doc.getNumberOfPages()
  for (let i = 1; i <= pages; i++) {
    doc.setPage(i)
    if (isDemo) drawDemoWatermark(doc)
    const y = PAGE.height - 12
    doc.setDrawColor(...COLORS.line)
    doc.setLineWidth(0.3)
    doc.line(PAGE.margin, y - 5, PAGE.width - PAGE.margin, y - 5)
    setText(doc, { size: 7.5, color: COLORS.muted })
    const parts = [company.company_name, company.tax_id && `RNC ${company.tax_id}`, company.website].filter(Boolean)
    doc.text(parts.join('  ·  '), PAGE.margin, y)
    doc.text(`Página ${i} de ${pages}`, PAGE.width - PAGE.margin, y, { align: 'right' })
  }
}

function drawDemoWatermark(doc) {
  doc.saveGraphicsState()
  doc.setGState(new doc.GState({ opacity: 0.1 }))
  setText(doc, { size: 54, style: 'bold', color: COLORS.red })
  doc.text('DOCUMENTO DE PRUEBA', PAGE.width / 2, PAGE.height / 2 + 10, { align: 'center', angle: 35 })
  doc.restoreGraphicsState()
  // Aviso legible además de la marca de agua
  setText(doc, { size: 8, style: 'bold', color: COLORS.red })
  doc.text('Documento de prueba con datos de demostración · Sin validez fiscal', PAGE.width / 2, PAGE.margin - 6, {
    align: 'center',
  })
}

export const dateOrDash = (value) => (value ? formatDate(value) : '—')
