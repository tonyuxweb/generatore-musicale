import { useState } from 'react'
import type { FormEvent } from 'react'
import { CodeXml, Download, FileText, Music2 } from 'lucide-react'
import { serializeChordPro } from '../../services/chordProConverter'
import { serializeSong } from '../../services/jsonParser'
import { defaultPdfOptions, exportSongbookPdf } from '../../services/pdfExporter'
import type { PdfOptions } from '../../services/pdfExporter'
import type { Song } from '../../types/song'
import { downloadText, fileStem } from '../../utils/download'
import { StudioDialog } from '../StudioDialog'

const formats = [
  { value: 'pdf', label: 'PDF A4', icon: FileText },
  { value: 'chordpro', label: 'ChordPro', icon: Music2 },
  { value: 'json', label: 'JSON Songbook', icon: CodeXml },
] as const

type Format = typeof formats[number]['value']

const margins = [
  ['top', 'Superiore'], ['right', 'Destro'], ['bottom', 'Inferiore'], ['left', 'Sinistro'],
] as const

function pdfOptions(data: FormData): PdfOptions {
  return {
    template: data.get('template') as PdfOptions['template'],
    font: data.get('font') as PdfOptions['font'],
    fontSize: Number(data.get('fontSize')),
    diagrams: data.has('diagrams'),
    chordsOnLyrics: data.has('chordsOnLyrics'),
    margins: {
      top: Number(data.get('top')), right: Number(data.get('right')),
      bottom: Number(data.get('bottom')), left: Number(data.get('left')),
    },
    pageNumbers: data.has('pageNumbers'),
    header: String(data.get('header')),
    footer: String(data.get('footer')),
    textColor: String(data.get('textColor')),
    chordColor: String(data.get('chordColor')),
    pageBreaks: data.get('pageBreaks') as PdfOptions['pageBreaks'],
  }
}

interface Props {
  song: Song
  onClose: () => void
}

export function ExportPanel({ song, onClose }: Props) {
  const [format, setFormat] = useState<Format>('pdf')
  const [error, setError] = useState('')

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const data = new FormData(event.currentTarget)
    const filename = fileStem(song.metadata.title)
    try {
      if (format === 'pdf') exportSongbookPdf(song, pdfOptions(data))
      if (format === 'chordpro') downloadText(`${filename}.${data.get('extension')}`, serializeChordPro(song), 'text/plain')
      if (format === 'json') downloadText(`${filename}.json`, serializeSong(song), 'application/json')
      onClose()
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Impossibile produrre il file.')
    }
  }

  return (
    <StudioDialog title="Esporta canzoniere" onClose={onClose}>
      <form className="export-form" onSubmit={submit}>
        <div className="export-formats" role="group" aria-label="Formato di esportazione">
          {formats.map(({ value, label, icon: Icon }) => (
            <button key={value} type="button" className="export-format" aria-pressed={format === value} onClick={() => { setFormat(value); setError('') }}>
              <Icon size={20} /><span>{label}</span>
            </button>
          ))}
        </div>
        {format === 'pdf' && (
          <>
            <div className="export-grid">
              <label><span>Modello</span><select className="input" name="template" defaultValue={defaultPdfOptions.template}><option value="classico">Classico</option><option value="compatto">Compatto</option></select></label>
              <label><span>Font</span><select className="input" name="font" defaultValue={defaultPdfOptions.font}><option value="times">Times</option><option value="helvetica">Helvetica</option><option value="courier">Courier</option></select></label>
              <label><span>Testo (pt)</span><input className="input" name="fontSize" type="number" min={8} max={26} required defaultValue={defaultPdfOptions.fontSize} /></label>
            </div>
            <div className="export-checks">
              <label><input type="checkbox" name="chordsOnLyrics" defaultChecked={defaultPdfOptions.chordsOnLyrics} /> Mostra accordi sul testo</label>
              <label><input type="checkbox" name="diagrams" defaultChecked={defaultPdfOptions.diagrams} /> Diagrammi degli accordi</label>
              <label><input type="checkbox" name="pageNumbers" defaultChecked={defaultPdfOptions.pageNumbers} /> Numeri di pagina</label>
            </div>
            <details className="pdf-more">
              <summary>Impostazioni di stampa avanzate</summary>
              <fieldset>
                <legend>Margini (mm)</legend>
                <div className="export-grid export-margins">
                  {margins.map(([position, name]) => <label key={position}><span>{name}</span><input className="input" name={position} type="number" min={7} max={60} required defaultValue={defaultPdfOptions.margins[position]} /></label>)}
                </div>
              </fieldset>
              <div className="export-grid export-two">
                <label><span>Intestazione</span><input className="input" name="header" maxLength={120} defaultValue={defaultPdfOptions.header} /></label>
                <label><span>Piè di pagina</span><input className="input" name="footer" maxLength={120} defaultValue={defaultPdfOptions.footer} /></label>
                <label><span>Interruzioni di pagina</span><select className="input" name="pageBreaks" defaultValue={defaultPdfOptions.pageBreaks}><option value="automatic">Automatiche</option><option value="sections">Una sezione per pagina</option></select></label>
                <div className="color-options">
                  <label><span>Testo</span><input type="color" name="textColor" defaultValue={defaultPdfOptions.textColor} /></label>
                  <label><span>Accordi</span><input type="color" name="chordColor" defaultValue={defaultPdfOptions.chordColor} /></label>
                </div>
              </div>
            </details>
          </>
        )}
        {format === 'chordpro' && (
          <label className="extension-field"><span>Estensione</span>
            <select className="input" name="extension"><option value="pro">.pro</option><option value="cho">.cho</option><option value="chopro">.chopro</option></select>
          </label>
        )}
        {format === 'json' && <p className="muted">Include accordi, battute, metadati e testo originale. Puoi reimportarlo nello studio.</p>}
        {error && <p className="status-message status-error" role="alert">{error}</p>}
        <div className="dialog-actions">
          <button type="button" className="button button-ghost" onClick={onClose}>Annulla</button>
          <button type="submit" className="button button-primary"><Download size={17} /> Scarica {formats.find(({ value }) => value === format)?.label}</button>
        </div>
      </form>
    </StudioDialog>
  )
}
