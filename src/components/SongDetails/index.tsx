import { ChevronDown, SlidersHorizontal } from 'lucide-react'
import type { SongMetadata } from '../../types/song'
import { NumberInput } from '../NumberInput'

interface Props {
  metadata: SongMetadata
  onChange: (updates: Partial<SongMetadata>) => void
}

export function SongDetails({ metadata, onChange }: Props) {
  return (
    <section className="card song-details" aria-label="Dettagli del brano">
      <div className="song-details-grid">
        <label><span>Titolo</span><input className="input" value={metadata.title} placeholder="Senza titolo" onChange={(event) => onChange({ title: event.target.value })} /></label>
        <label><span>Autore</span><input className="input" value={metadata.author} placeholder="Nome dell’autore" onChange={(event) => onChange({ author: event.target.value })} /></label>
        <label><span>Tonalità</span><input className="input music-input" value={metadata.key} placeholder="Es. Am" onChange={(event) => onChange({ key: event.target.value })} /></label>
        <label><span>BPM</span><NumberInput className="input music-input" min={20} max={400}
          value={metadata.tempo} onChange={(tempo) => onChange({ tempo })} /></label>
      </div>
      <details className="song-details-more">
        <summary><SlidersHorizontal size={14} /> Altri dettagli <ChevronDown className="details-chevron" size={15} /></summary>
        <div className="song-details-extended">
          <label><span>Lingua</span><input className="input" value={metadata.language} placeholder="Es. it" onChange={(event) => onChange({ language: event.target.value })} /></label>
          <label><span>Raccolta</span><input className="input" value={metadata.collection} placeholder="Nome della raccolta" onChange={(event) => onChange({ collection: event.target.value })} /></label>
          <label><span>Indicazione metrica</span>
            <select className="input" value={metadata.timeSignature} onChange={(event) => onChange({ timeSignature: event.target.value })}>
              {[...new Set(['2/4', '3/4', '4/4', '5/4', '6/8', '7/8', '9/8', '12/8', metadata.timeSignature])].map((meter) => <option key={meter}>{meter}</option>)}
            </select>
          </label>
          <label><span>Capotasto</span><NumberInput className="input" min={0} max={24}
            value={metadata.capo} onChange={(capo) => onChange({ capo })} /></label>
        </div>
      </details>
    </section>
  )
}
