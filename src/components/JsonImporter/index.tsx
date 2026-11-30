import { useRef, useState } from 'react'
import { ArrowRight, FileText, Upload } from 'lucide-react'
import { parseSongFile } from '../../services/jsonParser'
import type { ImportResult, Song, SourceFormat } from '../../types/song'
import { SongbookPreview } from '../SongbookPreview'

const formatNames: Record<SourceFormat, string> = {
  sonicaura: 'JSON Sonicaura',
  songbook: 'JSON Songbook',
  chordpro: 'ChordPro',
  txt: 'Testo semplice',
  manual: 'Testo',
}

interface Props {
  onConfirm: (song: Song) => void
}

export function JsonImporter({ onConfirm }: Props) {
  const [result, setResult] = useState<ImportResult | null>(null)
  const [filename, setFilename] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const [dragging, setDragging] = useState(false)
  const input = useRef<HTMLInputElement>(null)
  const request = useRef(0)

  async function load(file: File) {
    const token = ++request.current
    setFilename(file.name)
    setLoading(true)
    setError('')
    setResult(null)
    try {
      const bytes = await file.arrayBuffer()
      const text = new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(bytes)
      const parsed = parseSongFile(file.name, text)
      if (token === request.current) setResult(parsed)
    } catch (cause) {
      if (token !== request.current) return
      setError(cause instanceof TypeError ? 'Il file non è in formato UTF-8.' :
        cause instanceof Error ? cause.message : 'Impossibile leggere il file.')
    } finally {
      if (token === request.current) setLoading(false)
    }
  }

  return (
    <>
      <header className="page-heading">
        <div><h1>Importa un brano</h1><p>Controlla testo e accordi prima di aprire il canzoniere.</p></div>
      </header>
      <input
        ref={input}
        type="file"
        className="sr-only"
        aria-label="File del brano"
        accept=".json,.pro,.cho,.chopro,.txt"
        tabIndex={-1}
        onChange={(event) => {
          const file = event.target.files?.[0]
          if (file) void load(file)
          event.target.value = ''
        }}
      />
      <section
        className={`card importer-drop ${dragging ? 'importer-drop-active' : ''}`}
        aria-label="Area di caricamento"
        onDragOver={(event) => { event.preventDefault(); setDragging(true) }}
        onDragLeave={() => setDragging(false)}
        onDrop={(event) => {
          event.preventDefault()
          setDragging(false)
          const file = event.dataTransfer.files[0]
          if (file) void load(file)
        }}
      >
        <span className="feature-icon"><Upload size={22} /></span>
        <h2>Trascina qui il file</h2>
        <p>JSON Sonicaura o Songbook, ChordPro (.pro, .cho, .chopro) e TXT</p>
        <button type="button" className="button button-secondary" onClick={() => input.current?.click()}>
          Seleziona un file
        </button>
      </section>
      {loading && <p role="status" className="status-message">Lettura di {filename}…</p>}
      {error && <p role="alert" className="status-message status-error">{filename} · {error}</p>}
      {result && (
        <section className="card import-preview" aria-label="Anteprima importazione">
          <header className="panel-heading">
            <div className="panel-label"><FileText size={18} /><div><h2>Anteprima importazione</h2><p>{filename} · {formatNames[result.format]}</p></div></div>
            <button type="button" className="button button-primary" onClick={() => onConfirm(result.song)}>
              Apri nell’editor <ArrowRight size={17} />
            </button>
          </header>
          {result.warnings.length > 0 && (
            <ul className="import-warnings" aria-label="Avvisi di importazione">
              {result.warnings.map((warning, index) => <li key={index}>{warning}</li>)}
            </ul>
          )}
          <div className="panel-body"><SongbookPreview song={result.song} /></div>
        </section>
      )}
    </>
  )
}
