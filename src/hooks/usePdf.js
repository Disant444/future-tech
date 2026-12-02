import { useCallback, useEffect, useState } from 'react'
import { useToast } from '../context/ToastContext'
import { toUserMessage } from '../lib/errors'

const loaders = {
  quotation: () => import('../lib/pdf/documents').then((m) => m.generateQuotationPdf),
  invoice: () => import('../lib/pdf/documents').then((m) => m.generateInvoicePdf),
}

/**
 * Genera PDFs de cotizaciones y facturas bajo demanda.
 * jsPDF se carga solo cuando se usa (import dinámico) para no pesar en la carga inicial.
 */
export default function usePdf() {
  const { notify } = useToast()
  const [busy, setBusy] = useState(null) // `${kind}:${id}:${action}` mientras genera
  const [viewer, setViewer] = useState(null) // { url, title, filename, isDemo, doc }

  useEffect(() => () => viewer && URL.revokeObjectURL(viewer.url), [viewer])

  const run = useCallback(
    async (kind, id, action) => {
      setBusy(`${kind}:${id}:${action}`)
      try {
        const generate = await loaders[kind]()
        const result = await generate(id)
        if (action === 'download') {
          result.doc.save(result.filename)
          notify({ title: 'PDF descargado', description: result.filename })
        } else {
          const url = URL.createObjectURL(result.doc.output('blob'))
          setViewer({ ...result, url })
        }
      } catch (err) {
        notify({ variant: 'error', title: 'No se pudo generar el PDF', description: toUserMessage(err, err.message) })
      } finally {
        setBusy(null)
      }
    },
    [notify],
  )

  const isBusy = useCallback((kind, id, action) => busy === `${kind}:${id}:${action}`, [busy])

  return {
    view: (kind, id) => run(kind, id, 'view'),
    download: (kind, id) => run(kind, id, 'download'),
    isBusy,
    anyBusy: !!busy,
    viewer,
    closeViewer: () => setViewer(null),
  }
}
