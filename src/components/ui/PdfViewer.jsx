import { Download, ExternalLink } from 'lucide-react'
import Modal from './Modal'
import Button from './Button'
import Alert from './Alert'

/** Vista previa del PDF dentro de la app, con descarga. */
export default function PdfViewer({ viewer, onClose }) {
  if (!viewer) return null
  return (
    <Modal
      open
      size="xl"
      onClose={onClose}
      title={viewer.title}
      subtitle="Vista previa del documento A4 generado con los datos guardados."
      footer={
        <>
          <a
            href={viewer.url}
            target="_blank"
            rel="noreferrer"
            className="inline-flex h-11 items-center justify-center gap-2 rounded-full border border-ink-200 bg-white px-5 text-sm font-bold text-navy transition-colors hover:border-navy"
          >
            <ExternalLink size={18} /> Abrir en otra pestaña
          </a>
          <Button icon={Download} onClick={() => viewer.doc.save(viewer.filename)}>
            Descargar PDF
          </Button>
        </>
      }
    >
      {viewer.isDemo && (
        <Alert className="mb-4">
          Este documento es de un cliente de demostración y se marca como “Documento de prueba · Sin validez fiscal”.
        </Alert>
      )}
      <iframe
        title={viewer.title}
        src={`${viewer.url}#view=FitH`}
        className="h-[70vh] w-full rounded-2xl border border-ink-100 bg-ink-50"
      />
    </Modal>
  )
}
